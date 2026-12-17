import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export const dynamic = 'force-dynamic';

function isValidKey(raw?: string | null, placeholder?: string): boolean {
  const trimmed = raw?.trim();
  if (!trimmed || trimmed.length < 20) return false;
  const lower = trimmed.toLowerCase();
  if (placeholder && lower.includes(placeholder)) return false;
  if (
    lower.includes('placeholder') ||
    lower.includes('example') ||
    lower.includes('changeme') ||
    lower.includes('your_supabase')
  ) {
    return false;
  }
  return true;
}

/**
 * 회원 탈퇴 API: 본인 인증 토큰을 검증한 뒤 계정과 연결된 모든 데이터(comments, likes, posts, books, profiles, auth.users)를 즉시 영구 삭제
 */
export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get('authorization') || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

    if (!token) {
      return NextResponse.json(
        { error: '로그인이 필요합니다. 다시 로그인한 뒤 탈퇴를 진행해 주세요.' },
        { status: 401 }
      );
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    if (!supabaseUrl || !supabaseAnonKey || supabaseUrl.includes('your_supabase')) {
      return NextResponse.json(
        { error: '계정 서버 설정을 확인할 수 없습니다. 관리자에게 문의해 주세요.' },
        { status: 503 }
      );
    }

    // 경로 A: 서비스 롤 키가 설정된 경우 DB 행을 모두 삭제한 뒤 Admin API로 auth.users 영구 삭제
    if (isValidKey(serviceRoleKey, 'your_supabase_service_role_key') && serviceRoleKey) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });

      const {
        data: { user },
        error: userError,
      } = await adminClient.auth.getUser(token);

      if (userError || !user) {
        return NextResponse.json(
          { error: '로그인 세션이 만료되었거나 유효하지 않습니다. 다시 로그인한 뒤 시도해 주세요.' },
          { status: 401 }
        );
      }

      const userId = user.id;

      // 외래키·공개 피드 잔존 방지를 위해 종속 테이블 순서대로 즉시 삭제
      const deleteSteps = [
        adminClient.from('comments').delete().eq('user_id', userId),
        adminClient.from('likes').delete().eq('user_id', userId),
        adminClient.from('posts').delete().eq('user_id', userId),
        adminClient.from('books').delete().eq('user_id', userId),
        adminClient.from('profiles').delete().eq('id', userId),
      ];

      for (const op of deleteSteps) {
        const { error: stepError } = await op;
        if (stepError) {
          console.error('[회원 탈퇴 DB 삭제 오류]', stepError.message);
          return NextResponse.json(
            { error: '계정 데이터를 삭제하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
            { status: 500 }
          );
        }
      }

      const { error: deleteUserError } = await adminClient.auth.admin.deleteUser(userId);
      if (deleteUserError) {
        console.error('[회원 탈퇴 Auth 삭제 오류]', deleteUserError.message);
        return NextResponse.json(
          { error: '인증 계정을 삭제하는 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        deletedAt: new Date().toISOString(),
      });
    }

    // 경로 B: 서비스 롤 키가 없는 경우 사용자 토큰 기반 SECURITY DEFINER RPC(delete_my_account) 호출
    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const {
      data: { user },
      error: authCheckError,
    } = await userClient.auth.getUser(token);

    if (authCheckError || !user) {
      return NextResponse.json(
        { error: '로그인 세션이 만료되었거나 유효하지 않습니다. 다시 로그인한 뒤 시도해 주세요.' },
        { status: 401 }
      );
    }

    const { error: rpcError } = await userClient.rpc('delete_my_account');
    if (rpcError) {
      console.error('[회원 탈퇴 RPC 오류]', rpcError.message);
      return NextResponse.json(
        {
          error:
            '회원 탈퇴 처리가 서버에 아직 연결되지 않았습니다. 관리자에게 문의하거나 잠시 후 다시 시도해 주세요.',
        },
        { status: 503 }
      );
    }

    return NextResponse.json({
      ok: true,
      deletedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('[회원 탈퇴 예외]', err instanceof Error ? err.message : err);
    return NextResponse.json(
      { error: '회원 탈퇴 처리 중 일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.' },
      { status: 500 }
    );
  }
}
