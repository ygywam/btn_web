'use client';

import React, { useState, useEffect, useId } from 'react';
import { X, BookPlus, Loader2, Check } from 'lucide-react';
import type { Book, BookStatus } from '@/types/database';

export interface ManualBookDraft {
  title: string;
  authors: string;
  publisher: string;
  thumbnail_url: string;
  total_pages: number;
  isbn?: string;
}

interface ManualBookModalProps {
  isOpen: boolean;
  initialDraft?: ManualBookDraft | null;
  editingBook?: Book | null;
  onClose: () => void;
  onSubmit: (book: {
    title: string;
    authors: string;
    publisher: string;
    thumbnail_url: string;
    total_pages: number;
    status: BookStatus;
  }) => Promise<void> | void;
  onUpdate?: (
    bookId: string,
    book: {
      title: string;
      authors: string;
      publisher: string;
      thumbnail_url: string;
      total_pages: number;
      status: BookStatus;
    }
  ) => Promise<void> | void;
}

/**
 * 도서 직접 등록, 검색 결과 상세 확인(쪽수 자동 연동), 책 정보 수정을 겸하는 모달
 */
export default function ManualBookModal({
  isOpen,
  initialDraft,
  editingBook,
  onClose,
  onSubmit,
  onUpdate,
}: ManualBookModalProps) {
  const uid = useId();
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [publisher, setPublisher] = useState('');
  const [totalPages, setTotalPages] = useState('250');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [status, setStatus] = useState<BookStatus>('READING');
  const [isFetchingPages, setIsFetchingPages] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const isEditing = Boolean(editingBook);

  useEffect(() => {
    if (!isOpen) return;
    setFormError('');

    if (editingBook) {
      setTitle(editingBook.title || '');
      setAuthors(editingBook.authors || '');
      setPublisher(editingBook.publisher || '');
      setThumbnailUrl(editingBook.thumbnail_url || '');
      setTotalPages(editingBook.total_pages > 0 ? String(editingBook.total_pages) : '250');
      setStatus(editingBook.status || 'READING');
      return;
    }

    if (initialDraft) {
      setTitle(initialDraft.title || '');
      setAuthors(initialDraft.authors || '');
      setPublisher(initialDraft.publisher || '');
      setThumbnailUrl(initialDraft.thumbnail_url || '');
      setTotalPages(initialDraft.total_pages > 0 ? String(initialDraft.total_pages) : '250');
      setStatus('READING');

      // 검색 결과에 쪽수가 0인 경우 국립중앙도서관에서 단건 재조회 시도
      if ((!initialDraft.total_pages || initialDraft.total_pages <= 0) && (initialDraft.isbn || initialDraft.title)) {
        setIsFetchingPages(true);
        fetch(
          `/api/books/search?action=fetch_pages&isbn=${encodeURIComponent(initialDraft.isbn || '')}&title=${encodeURIComponent(initialDraft.title || '')}`
        )
          .then((r) => r.json())
          .then((data) => {
            if (data?.ok && data?.pages > 0) {
              setTotalPages(String(data.pages));
            }
          })
          .catch(() => {})
          .finally(() => setIsFetchingPages(false));
      }
    } else {
      setTitle('');
      setAuthors('');
      setPublisher('');
      setThumbnailUrl('');
      setTotalPages('250');
      setStatus('READING');
    }
  }, [isOpen, initialDraft, editingBook]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!title.trim()) {
      setFormError('도서명을 입력해 주세요.');
      return;
    }

    const parsed = parseInt(totalPages, 10);
    if (Number.isNaN(parsed) || parsed <= 0) {
      setFormError('전체 페이지수는 1쪽 이상의 숫자로 입력해 주세요.');
      return;
    }

    const payload = {
      title: title.trim(),
      authors: authors.trim() || '저자 미상',
      publisher: publisher.trim() || '출판사 미상',
      thumbnail_url: thumbnailUrl.trim(),
      total_pages: parsed,
      status,
    };

    setIsSubmitting(true);
    try {
      if (editingBook && onUpdate) {
        await onUpdate(editingBook.id, payload);
      } else {
        await onSubmit(payload);
      }
      onClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : '도서 정보를 저장하지 못했습니다.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="manual-book-title"
        className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-[#E8E3D5] rounded-3xl shadow-2xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 pb-4 border-b border-neutral-100">
          <div>
            <h3 id="manual-book-title" className="font-bold text-base sm:text-lg text-neutral-900">
              {isEditing ? '✏️ 도서 정보 수정' : '✍️ 도서 상세 정보 확인 및 등록'}
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              {isEditing
                ? '제목, 저자, 전체 쪽수, 독서 상태를 수정합니다.'
                : '도서 정보를 확인·수정하고 내 서재에 바로 담습니다. (기본 비공개)'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="touch-target p-2 text-neutral-400 hover:text-neutral-700 rounded-xl"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isEditing && (
          <div className="mt-4 p-3 rounded-2xl bg-amber-50 border border-amber-200/80 text-[11px] text-neutral-700 leading-relaxed">
            💡 <strong>도서관 정보나루 + 국립중앙도서관(NL) 하이브리드 연동</strong>
            <br />
            검색된 책은 표지·서지 정보와 함께 총 쪽수를 자동 확인합니다. 쪽수가 다르거나 직접 등록할 때는 아래에서 자유롭게 입력해 주세요.
          </div>
        )}

        <form onSubmit={handleFormSubmit} noValidate className="mt-4 space-y-3.5">
          {formError && (
            <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor={`${uid}-title`} className="block text-xs font-bold text-neutral-700 mb-1">
              도서명 (제목) <span className="text-rose-500">*</span>
            </label>
            <input
              id={`${uid}-title`}
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="도서명을 입력하세요"
              required
              className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-neutral-50 border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${uid}-authors`} className="block text-xs font-bold text-neutral-700 mb-1">
                저자
              </label>
              <input
                id={`${uid}-authors`}
                type="text"
                value={authors}
                onChange={(e) => setAuthors(e.target.value)}
                placeholder="저자 이름"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-neutral-50 border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900"
              />
            </div>
            <div>
              <label htmlFor={`${uid}-publisher`} className="block text-xs font-bold text-neutral-700 mb-1">
                출판사
              </label>
              <input
                id={`${uid}-publisher`}
                type="text"
                value={publisher}
                onChange={(e) => setPublisher(e.target.value)}
                placeholder="출판사"
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-neutral-50 border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${uid}-pages`} className="flex items-center gap-1.5 text-xs font-bold text-neutral-700 mb-1">
                <span>전체 페이지수 (쪽) *</span>
                {isFetchingPages && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-amber-700 font-medium">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    NL 조회 중
                  </span>
                )}
              </label>
              <input
                id={`${uid}-pages`}
                type="number"
                min={1}
                value={totalPages}
                onChange={(e) => setTotalPages(e.target.value)}
                placeholder="예: 320"
                required
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-neutral-50 border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900"
              />
            </div>
            <div>
              <label htmlFor={`${uid}-status`} className="block text-xs font-bold text-neutral-700 mb-1">
                독서 상태
              </label>
              <select
                id={`${uid}-status`}
                value={status}
                onChange={(e) => setStatus(e.target.value as BookStatus)}
                className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl bg-neutral-50 border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900"
              >
                <option value="READING">📖 읽고 있는 책</option>
                <option value="WISH">⭐ 읽고 싶은 책</option>
                <option value="COMPLETED">✅ 완독한 책</option>
                <option value="HOLD">⏸ 보류</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor={`${uid}-thumbnail`} className="block text-xs font-bold text-neutral-700 mb-1">
              표지 이미지 URL (선택)
            </label>
            <input
              id={`${uid}-thumbnail`}
              type="url"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2 text-xs rounded-xl bg-neutral-50 border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-amber-500 text-neutral-900"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="touch-target px-4 py-2 text-xs font-semibold text-neutral-600 bg-neutral-100 hover:bg-neutral-200 rounded-xl transition-colors"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="touch-target px-5 py-2 text-xs sm:text-sm font-bold text-white bg-[#2d6a4f] hover:bg-[#1b4332] disabled:opacity-50 rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : isEditing ? (
                <Check className="w-4 h-4" />
              ) : (
                <BookPlus className="w-4 h-4" />
              )}
              <span>{isEditing ? '수정 저장' : '내 서재에 등록'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
