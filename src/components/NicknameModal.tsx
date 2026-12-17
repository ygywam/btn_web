'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Check,
  Loader2,
  Download,
  FileText,
  UserX,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react';
import { saveUserNickname, translateAuthError } from '@/lib/auth';
import { collectAndDownloadBackup } from '@/lib/backup';
import type { Book, Post, Profile } from '@/types/database';

interface NicknameModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentProfile: Profile | null;
  books?: Book[];
  allPosts?: Post[];
  onSaved: (updated: Profile) => void;
  onOpenDeleteAccount?: () => void;
}

/**
 * 상단 내비게이션에서 닉네임 변경, 내 데이터 백업(JSON·Markdown), 회원 탈퇴 진입을 제공하는 프로필·계정 설정 모달
 */
export default function NicknameModal({
  isOpen,
  onClose,
  currentProfile,
  books = [],
  allPosts = [],
  onSaved,
  onOpenDeleteAccount,
}: NicknameModalProps) {
  const [nickname, setNickname] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [isExporting, setIsExporting] = useState<'json' | 'md' | null>(null);
  const [backupMessage, setBackupMessage] = useState('');
  const [backupError, setBackupError] = useState('');

  const safeCurrentNickname =
    typeof currentProfile?.nickname === 'string' ? currentProfile.nickname : '';

  useEffect(() => {
    if (isOpen && currentProfile) {
      // 기존 값이 이메일 형태라면 새로 입력하기 쉽도록 비워 두고, 일반 닉네임은 미리 채움
      setNickname(safeCurrentNickname.includes('@') ? '' : safeCurrentNickname);
      setError('');
      setBackupMessage('');
      setBackupError('');
    }
  }, [isOpen, currentProfile, safeCurrentNickname]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, isExporting, onClose]);

  if (!isOpen || !currentProfile) return null;

  const validateNickname = (value: string): string => {
    const trimmed = value.trim();
    if (!trimmed) return '닉네임을 입력해 주세요.';
    if (trimmed.length < 2) return '닉네임은 2자 이상 입력해 주세요.';
    if (trimmed.length > 10) return '닉네임은 10자 이하로 입력해 주세요.';
    return '';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateNickname(nickname);
    if (validationError) {
      setError(validationError);
      return;
    }

    const trimmed = nickname.trim();
    setIsSaving(true);
    setError('');
    try {
      const updated = await saveUserNickname(trimmed);
      onSaved(updated);
      onClose();
    } catch (err) {
      console.error('닉네임 변경 오류:', err);
      setError(
        translateAuthError(
          err,
          '닉네임 저장 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
        )
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDownloadBackup = async (format: 'json' | 'md') => {
    if (isExporting) return;
    setIsExporting(format);
    setBackupMessage('');
    setBackupError('');
    try {
      const { filename, backup } = await collectAndDownloadBackup({
        format,
        profile: currentProfile,
        books,
        allPosts,
      });
      setBackupMessage(
        `${filename} 파일을 저장했습니다. (책 ${backup.summary.books_count}권 · 기록 ${backup.summary.posts_count}건 · 댓글 ${backup.summary.comments_count}개 · 좋아요 ${backup.summary.likes_count}건)`
      );
    } catch (err) {
      console.error('백업 다운로드 오류:', err);
      setBackupError('백업 파일을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsExporting(null);
    }
  };

  const trimmedLength = nickname.trim().length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs"
      onClick={() => {
        if (!isSaving && !isExporting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nickname-modal-title"
        className="relative w-full max-w-md max-h-[92vh] overflow-y-auto bg-white border border-[#E8E3D5] rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div>
            <h3 id="nickname-modal-title" className="font-bold text-base sm:text-lg text-neutral-900">
              닉네임 변경 · 계정 설정
            </h3>
            <p className="text-[11px] text-neutral-500 mt-0.5">
              활동 이름 수정, 내 데이터 백업, 회원 탈퇴를 관리합니다.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving || Boolean(isExporting)}
            className="touch-target p-1 text-neutral-400 hover:text-neutral-700 rounded-lg"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 1. 닉네임 변경 폼 */}
        <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
          <p className="text-xs text-neutral-600 leading-relaxed">
            상단 프로필과 공개 피드·댓글에 표시되는 활동 이름입니다.
          </p>

          {safeCurrentNickname.includes('@') && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900">
              현재 이메일 일부가 표시되고 있습니다. 원하는 닉네임을 입력해 변경해 주세요.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium"
            >
              {error}
            </div>
          )}

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="nickname-change-input"
                className="block text-xs font-bold text-neutral-700"
              >
                새 닉네임 (2~10자)
              </label>
              <span
                className={`text-[11px] font-semibold ${
                  trimmedLength > 10 ? 'text-rose-600' : 'text-neutral-400'
                }`}
              >
                {trimmedLength}/10자
              </span>
            </div>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                id="nickname-change-input"
                type="text"
                value={nickname}
                onChange={(e) => {
                  const next = e.target.value;
                  setNickname(next);
                  if (error) {
                    setError(validateNickname(next));
                  }
                }}
                placeholder="새 닉네임 (2~10자)"
                autoFocus
                className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="touch-target px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="touch-target px-4 py-2 text-xs sm:text-sm font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 rounded-xl flex items-center gap-1.5 transition-all"
            >
              {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              <span>저장하기</span>
            </button>
          </div>
        </form>

        {/* 2. 내 데이터 백업 / 내보내기 */}
        <section className="pt-4 border-t border-neutral-100 space-y-2.5">
          <div>
            <h4 className="text-xs font-extrabold text-neutral-900">
              내 데이터 백업받기
            </h4>
            <p className="text-[11px] text-neutral-500 leading-relaxed mt-0.5">
              프로필·서재 도서·기록·댓글·좋아요 내역을 파일로 내려받습니다. 비밀번호와 개인 Gemini API 키, 타인의 비공개 정보는 포함되지 않습니다.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleDownloadBackup('json')}
              disabled={Boolean(isExporting)}
              className="touch-target px-3 py-2 text-xs font-bold text-white bg-[#2d6a4f] hover:bg-[#1b4332] disabled:opacity-50 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              {isExporting === 'json' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>내 데이터 백업받기 (JSON)</span>
            </button>

            <button
              type="button"
              onClick={() => handleDownloadBackup('md')}
              disabled={Boolean(isExporting)}
              className="touch-target px-3 py-2 text-xs font-bold text-neutral-800 bg-[#FAF8F0] hover:bg-[#EFE9D9] border border-[#E8E3D5] disabled:opacity-50 rounded-xl flex items-center justify-center gap-1.5 transition-colors"
            >
              {isExporting === 'md' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileText className="w-3.5 h-3.5 text-amber-700" />
              )}
              <span>읽기용 요약 (Markdown)</span>
            </button>
          </div>

          {backupMessage && (
            <div
              role="status"
              className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex items-start gap-1.5"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 flex-shrink-0 mt-0.5" />
              <span>{backupMessage}</span>
            </div>
          )}

          {backupError && (
            <div
              role="alert"
              className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-700"
            >
              {backupError}
            </div>
          )}
        </section>

        {/* 3. 회원 탈퇴 (로그아웃과 명확히 분리) */}
        {onOpenDeleteAccount && (
          <section className="pt-4 border-t border-neutral-100">
            <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-900">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-600 flex-shrink-0" />
                  <span>회원 탈퇴 (계정 영구 삭제)</span>
                </div>
                <p className="text-[11px] text-rose-800/90 mt-0.5 leading-snug">
                  로그아웃과 달리 계정·서재·모든 기록이 즉시 영구 삭제됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDeleteAccount();
                }}
                className="touch-target px-3 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl flex items-center gap-1 flex-shrink-0 transition-colors"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>회원 탈퇴</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
