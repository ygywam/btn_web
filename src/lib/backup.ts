import { isSupabaseConfigured } from '@/lib/supabase';
import { getCurrentAuthMeta } from '@/lib/auth';
import { fetchUserComments, fetchUserLikes } from '@/lib/db';
import { getBookProgressPercent, getBookReadPages, getLocalDateKey } from '@/lib/readingStats';
import type { Book, BookStatus, Comment, Like, Post, PostType, Profile } from '@/types/database';

const STATUS_LABEL_MAP: Record<BookStatus, string> = {
  READING: '읽는 중',
  COMPLETED: '완독',
  WISH: '읽고 싶은 책',
  HOLD: '보류',
};

const POST_TYPE_LABEL_MAP: Record<PostType, string> = {
  QUOTE: '문장 수집',
  PROGRESS: '진도 & 메모',
  NOTE: '자유 단상',
};

export interface BackupBookReview {
  post_id: string;
  post_type: PostType;
  post_type_label: string;
  quote: string | null;
  content: string;
  page_number: number | null;
  is_public: boolean;
  created_at: string;
}

export interface BackupBookItem {
  id: string;
  title: string;
  authors: string;
  publisher: string;
  status: BookStatus;
  status_label: string;
  total_pages: number;
  current_page: number;
  progress_percent: number;
  created_at: string;
  reviews: BackupBookReview[];
}

export interface BackupPostItem {
  id: string;
  book_id: string | null;
  book_title: string | null;
  post_type: PostType;
  post_type_label: string;
  quote: string | null;
  content: string;
  page_number: number | null;
  is_public: boolean;
  visibility_label: string;
  created_at: string;
}

export interface BackupCommentItem {
  id: string;
  post_id: string;
  post_excerpt: string | null;
  content: string;
  created_at: string;
}

export interface BackupLikeItem {
  post_id: string;
  post_excerpt: string | null;
  created_at: string;
}

export interface UserBackupData {
  app: 'Book Tuning (북튜닝)';
  backup_version: string;
  exported_at: string;
  note: string;
  profile: {
    nickname: string;
    email: string | null;
    created_at: string;
  };
  summary: {
    books_count: number;
    completed_books_count: number;
    posts_count: number;
    comments_count: number;
    likes_count: number;
  };
  books: BackupBookItem[];
  posts: BackupPostItem[];
  comments: BackupCommentItem[];
  likes: BackupLikeItem[];
}

/**
 * 백업 파일명 생성 (예: booktuning-backup-2026-12-17.json)
 */
export function formatBackupFilename(ext: 'json' | 'md', date = new Date()): string {
  const datePart = getLocalDateKey(date.toISOString());
  return `booktuning-backup-${datePart}.${ext}`;
}

/**
 * 본인 프로필·서재 도서·기록·댓글·좋아요만으로 안전한 백업 데이터 객체 조립
 * (비밀번호, 브라우저 전용 Gemini API 키, 타인의 비공개 데이터는 절대 포함하지 않음)
 */
