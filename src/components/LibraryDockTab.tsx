'use client';

import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Plus, Search, RotateCcw } from 'lucide-react';
import LibraryStatsBar from '@/components/LibraryStatsBar';
import BookCard from '@/components/BookCard';
import { getBookProgressPercent } from '@/lib/readingStats';
import type { StatsDetailType } from '@/components/StatsDetailModal';
import type { Book, BookStatus } from '@/types/database';

interface LibraryDockTabProps {
  books: Book[];
  isDataLoading: boolean;
  readingCount: number;
  completedCount: number;
  quoteCount: number;
  onSelectStat: (type: StatsDetailType) => void;
  onOpenManualModal: () => void;
  onUpdateProgress: (bookId: string, newPage: number) => void;
  onUpdateTotalPages: (bookId: string, newTotalPages: number) => void;
  onUpdateStatus: (bookId: string, newStatus: BookStatus) => void;
  onSelectForPost: (book: Book) => void;
  onOpenReport: (book: Book) => void;
  onOpenDetail: (book: Book) => void;
  onEditBook: (book: Book) => void;
  onDeleteBook: (book: Book) => void;
}

/**
 * 서재 탭: 개인버전 macOS Dock 가로 서가 캐러셀 + 필터/정렬 + BookCard 상세 관리
 */
