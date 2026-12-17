'use client';

import React, { useState, useEffect, useId, useRef } from 'react';
import {
  X,
  AlertTriangle,
  Download,
  FileText,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  UserX,
  ShieldCheck,
} from 'lucide-react';
import {
  deleteCurrentAccount,
  getCurrentAuthMeta,
  reauthenticateWithPassword,
  startGoogleReauthForDeletion,
  type AuthAccountMeta,
} from '@/lib/auth';
import { collectAndDownloadBackup } from '@/lib/backup';
import type { Book, Post, Profile } from '@/types/database';

interface AccountDeleteModalProps {
  isOpen: boolean;
  profile: Profile | null;
  books: Book[];
  allPosts: Post[];
  initialStep?: 1 | 2 | 3;
  googleReauthCompleted?: boolean;
  onClose: () => void;
  onDeleted: () => void;
}

const CONFIRM_PHRASE = '회원 탈퇴';

/**
 * 3단계 회원 탈퇴 모달
 * 1단계: 삭제 범위·즉시 파기 정책 고지 및 백업받기 권유
 * 2단계: 본인 확인 (이메일 비밀번호 재입력 / Google 재인증)
 * 3단계: 체크박스 + 확인 문구("회원 탈퇴") 최종 확인 후 즉시 영구 삭제
 */