export function buildUserBackupData(params: {
  profile: Profile;
  email: string | null;
  accountCreatedAt?: string | null;
  books: Book[];
  allPosts: Post[];
  comments: Comment[];
  likes: Like[];
  exportedAt?: string;
}): UserBackupData {
  const { profile, email, accountCreatedAt, books, allPosts, comments, likes } = params;
  const userId = profile.id;

  const myBooks = books.filter((b) => b.user_id === userId);
  const myBookMap = new Map<string, Book>(myBooks.map((b) => [b.id, b]));
  const myPosts = allPosts.filter((p) => p.user_id === userId);

  // 댓글·좋아요 맥락 표시는 본인 글 또는 공개된 글만 허용 (타인 비공개 정보 차단)
  const visiblePostExcerptMap = new Map<string, string>();
  allPosts.forEach((p) => {
    if (p.user_id === userId || p.is_public) {
      const raw = (p.quote || p.content || '').trim();
      if (raw) {
        visiblePostExcerptMap.set(p.id, raw.slice(0, 80));
      }
    }
  });

  const backupBooks: BackupBookItem[] = myBooks.map((book) => {
    const readPages = getBookReadPages(book);
    const pct = getBookProgressPercent(book);
    const linkedReviews: BackupBookReview[] = myPosts
      .filter((p) => p.book_id === book.id)
      .map((p) => ({
        post_id: p.id,
        post_type: p.post_type,
        post_type_label: POST_TYPE_LABEL_MAP[p.post_type] || p.post_type,
        quote: p.quote ? p.quote : null,
        content: p.content || '',
        page_number: typeof p.page_number === 'number' ? p.page_number : null,
        is_public: Boolean(p.is_public),
        created_at: p.created_at,
      }));

    return {
      id: book.id,
      title: book.title,
      authors: book.authors || '',
      publisher: book.publisher || '',
      status: book.status,
      status_label: STATUS_LABEL_MAP[book.status] || book.status,
      total_pages: book.total_pages || 0,
      current_page: readPages,
      progress_percent: pct,
      created_at: book.created_at,
      reviews: linkedReviews,
    };
  });

  const backupPosts: BackupPostItem[] = myPosts.map((post) => {
    const linkedBook = post.book_id ? post.books || myBookMap.get(post.book_id) : undefined;
    return {
      id: post.id,
      book_id: post.book_id,
      book_title: linkedBook ? linkedBook.title : null,
      post_type: post.post_type,
      post_type_label: POST_TYPE_LABEL_MAP[post.post_type] || post.post_type,
      quote: post.quote ? post.quote : null,
      content: post.content || '',
      page_number: typeof post.page_number === 'number' ? post.page_number : null,
      is_public: Boolean(post.is_public),
      visibility_label: post.is_public ? '전체 공개' : '비공개',
      created_at: post.created_at,
    };
  });

  const myComments: BackupCommentItem[] = comments
    .filter((c) => c.user_id === userId)
    .map((c) => ({
      id: c.id,
      post_id: c.post_id,
      post_excerpt: visiblePostExcerptMap.get(c.post_id) || null,
      content: c.content,
      created_at: c.created_at,
    }));

  const myLikes: BackupLikeItem[] = likes
    .filter((lk) => lk.user_id === userId)
    .map((lk) => ({
      post_id: lk.post_id,
      post_excerpt: visiblePostExcerptMap.get(lk.post_id) || null,
      created_at: lk.created_at,
    }));

  return {
    app: 'Book Tuning (북튜닝)',
    backup_version: '1.0',
    exported_at: params.exportedAt || new Date().toISOString(),
    note: '비밀번호, 개인 Gemini API 키 및 타인의 비공개 정보는 백업에 포함되지 않습니다.',
    profile: {
      nickname: profile.nickname,
      email: email || null,
      created_at: accountCreatedAt || profile.created_at,
    },
    summary: {
      books_count: backupBooks.length,
      completed_books_count: backupBooks.filter((b) => b.status === 'COMPLETED').length,
      posts_count: backupPosts.length,
      comments_count: myComments.length,
      likes_count: myLikes.length,
    },
    books: backupBooks,
    posts: backupPosts,
    comments: myComments,
    likes: myLikes,
  };
}

/**
 * 사람이 읽기 쉬운 Markdown 형식으로 백업 데이터 변환
 */
