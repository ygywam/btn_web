import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import { clearUserGeminiKey } from '@/lib/userGeminiKey';
import type { Profile } from '@/types/database';

export const PROFILE_STORAGE_KEY = 'booktuning_user_profile';
export const DELETE_REAUTH_STORAGE_KEY = 'booktuning_delete_reauth_pending';

export interface AuthAccountMeta {
  email: string | null;
  provider: 'email' | 'google' | 'local';
  createdAt: string | null;
}

export type AuthResult =
  | { status: 'SUCCESS'; profile: Profile }
  | { status: 'NEEDS_NICKNAME' }
  | { status: 'CONFIRM_EMAIL'; message: string };

/**
 * 브라우저 로컬 스토리지에 로그인 프로필을 저장해 재진입 시 로그인 상태를 유지
 */
export function saveProfileToStorage(profile: Profile): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
}

export function loadProfileFromStorage(): Profile | null {
  if (typeof window === 'undefined') return null;
  const saved = localStorage.getItem(PROFILE_STORAGE_KEY);
  if (!saved) return null;
  try {
    return JSON.parse(saved) as Profile;
  } catch {
    return null;
  }
}

export function clearProfileStorage(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(PROFILE_STORAGE_KEY);
}

/**
 * Supabase 영문 오류·일반 예외를 사용자에게 안전한 한국어 안내 문구로 변환
 * (서버 내부 오류 원문은 사용자 화면에 그대로 노출하지 않음)
 */
export function translateAuthError(err: unknown, fallback: string): string {
  const raw =
    err instanceof Error
      ? err.message
      : err && typeof err === 'object' && 'message' in err && typeof (err as { message?: unknown }).message === 'string'
      ? String((err as { message?: unknown }).message)
      : '';

  const lower = raw.toLowerCase();

  if (!raw) return fallback;

  if (lower.includes('invalid login credentials')) {
    return '이메일 또는 비밀번호가 올바르지 않습니다.';
  }
  if (lower.includes('email not confirmed')) {
    return '이메일 인증이 아직 완료되지 않았습니다. 메일함에서 인증 링크를 확인해 주세요.';
  }
  if (lower.includes('user already registered') || lower.includes('already been registered')) {
    return '이미 가입된 이메일 주소입니다. 로그인 탭에서 로그인해 주세요.';
  }
  if (lower.includes('password should be at least') || lower.includes('weak password')) {
    return '비밀번호는 6자 이상으로 입력해 주세요.';
  }
  if (lower.includes('invalid email') || lower.includes('unable to validate email')) {
    return '올바른 이메일 주소 형식으로 입력해 주세요.';
  }
  if (lower.includes('signup is disabled')) {
    return '현재 신규 회원가입이 일시 중단되었습니다.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('over_email_send_rate_limit')) {
    return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('network')) {
    return '네트워크 연결이 원활하지 않습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.';
  }
  if (lower.includes('jwt') || lower.includes('session') || lower.includes('refresh token')) {
    return '로그인 세션이 만료되었습니다. 다시 로그인해 주세요.';
  }

  // 이미 한국어로 작성된 내부 검증 메시지인 경우만 그대로 전달
  if (/[가-힣]/.test(raw) && !/[a-zA-Z]{6,}/.test(raw)) {
    return raw;
  }

  return fallback;
}

/**
 * Supabase 오류 객체({ message, code, details }) 및 일반 Error에서 읽기 쉬운 한국어 메시지 추출
 */
export function extractErrorMessage(err: unknown, fallback: string): string {
  return translateAuthError(err, fallback);
}

/**
 * 이메일이나 빈 문자열이 자동 닉네임으로 노출되지 않도록 기본 별칭으로 정제
 */
function sanitizeFallbackNickname(raw?: string | null): string {
  const trimmed = (raw || '').trim();
  if (!trimmed || trimmed.includes('@')) return '독서가';
  return trimmed.slice(0, 10);
}

/**
 * Supabase 세션 또는 브라우저 저장 프로필을 복원
 */
