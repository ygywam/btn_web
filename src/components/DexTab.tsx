'use client';

import React, { useMemo } from 'react';
import { Award } from 'lucide-react';
import { getCompletedPagesTotal } from '@/lib/readingStats';
import type { Book } from '@/types/database';

interface DexTabProps {
  books: Book[];
  isLoading?: boolean;
  onOpenReport: (book: Book) => void;
}

/**
 * 도감 탭: 완독한 책(status === 'COMPLETED')의 표지를 컬렉션 형태로 나열
 */
export default function DexTab({ books, isLoading = false, onOpenReport }: DexTabProps) {
  const completedBooks = useMemo(() => {
    return books
      .filter((b) => b.status === 'COMPLETED')
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [books]);

  const totalCompletedPages = useMemo(() => getCompletedPagesTotal(books), [books]);

  return (
    <section data-tour="dex-section" className="space-y-6">
      <div className="bg-white border border-[#E8E3D5] rounded-3xl p-5 sm:p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-extrabold text-lg text-neutral-900 flex items-center gap-2">
            <span>🐾</span>
            <span>완독 도서 도감</span>
          </h2>
          <p className="text-xs text-neutral-500 mt-1">
            그동안 끝까지 읽어낸 책들의 표지 컬렉션입니다. 표지를 누르면 AI 종합 독서감상문을 열어볼 수 있습니다.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="px-4 py-2 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] text-center">
            <span className="block text-[11px] font-semibold text-neutral-500">완독</span>
            <strong className="text-base font-extrabold text-[#2d6a4f]">
              {isLoading ? '·' : `${completedBooks.length}권`}
            </strong>
          </div>
          <div className="px-4 py-2 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] text-center">
            <span className="block text-[11px] font-semibold text-neutral-500">완독 누적</span>
            <strong className="text-base font-extrabold text-amber-800">
              {isLoading ? '·' : `${totalCompletedPages.toLocaleString()}쪽`}
            </strong>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="aspect-[3/4] rounded-2xl bg-white border border-[#E8E3D5] animate-pulse" />
          ))}
        </div>
      ) : completedBooks.length === 0 ? (
        <div className="py-16 text-center bg-white border border-[#E8E3D5] rounded-3xl p-6">
          <Award className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-neutral-800 mb-1">아직 완독한 책이 없어요</h3>
          <p className="text-xs text-neutral-500">
            책을 끝까지 읽고 100%를 달성하면 이곳 도감에 표지가 수집됩니다.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-5">
          {completedBooks.map((book) => (
            <button
              key={book.id}
              type="button"
              onClick={() => onOpenReport(book)}
              className="group text-left bg-white border border-[#E8E3D5] rounded-2xl p-3 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all flex flex-col"
            >
              <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-amber-50 mb-2.5">
                <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-[#2d6a4f] text-white text-[10px] font-bold shadow-xs">
                  ✓ 완독
                </span>
                {book.thumbnail_url ? (
                  <img
                    src={book.thumbnail_url}
                    alt={book.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-3 text-center text-xs font-bold text-amber-900">
                    {book.title}
                  </div>
                )}
              </div>
              <span className="text-xs font-bold text-neutral-900 line-clamp-1">{book.title}</span>
              <span className="text-[11px] text-neutral-500 line-clamp-1 mt-0.5">
                {book.authors || '저자 미상'}
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
