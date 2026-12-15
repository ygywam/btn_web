'use client';

import React, { useEffect } from 'react';
import { X, BookOpen, Quote, Lock, Globe, Pencil, Trash2 } from 'lucide-react';
import type { Post } from '@/types/database';

interface PostDetailModalProps {
  post: Post | null;
  onClose: () => void;
  onEdit: (post: Post) => void;
  onRequestDelete: (post: Post) => void;
}

/**
 * 홈 최근 기록·달력 기록 클릭 시 기록 전체 내용과 수정·삭제 액션을 보여주는 모달
 */
export default function PostDetailModal({
  post,
  onClose,
  onEdit,
  onRequestDelete,
}: PostDetailModalProps) {
  useEffect(() => {
    if (!post) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [post, onClose]);

  if (!post) return null;

  const typeLabel =
    post.post_type === 'QUOTE'
      ? '📜 문장 수집'
      : post.post_type === 'PROGRESS'
      ? '📖 진도 & 메모'
      : '📝 자유 단상';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-detail-title"
        className="relative w-full max-w-lg max-h-[88vh] bg-white border border-[#E8E3D5] rounded-3xl shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-neutral-100 bg-[#FAF8F0]/70">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
              {typeLabel}
            </span>
            {post.is_public ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                <Globe className="w-3 h-3" /> 전체 공개
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-neutral-500">
                <Lock className="w-3 h-3" /> 비공개
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="touch-target p-2 text-neutral-400 hover:text-neutral-700 rounded-xl"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-neutral-500">
            <div className="flex items-center gap-1.5 font-bold text-neutral-800 min-w-0">
              <BookOpen className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span id="post-detail-title" className="truncate">
                {post.books?.title || '자유 기록'}
              </span>
              {post.page_number ? (
                <span className="text-amber-700 flex-shrink-0">· {post.page_number}쪽</span>
              ) : null}
            </div>
            <time className="flex-shrink-0">
              {new Date(post.created_at).toLocaleDateString('ko-KR', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </time>
          </div>

          {post.quote && (
            <blockquote className="bg-[#FFFDF7] border-l-4 border-amber-500 rounded-r-xl p-3.5 text-sm text-neutral-900 italic font-serif leading-relaxed whitespace-pre-line">
              <Quote className="w-4 h-4 text-amber-400 mb-1" />
              &ldquo;{post.quote}&rdquo;
            </blockquote>
          )}

          {post.content && (
            <div className="p-3.5 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] text-xs sm:text-sm text-neutral-800 whitespace-pre-line leading-relaxed">
              {post.content}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-neutral-100 flex items-center justify-between gap-2 bg-[#FAF8F0]/40">
          <button
            type="button"
            onClick={() => onRequestDelete(post)}
            className="touch-target px-3.5 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>삭제</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="touch-target px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl"
            >
              닫기
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(post);
              }}
              className="touch-target px-4 py-2 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 rounded-xl inline-flex items-center gap-1.5 shadow-xs"
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>수정하기</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