export async function restoreSessionProfile(): Promise<Profile | null> {
  const cached = loadProfileFromStorage();
  if (!isSupabaseConfigured) return cached;

  try {
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      console.error('Supabase 세션 확인 실패:', sessionError);
      return null;
    }

    if (!session?.user) {
      // Supabase가 연동된 환경에서는 유효한 세션이 없으면 로컬 캐시를 정리해 잘못된 비인증 상태를 방지
      clearProfileStorage();
      return null;
    }

    const { data: existing, error: selectError } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .maybeSingle();

    if (selectError) {
      console.error('프로필 조회 오류:', selectError);
    }

    // Google OAuth 최초 로그인 등으로 프로필 행이 아직 없으면 이메일 대신 안전한 기본 별칭 사용
    const fallbackName = sanitizeFallbackNickname(session.user.user_metadata?.full_name);

    if (existing) {
      const normalizedExisting: Profile = {
        id: existing.id as string,
        nickname: (existing.nickname as string | null) || fallbackName,
        avatar_url: (existing.avatar_url as string | null) ?? null,
        created_at: (existing.created_at as string) || new Date().toISOString(),
      };
      saveProfileToStorage(normalizedExisting);
      return normalizedExisting;
    }

    const created: Profile = {
      id: session.user.id,
      nickname: fallbackName,
      avatar_url: session.user.user_metadata?.avatar_url || null,
      created_at: new Date().toISOString(),
    };
    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: created.id,
        nickname: created.nickname,
      })
      .select()
      .maybeSingle();

    if (insertError) {
      console.error('초기 프로필 생성 오류:', insertError);
    }

    const finalProfile: Profile = inserted
      ? {
          id: inserted.id as string,
          nickname: (inserted.nickname as string | null) || created.nickname,
          avatar_url: (inserted.avatar_url as string | null) ?? null,
          created_at: (inserted.created_at as string) || created.created_at,
        }
      : created;
    saveProfileToStorage(finalProfile);
    return finalProfile;
  } catch (err) {
    console.error('세션 복원 예외:', err);
    return null;
  }
}

/**
 * Google OAuth 로그인 시작 (Supabase 미연동 환경에서는 로컬 테스트 프로필 즉시 생성)
 */