export default function LibraryDockTab({
  books,
  isDataLoading,
  readingCount,
  completedCount,
  quoteCount,
  onSelectStat,
  onOpenManualModal,
  onUpdateProgress,
  onUpdateTotalPages,
  onUpdateStatus,
  onSelectForPost,
  onOpenReport,
  onOpenDetail,
  onEditBook,
  onDeleteBook,
}: LibraryDockTabProps) {
  const searchId = useId();
  const sortId = useId();
  const [statusFilter, setStatusFilter] = useState<BookStatus | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<'latest' | 'progress' | 'title'>('latest');
  const [keyword, setKeyword] = useState('');

  // Dock & 휠 캐러셀 상태
  const shellRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef({ startX: 0, scrollLeft: 0, moved: false });

  const displayedBooks = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return books
      .filter((b) => {
        if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
        if (q) {
          const hay = `${b.title} ${b.authors} ${b.publisher}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'progress') {
          return getBookProgressPercent(b) - getBookProgressPercent(a);
        }
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
  }, [books, statusFilter, sortBy, keyword]);

  // 서재 Dock 위에서 마우스 휠 회전 시 가로 캐러셀 이동
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;

    const onNativeWheel = (e: WheelEvent) => {
      const track = trackRef.current;
      if (!track) return;
      if (Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        e.preventDefault();
        e.stopPropagation();
        track.scrollLeft += e.deltaY * 1.3;
      }
    };

    shell.addEventListener('wheel', onNativeWheel, { passive: false });
    return () => shell.removeEventListener('wheel', onNativeWheel);
  }, [displayedBooks.length]);

  const scrollByStep = (dir: -1 | 1) => {
    trackRef.current?.scrollBy({ left: dir * 300, behavior: 'smooth' });
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    setIsDragging(true);
    dragRef.current = { startX: e.pageX - el.offsetLeft, scrollLeft: el.scrollLeft, moved: false };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDragging || !trackRef.current) return;
    const x = e.pageX - trackRef.current.offsetLeft;
    const diff = x - dragRef.current.startX;
    if (Math.abs(diff) > 6) dragRef.current.moved = true;
    trackRef.current.scrollLeft = dragRef.current.scrollLeft - diff * 1.2;
  };

  const getDockCardStyle = (index: number): React.CSSProperties => {
    if (hoveredIdx === null) return {};
    const dist = Math.abs(hoveredIdx - index);
    if (dist === 0) return { transform: 'translateY(-14px) scale(1.14)', zIndex: 30 };
    if (dist === 1) return { transform: 'translateY(-6px) scale(1.06)', zIndex: 20 };
    if (dist === 2) return { transform: 'translateY(-2px) scale(1.02)', zIndex: 10 };
    return { opacity: 0.85 };
  };

  const focusedBook = hoveredIdx !== null ? displayedBooks[hoveredIdx] : null;
  const hasActiveSearch = keyword.trim().length > 0;

  return (
    <div className="space-y-6">
      <LibraryStatsBar
        readingCount={readingCount}
        completedCount={completedCount}
        quoteCount={quoteCount}
        onSelectStat={onSelectStat}
      />

      {/* 필터 및 검색 바 */}
      <div
        data-tour="library-filters"
        className="bg-white border border-[#E8E3D5] rounded-3xl p-4 shadow-sm flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(['ALL', 'READING', 'COMPLETED', 'WISH', 'HOLD'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`touch-target px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-[#2d6a4f] text-white shadow-xs'
                  : 'bg-[#FAF8F0] border border-[#E8E3D5] text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {st === 'ALL'
                ? `전체 (${books.length})`
                : st === 'READING'
                ? '📖 읽는 중'
                : st === 'COMPLETED'
                ? '✅ 완독'
                : st === 'WISH'
                ? '⭐ 읽고 싶은'
                : '⏸ 보류'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <div className="flex items-center gap-1.5 flex-1 sm:w-64">
            <label htmlFor={searchId} className="text-[11px] font-bold text-neutral-600 whitespace-nowrap">
              서재 검색
            </label>
            <div className="relative flex-1">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id={searchId}
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="제목·저자 입력"
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#FAF8F0] border border-[#E8E3D5] text-xs text-neutral-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>
          </div>
          <label htmlFor={sortId} className="sr-only">
            도서 정렬 기준
          </label>
          <select
            id={sortId}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'latest' | 'progress' | 'title')}
            className="px-2.5 py-1.5 rounded-xl bg-[#FAF8F0] border border-[#E8E3D5] text-xs font-semibold text-neutral-700 focus:outline-none"
            aria-label="정렬 기준"
          >
            <option value="latest">최신순</option>
            <option value="progress">진도율순</option>
            <option value="title">제목순</option>
          </select>
        </div>
      </div>

      {/* macOS Dock 스타일 가로 책장 캐러셀 */}
      {!isDataLoading && displayedBooks.length > 0 && (
        <section
          ref={shellRef}
          className="relative bg-gradient-to-b from-white to-[#FAF6EE] border border-[#E8E3D5] rounded-3xl p-4 sm:p-5 shadow-sm overflow-hidden"
        >
          <div className="flex items-center justify-between mb-2 gap-2">
            <span className="text-xs font-bold text-neutral-700 truncate">
              📚 내 책장 프리뷰 {focusedBook ? `· 《${focusedBook.title}》` : '(표지를 누르면 책 상세를 볼 수 있어요)'}
            </span>
            <div className="flex items-center gap-1 flex-shrink-0">
              <button
                type="button"
                onClick={() => scrollByStep(-1)}
                className="p-1.5 rounded-lg bg-white border border-[#E8E3D5] text-neutral-600 hover:text-neutral-900"
                aria-label="왼쪽으로 스크롤"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollByStep(1)}
                className="p-1.5 rounded-lg bg-white border border-[#E8E3D5] text-neutral-600 hover:text-neutral-900"
                aria-label="오른쪽으로 스크롤"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={trackRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={() => setIsDragging(false)}
            onMouseLeave={() => {
              setIsDragging(false);
              setHoveredIdx(null);
            }}
            className="flex items-end gap-4 overflow-x-auto pt-6 pb-3 px-2 no-scrollbar cursor-grab active:cursor-grabbing select-none"
          >
            {displayedBooks.map((book, idx) => {
              const pct = getBookProgressPercent(book);
              return (
                <button
                  key={book.id}
                  type="button"
                  style={getDockCardStyle(idx)}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => {
                    if (dragRef.current.moved) return;
                    onOpenDetail(book);
                  }}
                  aria-label={`${book.title} 상세 보기 (진도율 ${pct}%)`}
                  className="flex-shrink-0 w-24 sm:w-28 text-left transition-all duration-200 origin-bottom"
                >
                  <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden shadow-md border border-black/5 bg-amber-50">
                    {book.thumbnail_url ? (
                      <img
                        src={book.thumbnail_url}
                        alt={book.title}
                        draggable={false}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center p-2 text-center text-[10px] font-bold text-amber-900">
                        {book.title}
                      </div>
                    )}
                    <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded-md bg-black/70 text-white text-[10px] font-bold">
                      {pct}%
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-bold text-neutral-800 truncate">{book.title}</p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 책 카드 상세 관리 그리드 */}
      {isDataLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="h-56 rounded-2xl bg-white border border-[#E8E3D5] p-5 space-y-3 animate-pulse"
            >
              <div className="h-4 w-20 bg-neutral-200 rounded-full" />
              <div className="flex gap-3">
                <div className="w-20 h-28 bg-neutral-200 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-3/4 bg-neutral-200 rounded" />
                  <div className="h-3 w-1/2 bg-neutral-100 rounded" />
                  <div className="h-7 w-full bg-neutral-100 rounded-lg mt-4" />
                </div>
              </div>
              <div className="h-2 w-full bg-neutral-100 rounded-full" />
            </div>
          ))}
        </div>
      ) : displayedBooks.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
          {displayedBooks.map((book, idx) => (
            <div key={book.id} data-tour={idx === 0 ? 'library-shelf' : undefined}>
              <BookCard
                book={book}
                onUpdateProgress={onUpdateProgress}
                onUpdateTotalPages={onUpdateTotalPages}
                onUpdateStatus={onUpdateStatus}
                onSelectForPost={onSelectForPost}
                onOpenReport={onOpenReport}
                onOpenDetail={onOpenDetail}
                onEditBook={onEditBook}
                onDeleteBook={onDeleteBook}
              />
            </div>
          ))}
        </div>
      ) : books.length === 0 ? (
        <div
          data-tour="library-shelf"
          className="py-16 text-center bg-white border border-[#E8E3D5] rounded-3xl p-6"
        >
          <BookOpen className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <h3 className="font-bold text-base text-neutral-800 mb-1">아직 서재에 등록된 책이 없습니다.</h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
            홈 검색창이나 직접 등록 버튼으로 첫 책을 서재에 담아 보세요.
          </p>
          <button
            type="button"
            onClick={onOpenManualModal}
            className="touch-target px-4 py-2.5 text-xs font-bold text-white bg-[#2d6a4f] hover:bg-[#1b4332] rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            새 도서 직접 등록하기
          </button>
        </div>
      ) : hasActiveSearch ? (
        <div
          data-tour="library-shelf"
          className="py-14 text-center bg-white border border-[#E8E3D5] rounded-3xl p-6 space-y-3"
        >
          <Search className="w-10 h-10 text-neutral-300 mx-auto" />
          <h3 className="font-bold text-base text-neutral-800">검색 결과가 없습니다.</h3>
          <p className="text-xs text-neutral-500">
            &ldquo;{keyword.trim()}&rdquo;에 해당하는 책이 현재 필터에 없습니다. 검색어를 지워보세요.
          </p>
          <button
            type="button"
            onClick={() => setKeyword('')}
            className="touch-target px-4 py-2 text-xs font-bold text-neutral-800 bg-[#FAF8F0] border border-[#E8E3D5] hover:border-amber-400 rounded-xl inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>검색어 지우기</span>
          </button>
        </div>
      ) : (
        <div
          data-tour="library-shelf"
          className="py-14 text-center bg-white border border-[#E8E3D5] rounded-3xl p-6 space-y-3"
        >
          <BookOpen className="w-10 h-10 text-neutral-300 mx-auto" />
          <h3 className="font-bold text-base text-neutral-800">선택한 상태의 책이 없습니다.</h3>
          <p className="text-xs text-neutral-500">
            다른 독서 상태 탭을 누르거나 전체 책 목록으로 돌아가 보세요.
          </p>
          <button
            type="button"
            onClick={() => setStatusFilter('ALL')}
            className="touch-target px-4 py-2 text-xs font-bold text-white bg-[#2d6a4f] hover:bg-[#1b4332] rounded-xl inline-flex items-center gap-1.5"
          >
            <span>전체 책 보기</span>
          </button>
        </div>
      )}
    </div>
  );
}
