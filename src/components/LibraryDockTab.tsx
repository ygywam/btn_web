'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Loader2, Plus, Search } from 'lucide-react';
import LibraryStatsBar from '@/components/LibraryStatsBar';
import BookCard from '@/components/BookCard';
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
}: LibraryDockTabProps) {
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
          const pctA = a.total_pages > 0 ? a.current_page / a.total_pages : 0;
          const pctB = b.total_pages > 0 ? b.current_page / b.total_pages : 0;
          return pctB - pctA;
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
          {(['ALL', 'READING', 'COMPLETED', 'WISH'] as const).map((st) => (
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
                : '⭐ 읽고 싶은'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <div className="relative flex-1 sm:w-48">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="서재 내 검색"
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-[#FAF8F0] border border-[#E8E3D5] text-xs text-neutral-800 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
            />
          </div>
          <select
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
      {displayedBooks.length > 0 && (
        <section
          ref={shellRef}
          className="relative bg-gradient-to-b from-white to-[#FAF6EE] border border-[#E8E3D5] rounded-3xl p-4 sm:p-5 shadow-sm overflow-hidden"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-neutral-700">
              📚 내 책장 프리뷰 {focusedBook ? `· 《${focusedBook.title}》` : '(마우스 휠·드래그로 넘겨보세요)'}
            </span>
            <div className="flex items-center gap-1">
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
              const pct =
                book.total_pages > 0
                  ? Math.min(100, Math.round(((book.current_page || 0) / book.total_pages) * 100))
                  : 0;
              return (
                <button
                  key={book.id}
                  type="button"
                  style={getDockCardStyle(idx)}
                  onMouseEnter={() => setHoveredIdx(idx)}
                  onClick={() => {
                    if (dragRef.current.moved) return;
                    onSelectForPost(book);
                  }}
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
        <div className="py-16 flex flex-col items-center justify-center bg-white border border-[#E8E3D5] rounded-3xl gap-2 text-neutral-500">
          <Loader2 className="w-6 h-6 animate-spin text-amber-500" />
          <span className="text-xs">클라우드 서재를 불러오는 중...</span>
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
              />
            </div>
          ))}
        </div>
      ) : (
        <div
          data-tour="library-shelf"
          className="py-16 text-center bg-white border border-[#E8E3D5] rounded-3xl p-6"
        >
          <BookOpen className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <h3 className="font-bold text-base text-neutral-800 mb-1">표시할 책이 없습니다.</h3>
          <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
            홈 검색창이나 직접 등록 버튼으로 책을 추가해 보세요.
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
      )}
    </div>
  );
}