export async function signInWithGoogle(): Promise<Profile | null> {
  if (!isSupabaseConfigured) {
    const guestProfile: Profile = {
      id: 'guest-user-01',
      nickname: '구글독서가',
      avatar_url: null,
      created_at: new Date().toISOString(),
    };
    saveProfileToStorage(guestProfile);
    return guestProfile;
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/`,
    },
  });
  if (error) throw error;
  return null;
}

/**
 * 이메일·비밀번호 로그인
 */
export async function signInWithEmail(
  email: string,
  password: string
): Promise<AuthResult> {
  const cleanEmail = email.trim();

  if (!isSupabaseConfigured) {
    const localProfile: Profile = {
      id: `user-${Date.now()}`,
      nickname: '독서가',
      avatar_url: null,
      created_at: new Date().toISOString(),
    };
    saveProfileToStorage(localProfile);
    return { status: 'SUCCESS', profile: localProfile };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });
  if (error) throw error;

  if (data.user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', data.user.id)
      .maybeSingle();

    if (profile) {
      saveProfileToStorage(profile as Profile);
      return { status: 'SUCCESS', profile: profile as Profile };
    }
  }

  return { status: 'NEEDS_NICKNAME' };
}

/**
 * 신규 계정 생성 (이메일·비밀번호·선택적 초기 닉네임)
 */
export async function signUpWithEmail(
  email: string,
  password: string,
  nickname?: string
): Promise<AuthResult> {
  const cleanEmail = email.trim();
  const cleanNickname = (nickname || '').trim();

  if (!isSupabaseConfigured) {
    const localProfile: Profile = {
      id: `user-${Date.now()}`,
      nickname: cleanNickname ? cleanNickname.slice(0, 10) : '독서가',
      avatar_url: null,
      created_at: new Date().toISOString(),
    };
    saveProfileToStorage(localProfile);
    return { status: 'SUCCESS', profile: localProfile };
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password,
  });
  if (error) throw error;

  // 이메일 인증이 필수인 Supabase 설정인 경우
  if (data.user && !data.session) {
    return {
      status: 'CONFIRM_EMAIL',
      message:
        '인증 메일을 발송했습니다. 메일함에서 확인을 누른 뒤 로그인 탭으로 입장해 주세요.',
    };
  }

  if (data.user && cleanNickname) {
    const fallbackProfile: Profile = {
      id: data.user.id,
      nickname: cleanNickname.slice(0, 10),
      avatar_url: data.user.user_metadata?.avatar_url || null,
      created_at: new Date().toISOString(),
    };
    const { data: savedRow, error: profileError } = await supabase
      .from('profiles')
      .upsert(
        {
          id: fallbackProfile.id,
          nickname: fallbackProfile.nickname,
        },
        { onConflict: 'id' }
      )
      .select()
      .maybeSingle();

    if (profileError) {
      console.error('회원가입 프로필 저장 오류:', profileError);
    }

    const finalProfile: Profile = savedRow
      ? {
          id: savedRow.id as string,
          nickname: (savedRow.nickname as string | null) || fallbackProfile.nickname,
          avatar_url: (savedRow.avatar_url as string | null) ?? null,
          created_at: (savedRow.created_at as string) || fallbackProfile.created_at,
        }
      : fallbackProfile;
    saveProfileToStorage(finalProfile);
    return { status: 'SUCCESS', profile: finalProfile };
  }

  return { status: 'NEEDS_NICKNAME' };
}

/**
 * 닉네임 저장 및 프로필 확정 (Supabase 연동 시 update/insert 분리 처리로 RLS·충돌 방지)
 */
export async function saveUserNickname(nickname: string): Promise<Profile> {
  const trimmed = nickname.trim();
  if (trimmed.length < 2) {
    throw new Error('닉네임은 2자 이상 입력해 주세요.');
  }
  if (trimmed.length > 10) {
    throw new Error('닉네임은 10자 이하로 입력해 주세요.');
  }
  const cleanNickname = trimmed;
  const cached = loadProfileFromStorage();

  if (isSupabaseConfigured) {
    const {
      data: { user: fetchedUser },
    } = await supabase.auth.getUser();
    let user = fetchedUser;

    if (!user) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      user = session?.user ?? null;
    }

    if (!user) {
      throw new Error('로그인 세션이 만료되었습니다. 로그아웃 후 다시 로그인해 주세요.');
    }

    const { data: existing, error: selectError } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', user.id)
      .maybeSingle();

    if (selectError) {
      throw new Error(translateAuthError(selectError, '프로필 정보를 확인하지 못했습니다.'));
    }

    if (existing) {
      const { data: updated, error: updateError } = await supabase
        .from('profiles')
        .update({ nickname: cleanNickname })
        .eq('id', user.id)
        .select()
        .single();

      if (updateError) {
        throw new Error(translateAuthError(updateError, '닉네임을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
      const normalizedUpdated: Profile = {
        id: updated.id as string,
        nickname: (updated.nickname as string | null) || cleanNickname,
        avatar_url: (updated.avatar_url as string | null) ?? null,
        created_at: (updated.created_at as string) || new Date().toISOString(),
      };
      saveProfileToStorage(normalizedUpdated);
      return normalizedUpdated;
    }

    const { data: inserted, error: insertError } = await supabase
      .from('profiles')
      .insert({
        id: user.id,
        nickname: cleanNickname,
      })
      .select()
      .single();

    if (insertError) {
      throw new Error(translateAuthError(insertError, '프로필을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    }
    const normalizedInserted: Profile = {
      id: inserted.id as string,
      nickname: (inserted.nickname as string | null) || cleanNickname,
      avatar_url: (inserted.avatar_url as string | null) ?? null,
      created_at: (inserted.created_at as string) || new Date().toISOString(),
    };
    saveProfileToStorage(normalizedInserted);
    return normalizedInserted;
  }

  const localProfile: Profile = {
    id: cached?.id || `guest-local-${Date.now()}`,
    nickname: cleanNickname,
    avatar_url: cached?.avatar_url || null,
    created_at: cached?.created_at || new Date().toISOString(),
  };
  saveProfileToStorage(localProfile);
  return localProfile;
}

/**
 * 비밀번호 재설정 이메일 발송
 */
export async function resetPasswordByEmail(email: string): Promise<void> {
  const cleanEmail = email.trim();
  if (!cleanEmail) {
    throw new Error('이메일 주소를 입력해 주세요.');
  }
  if (!isSupabaseConfigured) {
    return;
  }

  const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
    redirectTo: `${window.location.origin}/`,
  });
  if (error) {
    throw new Error(translateAuthError(error, '비밀번호 재설정 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.'));
  }
}

/**
 * 로그아웃 및 브라우저 세션 해제
 */
export async function signOutUser(): Promise<void> {
  clearProfileStorage();
  if (isSupabaseConfigured) {
    try {
      await supabase.auth.signOut();
    } catch {
      // 오프라인 상태에서도 로컬 세션은 즉시 정리됨
    }
  }
}

/**
 * 현재 로그인 계정의 이메일, 가입일, 로그인 공급자(이메일 / Google / 로컬) 조회
 */
export async function getCurrentAuthMeta(
  fallbackProfile?: Profile | null
): Promise<AuthAccountMeta> {
  if (!isSupabaseConfigured) {
    return {
      email: null,
      provider: 'local',
      createdAt: fallbackProfile?.created_at || null,
    };
  }

  try {
    const {
      data: { user: fetchedUser },
    } = await supabase.auth.getUser();
    let user = fetchedUser;
    if (!user) {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      user = session?.user ?? null;
    }
    if (!user) {
      return {
        email: null,
        provider: 'email',
        createdAt: fallbackProfile?.created_at || null,
      };
    }

    const providers: string[] = [];
    if (Array.isArray(user.identities)) {
      user.identities.forEach((id) => {
        if (id?.provider) providers.push(id.provider);
      });
    }
    if (typeof user.app_metadata?.provider === 'string') {
      providers.push(user.app_metadata.provider);
    }
    const isGoogleOnly =
      providers.includes('google') && !providers.includes('email');

    return {
      email: user.email || null,
      provider: isGoogleOnly ? 'google' : 'email',
      createdAt: user.created_at || fallbackProfile?.created_at || null,
    };
  } catch {
    return {
      email: null,
      provider: 'email',
      createdAt: fallbackProfile?.created_at || null,
    };
  }
}

/**
 * 이메일 가입자 회원 탈퇴 전 비밀번호 재인증
 */
export async function reauthenticateWithPassword(
  email: string,
  password: string
): Promise<void> {
  const cleanEmail = email.trim();
  if (!password) {
    throw new Error('현재 비밀번호를 입력해 주세요.');
  }

  if (!isSupabaseConfigured) {
    return;
  }

  if (!cleanEmail) {
    throw new Error('계정 이메일 정보를 확인할 수 없습니다. 다시 로그인한 뒤 시도해 주세요.');
  }

  const { error } = await supabase.auth.signInWithPassword({
    email: cleanEmail,
    password,
  });

  if (error) {
    throw new Error(
      translateAuthError(error, '비밀번호가 일치하지 않습니다. 다시 확인해 주세요.')
    );
  }
}

/**
 * Google 가입자 회원 탈퇴 전 Google 계정 재인증 플로우 시작
 */
export async function startGoogleReauthForDeletion(): Promise<void> {
  if (!isSupabaseConfigured) return;

  if (typeof window !== 'undefined') {
    sessionStorage.setItem(DELETE_REAUTH_STORAGE_KEY, String(Date.now()));
  }

  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${window.location.origin}/?reauth=delete`,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });

  if (error) {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(DELETE_REAUTH_STORAGE_KEY);
    }
    throw new Error(
      translateAuthError(error, 'Google 본인 확인을 시작하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    );
  }
}

