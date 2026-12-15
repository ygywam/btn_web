'use client';

import React, { useEffect } from 'react';
import {
  X,
  BookOpen,
  Sparkles,
  PenLine,
  Pencil,
  Trash2,
  Lock,
  Globe,
  Quote,
} from 'lucide-react';
import { getBookProgressPercent, getBookReadPages } from '@/lib/readingStats';
import type { Book, BookStatus, Post } from '@/types/database';

interface BookDetailModalProps {
  book: Book | null;
  posts: Post[];
  onClose: () => void;
  onUpdateProgress: (bookId: string, newPage: number) => void;
  onUpdateStatus: (bookId: string, newStatus: BookStatus) => void;
  onSelectForPost: (book: Book) => void;
  onOpenReport: (book: Book) => void;
  onEditBook: (book: Book) => void;
  onRequestDeleteBook: (book: Book) => void;
  onEditPost?: (post: Post) => void;
  onRequestDeletePost?: (post: Post) => void;
}

const STATUS_BADGE: Record<BookStatus, { label: string; className: string }> = {
  READING: { label: '읽는 중', className: 'bg-amber-100 text-amber-800 border-amber-300' },
  COMPLETED: { label: '완독 🎉', className: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  WISH: { label: '읽고 싶은 책', className: 'bg-blue-100 text-blue-800 border-blue-300' },
  HOLD: { label: '보류', className: 'bg-neutral-100 text-neutral-700 border-neutral-300' },
};

/**
 * 도서 상세 정보, 진도 조절, 해당 책의 기록 목록, 수정·삭제를 한곳에서 다루는 모달
 */
export default function BookDetailModal({
  book,
  posts,
  onClose,
  onUpdateProgress,
  onUpdateStatus,
  onSelectForPost,
  onOpenReport,
  onEditBook,
  onRequestDeleteBook,
  onEditPost,
  onRequestDeletePost,
}: BookDetailModalProps) {
  useEffect(() => {
    if (!book) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [book, onClose]);

  if (!book) return null;

  const readPages = getBookReadPages(book);
  const pct = getBookProgressPercent(book);
  const bookPosts = posts.filter((p) => p.book_id === book.id);
  const badge = STATUS_BADGE[book.status];

  const handleQuickPage = (delta: number) => {
    const base = readPages;
    const next = Math.max(0, base + delta);
    const clamped = book.total_pages > 0 ? Math.min(next, book.total_pages) : next;
    onUpdateProgress(book.id, clamped);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-detail-title"
        className="relative w-full max-w-2xl max-h-[90vh] bg-white border border-[#E8E3D5] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 bg-[#FAF8F0]/60">
          <div className="flex items-center gap-2 min-w-0">
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.className}`}>
              {badge.label}
            </span>
            <h3 id="book-detail-title" className="font-extrabold text-sm sm:text-base text-neutral-900 truncate">
              도서 상세 & 기록
            </h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEditBook(book);
              }}
              className="touch-target px-2.5 py-1.5 text-xs font-semibold text-neutral-700 hover:bg-neutral-100 rounded-xl inline-flex items-center gap-1"
              aria-label="책 정보 수정"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">정보 수정</span>
            </button>
            <button
              type="button"
              onClick={() => onRequestDeleteBook(book)}
              className="touch-target px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-xl inline-flex items-center gap-1"
              aria-label="책 삭제"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">삭제</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="touch-target p-2 text-neutral-400 hover:text-neutral-700 rounded-xl"
              aria-label="닫기"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* 책 메타 & 진도 */}
          <div className="flex flex-col sm:flex-row gap-4 p-4 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5]">
            <div className="w-24 h-36 rounded-xl overflow-hidden shadow-md bg-amber-100 border border-black/5 flex-shrink-0 mx-auto sm:mx-0">
              {book.thumbnail_url ? (
                <img src={book.thumbnail_url} alt={book.title} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-2 text-center text-amber-800">
                  <BookOpen className="w-6 h-6 mb-1" />
                  <span className="text-[10px] font-bold line-clamp-2">{book.title}</span>
                </div>
              )}
            </div>

            <div className="flex-1 min-w-0 space-y-3">
              <div>
                <h4 className="font-extrabold text-base sm:text-lg text-neutral-900 leading-snug">
                  {book.title}
                </h4>
                <p className="text-xs text-neutral-600 mt-0.5">
                  {book.authors || '저자 미상'}
                  {book.publisher ? ` · ${book.publisher}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="book-detail-status" className="text-xs font-bold text-neutral-700">
                  독서 상태:
                </label>
                <select
                  id="book-detail-status"
                  value={book.status}
                  onChange={(e) => onUpdateStatus(book.id, e.target.value as BookStatus)}
                  className="text-xs font-semibold py-1 px-2.5 rounded-lg bg-white border border-neutral-200 text-neutral-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  <option value="READING">📖 읽는 중</option>
                  <option value="COMPLETED">✅ 완독</option>
                  <option value="WISH">⭐ 읽고 싶은 책</option>
                  <option value="HOLD">⏸ 보류</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className={pct === 100 ? 'text-emerald-700' : 'text-amber-800'}>
                    진도율 {pct}%
                  </span>
                  <span className="text-neutral-600">
                    {readPages.toLocaleString()} / {book.total_pages > 0 ? `${book.total_pages.toLocaleString()}p` : '?p'}
                  </span>
                </div>
                <div className="h-2.5 w-full bg-white rounded-full overflow-hidden border border-[#E8E3D5]">
                  <div
                    className={`h-full transition-all duration-300 rounded-full ${
                      pct === 100 ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => handleQuickPage(-5)}
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white border border-[#E8E3D5] hover:bg-neutral-50 text-neutral-700"
                  >
                    -5p
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickPage(5)}
                    className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white border border-[#E8E3D5] hover:bg-neutral-50 text-neutral-700"
                  >
                    +5p
                  </button>
                  <button
                    type="button"
                    onClick={() => handleQuickPage(10)}
                    className="px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900"
                  >
                    +10p
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenReport(book);
                    }}
                    className="touch-target px-3 py-1.5 text-xs font-semibold rounded-xl bg-white border border-[#E8E3D5] hover:border-amber-400 text-neutral-800 inline-flex items-center gap-1"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>종합 감상문</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectForPost(book);
                    }}
                    className="touch-target px-3 py-1.5 text-xs font-bold rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 inline-flex items-center gap-1 shadow-xs"
                  >
                    <PenLine className="w-3.5 h-3.5" />
                    <span>기록 남기기</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 이 책의 기록 목록 */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-extrabold text-sm text-neutral-900">
                이 책에 남긴 내 기록 ({bookPosts.length}건)
              </h4>
            </div>

            {bookPosts.length === 0 ? (
              <div className="py-8 text-center rounded-2xl bg-[#FAF8F0]/60 border border-dashed border-[#E8E3D5] text-xs text-neutral-500">
                아직 이 책에 남긴 기록이 없습니다. 상단 [기록 남기기]로 첫 문장이나 메모를 남겨보세요.
              </div>
            ) : (
              <div className="space-y-2.5">
                {bookPosts.map((post) => (
                  <div
                    key={post.id}
                    className="p-3.5 rounded-2xl bg-white border border-[#E8E3D5] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5">
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
                          {post.post_type === 'QUOTE'
                            ? '문장수집'
                            : post.post_type === 'PROGRESS'
                            ? '진도기록'
                            : '자유단상'}
                        </span>
                        {post.is_public ? (
                          <span className="inline-flex items-center gap-0.5 text-emerald-700 font-semibold">
                            <Globe className="w-3 h-3" /> 공개
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-neutral-500 font-semibold">
                            <Lock className="w-3 h-3" /> 비공개
                          </span>
                        )}
                        <span className="text-neutral-400">
                          {new Date(post.created_at).toLocaleDateString('ko-KR')}
                          {post.page_number ? ` · ${post.page_number}쪽` : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-1">
                        {onEditPost && (
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onEditPost(post);
                            }}
                            className="p-1 text-neutral-500 hover:text-amber-700 rounded-lg"
                            aria-label="기록 수정"
                            title="기록 수정"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {onRequestDeletePost && (
                          <button
                            type="button"
                            onClick={() => onRequestDeletePost(post)}
                            className="p-1 text-neutral-400 hover:text-rose-600 rounded-lg"
                            aria-label="기록 삭제"
                            title="기록 삭제"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    {post.quote && (
                      <blockquote className="bg-[#FFFDF7] border-l-4 border-amber-400 rounded-r-xl p-2.5 text-xs text-neutral-800 italic font-serif">
                        <Quote className="w-3 h-3 text-amber-500 inline mr-1" />
                        &ldquo;{post.quote}&rdquo;
                      </blockquote>
                    )}

                    {post.content && (
                      <p className="text-xs text-neutral-700 whitespace-pre-line leading-relaxed">
                        {post.content}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