export default function AccountDeleteModal({
  isOpen,
  profile,
  books,
  allPosts,
  initialStep = 1,
  googleReauthCompleted = false,
  onClose,
  onDeleted,
}: AccountDeleteModalProps) {
  const uid = useId();
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const profileId = profile?.id;
  const [step, setStep] = useState<1 | 2 | 3>(initialStep);
  const [authMeta, setAuthMeta] = useState<AuthAccountMeta | null>(null);
  const [isLoadingMeta, setIsLoadingMeta] = useState(false);

  // 백업 상태
  const [isExporting, setIsExporting] = useState<'json' | 'md' | null>(null);
  const [hasBackedUp, setHasBackedUp] = useState(false);
  const [backupNotice, setBackupNotice] = useState('');
  const [backupError, setBackupError] = useState('');

  // 본인 확인 상태
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isVerified, setIsVerified] = useState(googleReauthCompleted);
  const [verifyError, setVerifyError] = useState('');

  // 최종 확인 상태
  const [checkedConfirm, setCheckedConfirm] = useState(false);
  const [phraseInput, setPhraseInput] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    if (!isOpen || !profileId || !profileRef.current) return;

    setStep(initialStep);
    setHasBackedUp(false);
    setBackupNotice('');
    setBackupError('');
    setPassword('');
    setShowPassword(false);
    setVerifyError('');
    setIsVerified(googleReauthCompleted);
    setCheckedConfirm(false);
    setPhraseInput('');
    setDeleteError('');

    setIsLoadingMeta(true);
    getCurrentAuthMeta(profileRef.current)
      .then((meta) => setAuthMeta(meta))
      .finally(() => setIsLoadingMeta(false));
  }, [isOpen, profileId, initialStep, googleReauthCompleted]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isDeleting && !isVerifying && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isDeleting, isVerifying, isExporting, onClose]);

  if (!isOpen || !profile) return null;

  const handleBackup = async (format: 'json' | 'md') => {
    if (isExporting) return;
    setIsExporting(format);
    setBackupError('');
    setBackupNotice('');
    try {
      const { filename } = await collectAndDownloadBackup({
        format,
        profile,
        books,
        allPosts,
      });
      setHasBackedUp(true);
      setBackupNotice(`${filename} 파일이 다운로드되었습니다.`);
    } catch {
      setBackupError('백업 파일을 만들지 못했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsExporting(null);
    }
  };

  const handlePasswordVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authMeta || isVerifying) return;
    setVerifyError('');
    setIsVerifying(true);
    try {
      await reauthenticateWithPassword(authMeta.email || '', password);
      setIsVerified(true);
      setStep(3);
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : '본인 확인에 실패했습니다. 비밀번호를 다시 확인해 주세요.'
      );
    } finally {
      setIsVerifying(false);
    }
  };

  const handleGoogleReauth = async () => {
    if (isVerifying) return;
    setVerifyError('');
    setIsVerifying(true);
    try {
      await startGoogleReauthForDeletion();
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Google 본인 확인을 시작하지 못했습니다.'
      );
      setIsVerifying(false);
    }
  };

  const handleFinalDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isVerified || isDeleting) return;
    setDeleteError('');

    if (!checkedConfirm) {
      setDeleteError('삭제 안내 확인 체크박스를 선택해 주세요.');
      return;
    }
    if (phraseInput.trim() !== CONFIRM_PHRASE) {
      setDeleteError(`확인 문구란에 "${CONFIRM_PHRASE}"를 정확히 입력해 주세요.`);
      return;
    }

    setIsDeleting(true);
    try {
      await deleteCurrentAccount();
      onDeleted();
    } catch (err) {
      setDeleteError(
        err instanceof Error ? err.message : '회원 탈퇴 처리 중 오류가 발생했습니다.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6 bg-black/65 backdrop-blur-xs"
      onClick={() => {
        if (!isDeleting && !isVerifying && !isExporting) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-delete-title"
        className="relative w-full max-w-lg max-h-[92vh] overflow-y-auto bg-white border border-[#E8E3D5] rounded-3xl shadow-2xl p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 헤더 */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center flex-shrink-0">
              <UserX className="w-5 h-5" />
            </div>
            <div>
              <h3 id="account-delete-title" className="font-extrabold text-base sm:text-lg text-neutral-900">
                회원 탈퇴 ({step}/3단계)
              </h3>
              <p className="text-xs text-neutral-500">
                {step === 1
                  ? '삭제 범위 안내 및 데이터 백업'
                  : step === 2
                  ? '계정 본인 확인'
                  : '최종 확인 및 즉시 영구 삭제'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting || isVerifying || Boolean(isExporting)}
            className="touch-target p-1.5 text-neutral-400 hover:text-neutral-700 rounded-xl"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 진행 단계 바 */}
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className={`h-1.5 rounded-full transition-colors ${
                step >= idx ? 'bg-rose-600' : 'bg-neutral-200'
              }`}
            />
          ))}
        </div>

        {/* 1단계: 삭제 범위 & 백업 안내 */}
        {step === 1 && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-950">
              <div className="flex items-center gap-1.5 font-extrabold text-rose-800">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>탈퇴 즉시 아래 데이터가 모두 영구 삭제됩니다</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-rose-900 leading-relaxed">
                <li>
                  <strong>계정 및 프로필</strong>: 인증 계정(이메일/Google 연동) 및 활동 닉네임
                </li>
                <li>
                  <strong>서재 및 독서 기록</strong>: 등록한 책({books.length}권), 비공개·공개 독서 기록·문장·감상문
                </li>
                <li>
                  <strong>커뮤니티 활동</strong>: 공개 피드에 남긴 본인 기록, 댓글, 좋아요 모두 즉시 삭제
                </li>
                <li>
                  <strong>브라우저 로컬 데이터</strong>: 브라우저에 저장된 개인 Gemini API 키·임시 데이터 일괄 삭제
                </li>
              </ul>
              <div className="pt-2 border-t border-rose-200/80 text-[11px] text-rose-900 space-y-1 leading-relaxed">
                <p>
                  • <strong>파기 시점</strong>: 별도 유예 기간(예: 30일 보관) 없이 탈퇴 완료 즉시 영구 삭제합니다.
                </p>
                <p>
                  • <strong>법령상 보관 정보</strong>: 무료 비영리 서비스로 결제·거래 기록을 수집하지 않아 탈퇴 후 별도로 보관하는 개인정보가 없습니다.
                </p>
                <p>
                  • <strong>재가입 안내</strong>: 탈퇴 후 같은 이메일로 다시 가입할 수 있으나, 삭제된 기존 데이터는 복구되지 않습니다.
                </p>
              </div>
            </div>

            {/* 탈퇴 전 백업 권유 박스 */}
            <div className="p-4 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-neutral-900">
                  1단계 먼저: 내 독서 데이터 백업받기 (권장)
                </span>
                {hasBackedUp && (
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#1b4332] text-[10px] font-bold">
                    백업 완료
                  </span>
                )}
              </div>
              <p className="text-[11px] text-neutral-600 leading-relaxed">
                탈퇴 전에 서재의 책과 기록·감상문·댓글·좋아요 내역을 파일로 저장해 둘 수 있습니다.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleBackup('json')}
                  disabled={Boolean(isExporting)}
                  className="touch-target px-3 py-2 text-xs font-bold text-white bg-[#2d6a4f] hover:bg-[#1b4332] rounded-xl flex items-center justify-center gap-1.5"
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
                  onClick={() => handleBackup('md')}
                  disabled={Boolean(isExporting)}
                  className="touch-target px-3 py-2 text-xs font-bold text-neutral-800 bg-white border border-[#E8E3D5] hover:border-amber-400 rounded-xl flex items-center justify-center gap-1.5"
                >
                  {isExporting === 'md' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileText className="w-3.5 h-3.5 text-amber-700" />
                  )}
                  <span>읽기용 백업 (Markdown)</span>
                </button>
              </div>
              {backupNotice && (
                <p role="status" className="text-[11px] font-semibold text-emerald-800">
                  ✓ {backupNotice}
                </p>
              )}
              {backupError && (
                <p role="alert" className="text-[11px] font-semibold text-rose-700">
                  {backupError}
                </p>
              )}
            </div>

            {!hasBackedUp && (
              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 leading-relaxed">
                ⚠️ 백업을 받지 않고 탈퇴를 진행하면 삭제된 서재·문장·감상문은 어떠한 방법으로도 복구할 수 없습니다.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="touch-target px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => setStep(2)}
                className="touch-target px-4 py-2 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl inline-flex items-center gap-1.5"
              >
                <span>{hasBackedUp ? '다음: 본인 확인' : '백업 없이 다음 단계로'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* 2단계: 본인 확인 */}
        {step === 2 && (
          <div className="space-y-4">
            {isLoadingMeta ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-neutral-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>계정 로그인 방식을 확인하는 중...</span>
              </div>
            ) : authMeta?.provider === 'google' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] space-y-1.5 text-xs text-neutral-700">
                  <p className="font-bold text-neutral-900">Google 로그인 계정 본인 확인</p>
                  <p>
                    연결된 Google 계정(<strong>{authMeta.email || 'Google 계정'}</strong>)으로 한 번 더 인증한 뒤 최종 탈퇴 단계로 이동합니다.
                  </p>
                </div>

                {verifyError && (
                  <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
                    {verifyError}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    disabled={isVerifying}
                    className="touch-target px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>이전</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleGoogleReauth}
                    disabled={isVerifying}
                    className="touch-target px-4 py-2.5 text-xs sm:text-sm font-bold text-neutral-900 bg-white border border-neutral-300 hover:bg-neutral-50 rounded-xl inline-flex items-center gap-2 shadow-xs"
                  >
                    {isVerifying ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    )}
                    <span>Google 계정으로 본인 확인</span>
                  </button>
                </div>
              </div>
            ) : authMeta?.provider === 'local' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] text-xs text-neutral-700 leading-relaxed">
                  현재 클라우드 미연결(브라우저 임시 저장) 상태입니다. 탈퇴를 진행하면 이 브라우저에 저장된 프로필·서재·기록·개인 Gemini API 키가 즉시 삭제됩니다.
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="touch-target px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>이전</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsVerified(true);
                      setStep(3);
                    }}
                    className="touch-target px-4 py-2 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl inline-flex items-center gap-1.5"
                  >
                    <span>본인 확인 완료 · 다음 단계</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handlePasswordVerify} noValidate className="space-y-4">
                <div className="p-3.5 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] text-xs text-neutral-700 space-y-1">
                  <p className="font-bold text-neutral-900">이메일 계정 비밀번호 재확인</p>
                  <p className="text-[11px] text-neutral-600">
                    가입 이메일: <strong className="text-neutral-900">{authMeta?.email || '확인 중'}</strong>
                  </p>
                </div>

                {verifyError && (
                  <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                    {verifyError}
                  </div>
                )}

                <div>
                  <label htmlFor={`${uid}-reauth-pw`} className="block text-xs font-bold text-neutral-700 mb-1.5">
                    현재 비밀번호
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                    <input
                      id={`${uid}-reauth-pw`}
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (verifyError) setVerifyError('');
                      }}
                      placeholder="현재 비밀번호를 입력하세요"
                      autoFocus
                      className="w-full pl-9 pr-10 py-2.5 text-sm rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700"
                      aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    disabled={isVerifying}
                    className="touch-target px-3.5 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>이전</span>
                  </button>
                  <button
                    type="submit"
                    disabled={isVerifying}
                    className="touch-target px-4 py-2 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl inline-flex items-center gap-1.5"
                  >
                    {isVerifying ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    <span>본인 확인하기</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* 3단계: 최종 확인 및 즉시 영구 삭제 */}
        {step === 3 && (
          <form onSubmit={handleFinalDelete} noValidate className="space-y-4">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span>본인 확인이 완료되었습니다. 아래 최종 확인을 마치면 즉시 탈퇴됩니다.</span>
            </div>

            <label
              htmlFor={`${uid}-final-check`}
              className="flex items-start gap-2.5 p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 cursor-pointer"
            >
              <input
                id={`${uid}-final-check`}
                type="checkbox"
                checked={checkedConfirm}
                onChange={(e) => {
                  setCheckedConfirm(e.target.checked);
                  if (deleteError) setDeleteError('');
                }}
                className="mt-0.5 w-4 h-4 accent-rose-600 flex-shrink-0"
              />
              <span className="text-xs text-rose-950 leading-relaxed">
                계정, 서재의 책, 비공개·공개 독서 기록·감상문, 댓글, 좋아요 및 브라우저에 저장된 Gemini API 키가 <strong>즉시 영구 삭제되어 복구할 수 없음</strong>을 확인했습니다.
              </span>
            </label>

            <div>
              <label htmlFor={`${uid}-final-phrase`} className="block text-xs font-bold text-neutral-700 mb-1.5">
                확인을 위해 아래 입력칸에 <span className="text-rose-600">&ldquo;{CONFIRM_PHRASE}&rdquo;</span>를 입력해 주세요
              </label>
              <input
                id={`${uid}-final-phrase`}
                type="text"
                value={phraseInput}
                onChange={(e) => {
                  setPhraseInput(e.target.value);
                  if (deleteError) setDeleteError('');
                }}
                placeholder={CONFIRM_PHRASE}
                className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-neutral-50 border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            {deleteError && (
              <div role="alert" className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                disabled={isDeleting}
                className="touch-target px-4 py-2 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl"
              >
                취소 (탈퇴 안 함)
              </button>
              <button
                type="submit"
                disabled={isDeleting}
                className="touch-target px-5 py-2.5 text-xs sm:text-sm font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-xl inline-flex items-center gap-1.5 shadow-sm"
              >
                {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserX className="w-4 h-4" />}
                <span>영구 탈퇴하기</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