export function formatBackupMarkdown(backup: UserBackupData): string {
  const lines: string[] = [];
  lines.push('# 북튜닝 (Book Tuning) 내 독서 데이터 백업');
  lines.push('');
  lines.push(`- **내보낸 시각**: ${new Date(backup.exported_at).toLocaleString('ko-KR')}`);
  lines.push(`- **닉네임**: ${backup.profile.nickname}`);
  lines.push(`- **이메일**: ${backup.profile.email || '로컬 모드(미연결)'}`);
  lines.push(`- **가입일**: ${new Date(backup.profile.created_at).toLocaleDateString('ko-KR')}`);
  lines.push(
    `- **요약**: 도서 ${backup.summary.books_count}권 (완독 ${backup.summary.completed_books_count}권) · 기록 ${backup.summary.posts_count}건 · 댓글 ${backup.summary.comments_count}개 · 좋아요 ${backup.summary.likes_count}건`
  );
  lines.push('');
  lines.push(`> ${backup.note}`);
  lines.push('');

  lines.push(`## 1. 내 서재 도서 (${backup.books.length}권)`);
  lines.push('');
  if (backup.books.length === 0) {
    lines.push('등록된 도서가 없습니다.');
    lines.push('');
  } else {
    backup.books.forEach((book, idx) => {
      lines.push(`### ${idx + 1}. ${book.title}`);
      lines.push(`- **저자 / 출판사**: ${book.authors || '저자 미상'} · ${book.publisher || '출판사 미상'}`);
      lines.push(
        `- **상태 / 진도**: ${book.status_label} (${book.current_page}/${book.total_pages}쪽, ${book.progress_percent}%)`
      );
      lines.push(`- **등록일**: ${new Date(book.created_at).toLocaleDateString('ko-KR')}`);
      if (book.reviews.length > 0) {
        lines.push(`- **연결된 기록·감상문 (${book.reviews.length}건)**:`);
        book.reviews.forEach((rev) => {
          const pageText = rev.page_number ? `${rev.page_number}쪽` : '쪽수 미기재';
          const vis = rev.is_public ? '전체 공개' : '비공개';
          const body = [rev.quote ? `"${rev.quote}"` : '', rev.content].filter(Boolean).join(' — ');
          lines.push(`  - [${rev.post_type_label} · ${vis} · ${pageText}] ${body}`);
        });
      }
      lines.push('');
    });
  }

  lines.push(`## 2. 내 독서 기록 (${backup.posts.length}건)`);
  lines.push('');
  if (backup.posts.length === 0) {
    lines.push('작성한 독서 기록이 없습니다.');
    lines.push('');
  } else {
    backup.posts.forEach((post, idx) => {
      const dateText = new Date(post.created_at).toLocaleDateString('ko-KR');
      const pageText = post.page_number ? `${post.page_number}쪽` : '쪽수 미기재';
      lines.push(
        `### ${idx + 1}. [${post.post_type_label} · ${post.visibility_label}] ${post.book_title || '자유 기록'} (${pageText}, ${dateText})`
      );
      if (post.quote) {
        lines.push(`> "${post.quote}"`);
      }
      if (post.content) {
        lines.push(post.content);
      }
      lines.push('');
    });
  }

  lines.push(`## 3. 내가 작성한 댓글 (${backup.comments.length}개)`);
  lines.push('');
  if (backup.comments.length === 0) {
    lines.push('작성한 댓글이 없습니다.');
    lines.push('');
  } else {
    backup.comments.forEach((comment) => {
      const dateText = new Date(comment.created_at).toLocaleDateString('ko-KR');
      const target = comment.post_excerpt ? ` (원문: "${comment.post_excerpt}")` : '';
      lines.push(`- [${dateText}] ${comment.content}${target}`);
    });
    lines.push('');
  }

  lines.push(`## 4. 내가 누른 좋아요 (${backup.likes.length}건)`);
  lines.push('');
  if (backup.likes.length === 0) {
    lines.push('좋아요 기록이 없습니다.');
    lines.push('');
  } else {
    backup.likes.forEach((like) => {
      const dateText = new Date(like.created_at).toLocaleDateString('ko-KR');
      const target = like.post_excerpt ? `"${like.post_excerpt}"` : `게시물 ID: ${like.post_id}`;
      lines.push(`- [${dateText}] ${target}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

function triggerBrowserFileDownload(filename: string, content: string, mimeType: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 최신 계정·댓글·좋아요 정보를 수집해 백업 파일(JSON 또는 Markdown)을 다운로드
 */
export async function collectAndDownloadBackup(params: {
  format: 'json' | 'md';
  profile: Profile;
  books: Book[];
  allPosts: Post[];
}): Promise<{ filename: string; backup: UserBackupData }> {
  const { format, profile, books, allPosts } = params;

  const [authMeta, comments, likes] = await Promise.all([
    getCurrentAuthMeta(profile),
    isSupabaseConfigured
      ? fetchUserComments(profile.id).catch(() => [])
      : Promise.resolve<Comment[]>([]),
    isSupabaseConfigured
      ? fetchUserLikes(profile.id).catch(() => [])
      : Promise.resolve<Like[]>([]),
  ]);

  const backup = buildUserBackupData({
    profile,
    email: authMeta.email,
    accountCreatedAt: authMeta.createdAt,
    books,
    allPosts,
    comments,
    likes,
  });

  const filename = formatBackupFilename(format);
  if (format === 'json') {
    triggerBrowserFileDownload(
      filename,
      JSON.stringify(backup, null, 2),
      'application/json;charset=utf-8'
    );
  } else {
    triggerBrowserFileDownload(
      filename,
      formatBackupMarkdown(backup),
      'text/markdown;charset=utf-8'
    );
  }

  return { filename, backup };
}
