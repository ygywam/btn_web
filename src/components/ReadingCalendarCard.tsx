'use client';

import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Book, Post } from '@/types/database';

interface ReadingCalendarCardProps {
  books: Book[];
  posts: Post[];
  onGoToFeed: () => void;
  onSelectBookForPost: (bookId?: string) => void;
}

function getLocalDateKey(isoOrDate: string): string {
  const d = new Date(isoOrDate);
  if (Number.isNaN(d.getTime())) return isoOrDate.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * 챌린지 테이블 없이 Supabase posts.created_at 날짜 기반으로 동작하는 월별 독서기록 캘린더 + 전체 독서 현황 원형 게이지
 */
export default function ReadingCalendarCard({
  books,
  posts,
  onGoToFeed,
  onSelectBookForPost,
}: ReadingCalendarCardProps) {
  const todayStr = useMemo(() => getLocalDateKey(new Date().toISOString()), []);
  const [viewYearMonth, setViewYearMonth] = useState<string>(todayStr.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState<string>('');

  // 날짜별 내 독서기록 맵핑
  const postsByDate = useMemo(() => {
    const map: Record<string, Post[]> = {};
    posts.forEach((p) => {
      const key = getLocalDateKey(p.created_at);
      if (!map[key]) map[key] = [];
      map[key].push(p);
    });
    return map;
  }, [posts]);

  const [yearNum, monthNum] = viewYearMonth.split('-').map(Number);

  // 해당 월의 기록 통계 (읽은 날 수, 읽은 페이지 합산, 완독 권수)
  const monthStats = useMemo(() => {
    const prefix = `${viewYearMonth}-`;
    let daysCount = 0;
    let pagesSum = 0;

    Object.entries(postsByDate).forEach(([dateKey, dayPosts]) => {
      if (dateKey.startsWith(prefix)) {
        daysCount += 1;
        dayPosts.forEach((p) => {
          if (p.page_number && p.page_number > 0) {
            pagesSum += p.page_number;
          }
        });
      }
    });

    const completedInMonth = books.filter(
      (b) => b.status === 'COMPLETED' && getLocalDateKey(b.created_at).startsWith(prefix)
    ).length;

    return { daysCount, pagesSum, completedInMonth };
  }, [postsByDate, books, viewYearMonth]);

  // 달력 그리드 셀 생성
  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(yearNum, monthNum - 1, 1).getDay();
    const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
    const cells: Array<{ day: number | null; dateStr: string }> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push({ day: null, dateStr: '' });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${viewYearMonth}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, dateStr });
    }
    return cells;
  }, [yearNum, monthNum, viewYearMonth]);

  const moveMonth = (delta: number) => {
    const dt = new Date(yearNum, monthNum - 1 + delta, 1);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    setViewYearMonth(`${y}-${m}`);
    setSelectedDate('');
  };

  // 전체 독서 현황 (완독 권수 / 전체 등록 도서)
  const totalBooks = books.length;
  const completedTotal = books.filter((b) => b.status === 'COMPLETED').length;
  const completionPct = totalBooks > 0 ? Math.min(100, Math.round((completedTotal / totalBooks) * 100)) : 0;
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (completionPct / 100) * circumference;

  const selectedPosts = selectedDate ? postsByDate[selectedDate] || [] : [];

  return (
    <section
      data-tour="home-calendar"
      className="bg-white border border-[#E8E3D5] rounded-3xl p-5 shadow-sm space-y-4"
    >
      {/* 상단 헤더 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <h2 className="font-extrabold text-base text-neutral-900 flex items-center gap-1.5">
            <span>🐾</span>
            <span>{monthNum}월 독서기록</span>
          </h2>
          <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FAF8F0] border border-[#E8E3D5] text-xs font-bold text-neutral-700">
            <button
              type="button"
              onClick={() => moveMonth(-1)}
              className="p-0.5 hover:text-amber-700"
              aria-label="이전 달"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-1">{viewYearMonth.replace('-', '.')}</span>
            <button
              type="button"
              onClick={() => moveMonth(1)}
              className="p-0.5 hover:text-amber-700"
              aria-label="다음 달"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToFeed}
          className="text-xs font-semibold text-neutral-500 hover:text-amber-700 transition-colors"
        >
          전체 피드 ›
        </button>
      </div>

      {/* 월별 요약 */}
      <div className="flex items-center gap-3 text-xs font-semibold text-neutral-600">
        <span>{monthStats.daysCount}일 읽음</span>
        <span className="text-neutral-300">|</span>
        <span>{monthStats.pagesSum.toLocaleString()}페이지</span>
        <span className="text-neutral-300">|</span>
        <span>{monthStats.completedInMonth}권 완독</span>
      </div>

      {/* 달력 + 전체 독서 현황 원형 게이지 */}
      <div className="grid grid-cols-1 sm:grid-cols-[1fr_148px] gap-4 items-center">
        <div>
          <div className="grid grid-cols-7 text-center text-[11px] font-bold text-neutral-400 mb-1.5">
            <span className="text-rose-500">S</span>
            <span>M</span>
            <span>T</span>
            <span>W</span>
            <span>T</span>
            <span>F</span>
            <span>S</span>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((cell, idx) => {
              if (!cell.day) {
                return <div key={`empty-${idx}`} className="h-8" />;
              }
              const dayPosts = postsByDate[cell.dateStr] || [];
              const hasRecord = dayPosts.length > 0;
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(isSelected ? '' : cell.dateStr)}
                  title={hasRecord ? `${cell.dateStr}: 기록 ${dayPosts.length}건` : cell.dateStr}
                  className={`h-8 rounded-lg text-xs font-bold transition-all flex items-center justify-center ${
                    hasRecord
                      ? 'bg-[#d96b38] text-white shadow-xs hover:bg-[#c25928]'
                      : isToday
                      ? 'bg-amber-50 text-amber-800 border-2 border-[#d96b38]'
                      : 'bg-[#F5F2EB] text-neutral-700 hover:bg-[#EAE3D5]'
                  } ${isSelected ? 'ring-2 ring-neutral-900 ring-offset-1' : ''}`}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>
        </div>

        {/* 우측: 전체 독서 현황 원형 게이지 */}
        <div className="flex flex-col items-center justify-center p-3 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5]/80 text-center">
          <div className="text-xs font-bold text-neutral-700 mb-2 flex items-center gap-1">
            <span>📖</span>
            <span>전체 독서 현황</span>
          </div>
          <div className="relative w-24 h-24 flex items-center justify-center">
            <svg className="w-24 h-24 -rotate-90" viewBox="0 0 96 96">
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="#E8E3D5"
                strokeWidth="8"
              />
              <circle
                cx="48"
                cy="48"
                r={radius}
                fill="none"
                stroke="#d96b38"
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-500"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-sm font-extrabold text-neutral-900">
                {completedTotal}
                <span className="text-xs font-medium text-neutral-400">/{totalBooks}</span>
              </span>
            </div>
          </div>
          <p className="text-[11px] font-medium text-neutral-600 mt-2">
            {totalBooks === 0
              ? '첫 책을 등록해 보세요'
              : completedTotal >= totalBooks
              ? '모든 도서를 완독했어요! 🎉'
              : `완독까지 ${totalBooks - completedTotal}권 남았어요`}
          </p>
        </div>
      </div>

      {/* 날짜 선택 시 해당 날짜 기록 미리보기 */}
      {selectedDate && (
        <div className="pt-3 border-t border-neutral-100 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-neutral-800">
              📅 {selectedDate} 기록 ({selectedPosts.length}건)
            </span>
            <button
              type="button"
              onClick={() => onSelectBookForPost(undefined)}
              className="text-[11px] font-bold text-[#2d6a4f] hover:underline"
            >
              + 기록 추가
            </button>
          </div>
          {selectedPosts.length === 0 ? (
            <p className="text-xs text-neutral-400 py-1">이 날짜에 남긴 독서 기록이 없습니다.</p>
          ) : (
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {selectedPosts.map((p) => (
                <div
                  key={p.id}
                  className="p-2.5 rounded-xl bg-[#FAF8F0] border border-[#E8E3D5] text-xs"
                >
                  <div className="font-bold text-neutral-800 truncate">
                    {p.books?.title || '자유 기록'}
                    {p.page_number ? ` · ${p.page_number}쪽` : ''}
                  </div>
                  <p className="text-neutral-600 line-clamp-2 mt-0.5">
                    {p.quote ? `"${p.quote}"` : p.content}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
