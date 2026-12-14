'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { Search, Loader2, PenLine, KeyRound } from 'lucide-react';
import ReadingCalendarCard from '@/components/ReadingCalendarCard';
import { getUserGeminiKey } from '@/lib/userGeminiKey';
import type { ManualBookDraft } from '@/components/ManualBookModal';
import type { Book, Post } from '@/types/database';

interface HomeTabProps {
  books: Book[];
  posts: Post[];
  isLoading: boolean;
  onOpenManualModal: (draft?: ManualBookDraft | null) => void;
  onOpenGeminiModal: () => void;
  onSelectBookForPost: (bookId?: string) => void;
  onGoToLibrary: () => void;
  onGoToFeed: () => void;
}

const SEGMENT_COUNT = 24;

/**
 * 홈 탭: 도서관 정보나루+NL 도서 검색바 + 지금 읽는 책(세그먼트 바) + 월별 독서기록 캘린더 + 최근 독서기록
 */
export default function HomeTab({
  books,
  posts,
  isLoading,
  onOpenManualModal,
  onOpenGeminiModal,
  onSelectBookForPost,
  onGoToLibrary,
  onGoToFeed,
}: HomeTabProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchError, setSearchError] = useState('');
  const [apiStatus, setApiStatus] = useState<{ data4libraryConnected: boolean; nlConnected: boolean } | null>(null);
  const [hasUserGeminiKey, setHasUserGeminiKey] = useState(false);

  useEffect(() => {
    setHasUserGeminiKey(Boolean(getUserGeminiKey()));
    const onKeyChanged = () => setHasUserGeminiKey(Boolean(getUserGeminiKey()));
    window.addEventListener('booktuning-gemini-key-changed', onKeyChanged);

    fetch('/api/books/search?action=status', { cache: 'no-store' })
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          setApiStatus({
            data4libraryConnected: Boolean(data.data4libraryConnected),
            nlConnected: Boolean(data.nlConnected),
          });
        }
      })
      .catch(() => {});

    return () => window.removeEventListener('booktuning-gemini-key-changed', onKeyChanged);
  }, []);

  const readingBooks = useMemo(
    () => books.filter((b) => b.status === 'READING'),
    [books]
  );

  const recentPosts = useMemo(() => posts.slice(0, 5), [posts]);

  const handleSearch = async () => {
    if (!searchQuery.trim() || searching) return;
    setSearching(true);
    setSearchError('');
    try {
      const res = await fetch(`/api/books/search?query=${encodeURIComponent(searchQuery.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || '도서 검색에 실패했습니다.');
      }
      if (data.sourceEngine === 'data4library+nl') {
        setApiStatus((prev) => ({
          data4libraryConnected: true,
          nlConnected: prev?.nlConnected ?? false,
        }));
      }
      setSearchResults(data.documents || data.books || []);
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : '검색 중 오류가 발생했습니다.');
      setSearchResults([]);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. 상단 둥근 도서 검색바 + 직접 등록 */}
      <section data-tour="home-search-bar" className="space-y-2.5">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="flex-1 flex items-center gap-2 bg-white border border-[#E8E3D5] rounded-full px-4 py-1.5 shadow-sm focus-within:ring-2 focus-within:ring-amber-500/40">
            <Search className="w-4 h-4 text-neutral-400 flex-shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="책 제목/저자 검색하기 (도서관 정보나루+국립중앙도서관)"
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-neutral-900 placeholder:text-neutral-400 focus:outline-none py-1.5"
            />
            <button
              type="button"
              onClick={handleSearch}
              disabled={searching}
              className="px-4 py-1.5 rounded-full bg-[#2d6a4f] hover:bg-[#1b4332] text-white text-xs font-bold transition-colors flex-shrink-0 inline-flex items-center gap-1"
            >
              {searching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>{searching ? '검색 중' : '검색'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => onOpenManualModal(null)}
            className="touch-target px-4 py-2 rounded-full bg-white border border-[#E8E3D5] hover:border-amber-400 text-xs font-bold text-neutral-800 shadow-sm transition-all inline-flex items-center justify-center gap-1.5 flex-shrink-0"
          >
            <PenLine className="w-3.5 h-3.5 text-amber-700" />
            <span>직접 등록</span>
          </button>
        </div>

        {/* 표준 검색 엔진 및 API 연결 상태 안내 바 */}
        <div className="flex flex-col gap-1.5 px-3.5 py-2 rounded-2xl bg-amber-50/90 border border-amber-200/70 text-[11px] text-neutral-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-extrabold text-amber-900 bg-amber-200/80 px-2 py-0.5 rounded-full text-[10px]">
                표준 검색
              </span>
              <span>
                <strong>도서관 정보나루</strong>(표지·서지정보) + <strong>국립중앙도서관</strong>(총 쪽수 자동 연동)
              </span>
            </div>
            <span className="text-[10px] text-neutral-400">
              ※ 카카오·알라딘·네이버 도서 검색 API 종료 대응 표준 엔진
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-amber-200/50">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                  apiStatus?.data4libraryConnected
                    ? 'bg-emerald-100 text-[#1b4332]'
                    : 'bg-white border border-amber-300 text-amber-900'
                }`}
              >
                {apiStatus === null
                  ? '도서 검색 확인 중...'
                  : apiStatus.data4libraryConnected
                  ? '● 정보나루 검색 연결됨'
                  : '○ 정보나루 검색 미연결 (샘플 모드 · Vercel에 DATA4LIBRARY_API_KEY 등록 필요)'}
              </span>
              {apiStatus && (
                <span
                  className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                    apiStatus.nlConnected
                      ? 'bg-emerald-100 text-[#1b4332]'
                      : 'bg-white border border-neutral-200 text-neutral-500'
                  }`}
                >
                  {apiStatus.nlConnected ? '● NL 쪽수 연동됨' : '○ NL 쪽수 미연결 (직접 입력 가능)'}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <span
                className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                  hasUserGeminiKey
                    ? 'bg-emerald-100 text-[#1b4332]'
                    : 'bg-rose-50 border border-rose-200 text-rose-700'
                }`}
              >
                {hasUserGeminiKey ? '● 내 Gemini AI 연결됨' : '○ 개인 Gemini AI 미연결'}
              </span>
              <button
                type="button"
                onClick={onOpenGeminiModal}
                className="px-2.5 py-0.5 rounded-full bg-white border border-[#2d6a4f] text-[#2d6a4f] hover:bg-[#2d6a4f] hover:text-white font-bold text-[10px] transition-colors inline-flex items-center gap-1"
              >
                <KeyRound className="w-3 h-3" />
                <span>{hasUserGeminiKey ? 'AI 키 관리' : '무료 AI 키 연결 방법'}</span>
              </button>
            </div>
          </div>
        </div>

        {searchError && (
          <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {searchError}
          </div>
        )}

        {/* 검색 결과 드롭다운 카드 */}
        {searchResults.length > 0 && (
          <div className="bg-white border border-[#E8E3D5] rounded-3xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-extrabold text-neutral-900">
                  검색 결과 ({searchResults.length}권)
                </h3>
                <p className="text-[11px] text-amber-800">
                  💡 책을 선택하면 서지 정보와 쪽수를 확인한 뒤 내 서재에 등록합니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSearchResults([])}
                className="px-3 py-1 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-600 hover:bg-neutral-50"
              >
                닫기
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
              {searchResults.map((item, idx) => {
                const authorText = Array.isArray(item.authors)
                  ? item.authors.join(', ')
                  : item.author || '저자 미상';
                const totalPages = item.total_pages || item.totalPages || 0;
                return (
                  <div
                    key={`${item.isbn || item.title}-${idx}`}
                    className="flex items-center gap-3 p-2.5 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5]"
                  >
                    {item.thumbnail ? (
                      <img
                        src={item.thumbnail}
                        alt={item.title}
                        className="w-10 h-14 object-cover rounded-lg shadow-xs flex-shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-14 rounded-lg bg-amber-100 flex items-center justify-center text-[10px] font-bold text-amber-800 flex-shrink-0">
                        표지
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-xs text-neutral-900 truncate">{item.title}</p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {authorText} · {item.publisher || '출판사 미상'}
                      </p>
                      <p className="text-[11px] font-semibold text-amber-800 mt-0.5">
                        {totalPages > 0 ? `📖 총 ${totalPages}쪽 (NL 연동)` : '📄 선택 시 쪽수 확인'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenManualModal({
                          title: item.title || '',
                          authors: authorText,
                          publisher: item.publisher || '',
                          thumbnail_url: item.thumbnail || '',
                          total_pages: totalPages,
                          isbn: item.isbn || '',
                        });
                        setSearchResults([]);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-white border border-[#2d6a4f] text-[#2d6a4f] hover:bg-[#2d6a4f] hover:text-white text-xs font-bold transition-colors flex-shrink-0"
                    >
                      선택
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 2. PC 2단 / 모바일 1단 대시보드 그리드 */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5 items-start">
        {/* 좌측 열: 지금 읽는 책 + 최근 독서기록 */}
        <div className="space-y-5">
          <section
            data-tour="home-reading-now"
            className="bg-white border border-[#E8E3D5] rounded-3xl p-5 shadow-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span>🔖</span>
                <h2 className="font-extrabold text-base text-neutral-900">지금 읽는 책</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#1b4332] text-xs font-bold">
                  {readingBooks.length}
                </span>
              </div>
              <button
                type="button"
                onClick={onGoToLibrary}
                className="text-xs font-semibold text-neutral-500 hover:text-amber-700 transition-colors"
              >
                서재 보기 ›
              </button>
            </div>

            {isLoading && books.length === 0 ? (
              <div className="h-28 rounded-2xl bg-neutral-100 animate-pulse" />
            ) : readingBooks.length === 0 ? (
              <div className="py-8 px-4 rounded-2xl bg-[#FAF8F0] border border-dashed border-[#E8E3D5] text-center">
                <p className="text-sm font-bold text-neutral-700">지금 읽고 있는 책이 없습니다</p>
                <p className="text-xs text-neutral-500 mt-1">
                  위 검색창에서 책을 검색하거나 직접 등록해 보세요.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {readingBooks.map((book) => {
                  const pct =
                    book.total_pages > 0
                      ? Math.min(100, Math.round(((book.current_page || 0) / book.total_pages) * 100))
                      : 0;
                  const filled = Math.round((pct / 100) * SEGMENT_COUNT);
                  return (
                    <article
                      key={book.id}
                      onClick={() => onSelectBookForPost(book.id)}
                      className="flex gap-3.5 p-3 rounded-2xl bg-[#FAF8F0]/70 hover:bg-[#FAF8F0] border border-[#E8E3D5] cursor-pointer transition-all"
                    >
                      {book.thumbnail_url ? (
                        <img
                          src={book.thumbnail_url}
                          alt={book.title}
                          className="w-14 h-20 object-cover rounded-xl shadow-xs flex-shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-20 rounded-xl bg-amber-100 flex items-center justify-center text-[10px] font-bold text-amber-800 text-center p-1 flex-shrink-0">
                          {book.title}
                        </div>
                      )}
                      <div className="flex-1 min-w-0 flex flex-col justify-between">
                        <div>
                          <h3 className="font-bold text-sm text-neutral-900 truncate">{book.title}</h3>
                          <p className="text-xs text-neutral-500 truncate">
                            {book.authors || '저자 미상'}
                            {book.publisher ? ` · ${book.publisher}` : ''}
                          </p>
                        </div>
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 flex items-center gap-0.5">
                              {Array.from({ length: SEGMENT_COUNT }).map((_, i) => (
                                <span
                                  key={i}
                                  className={`h-2 flex-1 rounded-xs ${
                                    i < filled ? 'bg-[#d96b38]' : 'bg-[#E5DFD3]'
                                  }`}
                                />
                              ))}
                            </div>
                            <span className="text-xs font-extrabold text-[#d96b38] w-9 text-right">
                              {pct}%
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500">
                            현재 페이지 <strong className="text-neutral-800">{book.current_page || 0}</strong> /{' '}
                            {book.total_pages || '?'}쪽
                          </p>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 최근 내 독서기록 */}
          <section className="bg-white border border-[#E8E3D5] rounded-3xl p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span>📖</span>
                <h2 className="font-extrabold text-base text-neutral-900">최근 독서기록</h2>
              </div>
              <button
                type="button"
                onClick={onGoToFeed}
                className="text-xs font-semibold text-neutral-500 hover:text-amber-700 transition-colors"
              >
                전체보기 ›
              </button>
            </div>

            {recentPosts.length === 0 ? (
              <div className="py-6 text-center text-xs text-neutral-400">
                아직 작성한 독서 기록이 없습니다. 상단 [기록하기] 또는 책을 눌러 첫 기록을 남겨보세요.
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-3 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5]/80 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#1b4332] font-bold flex-shrink-0">
                          {post.post_type === 'QUOTE'
                            ? '문장수집'
                            : post.post_type === 'PROGRESS'
                            ? '독서일지'
                            : '단상'}
                        </span>
                        <span className="font-bold text-neutral-800 truncate">
                          《{post.books?.title || '자유 기록'}》
                        </span>
                      </div>
                      <span className="text-neutral-400 flex-shrink-0">
                        {new Date(post.created_at).toLocaleDateString('ko-KR')}
                        {post.page_number ? ` · ${post.page_number}쪽` : ''}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-700 line-clamp-2 leading-relaxed">
                      {post.quote ? `"${post.quote}"` : post.content}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* 우측 열: 월별 독서기록 캘린더 + 전체 독서 현황 */}
        <ReadingCalendarCard
          books={books}
          posts={posts}
          onGoToFeed={onGoToFeed}
          onSelectBookForPost={onSelectBookForPost}
        />
      </div>
    </div>
  );
}
