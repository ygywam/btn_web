import type { Book, Post } from '@/types/database';

/**
 * ISO 날짜 문자열을 로컬 타임존 기준 YYYY-MM-DD 키로 변환
 */
export function getLocalDateKey(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 도서별 읽은 쪽수 단일 기준 계산
 * - 완독 상태이고 전체 쪽수가 있으면 전체 쪽수와 현재 쪽수 중 큰 값을 사용
 * - 그 외에는 0 이상 전체 쪽수 이하로 보정
 */
export function getBookReadPages(book: Book): number {
  const current = Math.max(0, book.current_page || 0);
  const total = Math.max(0, book.total_pages || 0);

  if (book.status === 'COMPLETED' && total > 0) {
    return Math.max(current, total);
  }
  if (total > 0) {
    return Math.min(current, total);
  }
  return current;
}

/**
 * 도서별 진도율(%) 단일 기준 계산
 * - 완독 상태면 항상 100%
 */
export function getBookProgressPercent(book: Book): number {
  if (book.status === 'COMPLETED') {
    return 100;
  }
  const total = Math.max(0, book.total_pages || 0);
  if (total <= 0) return 0;
  const readPages = getBookReadPages(book);
  return Math.min(100, Math.round((readPages / total) * 100));
}

/**
 * 전체 서재 도서의 누적 읽은 쪽수 합계
 */
export function getTotalPagesRead(books: Book[]): number {
  return books.reduce((sum, b) => sum + getBookReadPages(b), 0);
}

/**
 * 완독 도서 누적 쪽수 합계 (도감 기준)
 */
export function getCompletedPagesTotal(books: Book[]): number {
  return books
    .filter((b) => b.status === 'COMPLETED')
    .reduce((sum, b) => sum + getBookReadPages(b), 0);
}

export interface MonthlyReadingStats {
  daysCount: number;
  postsCount: number;
  completedInMonth: number;
  pagesRead: number;
}

/**
 * 특정 월(YYYY-MM)의 독서 일수, 기록 건수, 완독 권수, 읽은 쪽수 계산
 * - 같은 책에 여러 번 기록해도 도서별 최고 진행 쪽수 기준으로 중복 없이 계산
 * - 이전 달까지의 최고 쪽수 대비 해당 월에 늘어난 쪽수를 합산해 통계·진도와 일관성 유지
 */
export function getMonthlyReadingStats(
  books: Book[],
  posts: Post[],
  yearMonth: string
): MonthlyReadingStats {
  const prefix = `${yearMonth}-`;
  const activeDates = new Set<string>();
  let postsCount = 0;

  const prevMaxByBook = new Map<string, number>();
  const monthMaxByBook = new Map<string, number>();
  const hasMonthPostByBook = new Set<string>();
  const hasLaterPostByBook = new Set<string>();
  const monthCompletedBookIds = new Set<string>();

  let freeNotePages = 0;

  for (const post of posts) {
    const dateKey = getLocalDateKey(post.created_at);
    const postMonth = dateKey.slice(0, 7);
    const pageNum = typeof post.page_number === 'number' && post.page_number > 0 ? post.page_number : 0;

    if (dateKey.startsWith(prefix)) {
      activeDates.add(dateKey);
      postsCount += 1;
    }

    if (!post.book_id) {
      if (dateKey.startsWith(prefix) && pageNum > 0) {
        freeNotePages += pageNum;
      }
      continue;
    }

    if (postMonth < yearMonth) {
      if (pageNum > (prevMaxByBook.get(post.book_id) || 0)) {
        prevMaxByBook.set(post.book_id, pageNum);
      }
    } else if (postMonth === yearMonth) {
      hasMonthPostByBook.add(post.book_id);
      if (pageNum > (monthMaxByBook.get(post.book_id) || 0)) {
        monthMaxByBook.set(post.book_id, pageNum);
      }
    } else {
      hasLaterPostByBook.add(post.book_id);
    }
  }

  let pagesRead = freeNotePages;

  for (const book of books) {
    const createdInMonth = getLocalDateKey(book.created_at).startsWith(prefix);
    const hasMonthPost = hasMonthPostByBook.has(book.id);

    if (book.status === 'COMPLETED' && (createdInMonth || hasMonthPost)) {
      monthCompletedBookIds.add(book.id);
    }

    const bookReadPages = getBookReadPages(book);
    if (!hasMonthPost && !(createdInMonth && bookReadPages > 0)) {
      continue;
    }

    const prevMax = prevMaxByBook.get(book.id) || 0;
    const rawMonthMax = monthMaxByBook.get(book.id) || 0;
    const monthMax =
      book.total_pages > 0 ? Math.min(rawMonthMax, book.total_pages) : rawMonthMax;
    const hasLater = hasLaterPostByBook.has(book.id);
    const endPage = hasLater ? monthMax : Math.max(monthMax, bookReadPages);

    pagesRead += Math.max(0, endPage - prevMax);
  }

  return {
    daysCount: activeDates.size,
    postsCount,
    completedInMonth: monthCompletedBookIds.size,
    pagesRead,
  };
}