/**
 * Google 재인증 완료 플래그 확인 및 소비 (기본 5분 유효)
 */
export function consumeGoogleReauthPending(maxAgeMs = 5 * 60 * 1000): boolean {
  if (typeof window === 'undefined') return false;
  const raw = sessionStorage.getItem(DELETE_REAUTH_STORAGE_KEY);
  if (!raw) return false;
  sessionStorage.removeItem(DELETE_REAUTH_STORAGE_KEY);
  const ts = Number(raw);
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts <= maxAgeMs;
}

/**
 * 탈퇴 시 브라우저에 남아 있는 북튜닝 관련 로컬 데이터(서재·기록·개인 Gemini 키 등) 일괄 삭제
 */
export function clearAllLocalBookTuningData(): void {
  if (typeof window === 'undefined') return;
  clearProfileStorage();
  clearUserGeminiKey();
  const keysToRemove = [
    'booktuning_books_data',
    'booktuning_posts_data',
    'booktuning_coachmark_done',
    'booktuning_has_visited_auth',
    'booktuning_promo_dismissed',
  ];
  keysToRemove.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // 스토리지 접근 예외 무시
    }
  });
  try {
    sessionStorage.removeItem(DELETE_REAUTH_STORAGE_KEY);
  } catch {
    // 무시
  }
}

/**
 * 회원 탈퇴 실행: Supabase Auth 계정 및 연결 데이터 영구 삭제 후 로컬 데이터 정리
 */
export async function deleteCurrentAccount(): Promise<void> {
  if (!isSupabaseConfigured) {
    clearAllLocalBookTuningData();
    return;
  }

  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.access_token) {
    throw new Error('로그인 세션이 만료되었습니다. 다시 로그인한 뒤 탈퇴를 진행해 주세요.');
  }

  const res = await fetch('/api/account/delete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      typeof payload?.error === 'string' && payload.error
        ? payload.error
        : '회원 탈퇴 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
    );
  }

  clearAllLocalBookTuningData();
  try {
    await supabase.auth.signOut();
  } catch {
    // 이미 계정이 삭제되어 signOut이 실패해도 로컬 세션은 정리됨
  }
}
