'use client';

import React, { useState, useEffect, useId } from 'react';
import { Mail, Lock, User, Loader2, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import {
  signInWithGoogle,
  signInWithEmail,
  signUpWithEmail,
  saveUserNickname,
  resetPasswordByEmail,
  translateAuthError,
} from '@/lib/auth';
import type { Profile } from '@/types/database';

export type AuthMode = 'LOGIN' | 'SIGNUP' | 'NICKNAME' | 'RESET_PASSWORD';

interface AuthFormProps {
  defaultMode?: 'LOGIN' | 'SIGNUP';
  theme?: 'light' | 'dark';
  showNicknameOnSignup?: boolean;
  onSuccess: (profile: Profile) => void;
  renderSubmitButton?: (opts: {
    label: string;
    isLoading: boolean;
    disabled: boolean;
  }) => React.ReactNode;
}

interface FieldErrors {
  nickname?: string;
  email?: string;
  password?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * 첫 화면(다크 글래스)과 모달(라이트)에서 공용으로 사용하는 인증·계정 생성 폼
 */
export default function AuthForm({
  defaultMode = 'LOGIN',
  theme = 'light',
  showNicknameOnSignup = false,
  onSuccess,
  renderSubmitButton,
}: AuthFormProps) {
  const formUid = useId();
  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  useEffect(() => {
    setMode(defaultMode);
    setErrorMessage('');
    setInfoMessage('');
    setFieldErrors({});
  }, [defaultMode]);

  const isDark = theme === 'dark';

  const validateNicknameField = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return '닉네임을 입력해 주세요.';
    if (trimmed.length < 2) return '닉네임은 2자 이상 입력해 주세요.';
    if (trimmed.length > 10) return '닉네임은 10자 이하로 입력해 주세요.';
    return undefined;
  };

  const validateEmailField = (val: string): string | undefined => {
    const trimmed = val.trim();
    if (!trimmed) return '이메일 주소를 입력해 주세요.';
    if (!EMAIL_PATTERN.test(trimmed)) return '올바른 이메일 주소 형식으로 입력해 주세요.';
    return undefined;
  };

  const validatePasswordField = (val: string, requireLength: boolean): string | undefined => {
    if (!val) return '비밀번호를 입력해 주세요.';
    if (requireLength && val.length < 6) return '비밀번호는 6자 이상 입력해 주세요.';
    return undefined;
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage('');
    setInfoMessage('');
    setFieldErrors({});
  };

  const handleGoogleLogin = async () => {
    setErrorMessage('');
    setInfoMessage('');
    try {
      setIsLoading(true);
      const profile = await signInWithGoogle();
      if (profile) onSuccess(profile);
    } catch (err: unknown) {
      setErrorMessage(translateAuthError(err, 'Google 로그인에 실패했습니다. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');

    const nextErrors: FieldErrors = {};
    if (mode === 'SIGNUP' && showNicknameOnSignup) {
      const nickErr = validateNicknameField(nickname);
      if (nickErr) nextErrors.nickname = nickErr;
    }
    const emailErr = validateEmailField(email);
    if (emailErr) nextErrors.email = emailErr;

    const passErr = validatePasswordField(password, mode === 'SIGNUP');
    if (passErr) nextErrors.password = passErr;

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      setErrorMessage('입력 항목을 다시 확인해 주세요.');
      return;
    }
    setFieldErrors({});

    setIsLoading(true);
    try {
      const result =
        mode === 'LOGIN'
          ? await signInWithEmail(email, password)
          : await signUpWithEmail(email, password, showNicknameOnSignup ? nickname : undefined);

      if (result.status === 'SUCCESS') {
        onSuccess(result.profile);
      } else if (result.status === 'CONFIRM_EMAIL') {
        setInfoMessage(result.message);
        setMode('LOGIN');
      } else {
        setMode('NICKNAME');
      }
    } catch (err: unknown) {
      setErrorMessage(
        translateAuthError(
          err,
          mode === 'LOGIN'
            ? '이메일 또는 비밀번호가 올바르지 않습니다.'
            : '회원가입을 완료하지 못했습니다. 입력 정보를 확인한 뒤 다시 시도해 주세요.'
        )
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const nickErr = validateNicknameField(nickname);
    if (nickErr) {
      setFieldErrors({ nickname: nickErr });
      return;
    }
    setFieldErrors({});
    setIsLoading(true);
    try {
      const profile = await saveUserNickname(nickname);
      onSuccess(profile);
    } catch (err: unknown) {
      setErrorMessage(translateAuthError(err, '닉네임을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setInfoMessage('');
    const emailErr = validateEmailField(email);
    if (emailErr) {
      setFieldErrors({ email: emailErr });
      return;
    }
    setFieldErrors({});
    setIsLoading(true);
    try {
      await resetPasswordByEmail(email);
      setInfoMessage(
        '비밀번호 재설정 안내 메일을 발송했습니다. 메일함(스팸함 포함)에서 링크를 확인해 주세요.'
      );
    } catch (err: unknown) {
      setErrorMessage(
        translateAuthError(err, '비밀번호 재설정 메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const labelClass = isDark
    ? 'block text-[11px] font-semibold text-neutral-300 mb-1'
    : 'block text-[11px] font-bold text-neutral-700 mb-1';

  const inputClass = isDark
    ? 'w-full pl-9 pr-3 py-2.5 text-xs sm:text-sm rounded-xl bg-white/5 border border-white/15 text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-amber-400/70 focus:border-amber-400/60 transition-all'
    : 'w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-amber-500';

  const passwordInputClass = isDark
    ? 'w-full pl-9 pr-10 py-2.5 text-xs sm:text-sm rounded-xl bg-white/5 border border-white/15 text-white placeholder:text-neutral-400 focus:outline-none focus:ring-2 focus:ring-amber-400/70 focus:border-amber-400/60 transition-all'
    : 'w-full pl-9 pr-10 py-2 text-xs rounded-xl border border-neutral-200 text-neutral-900 focus:outline-none focus:ring-1 focus:ring-amber-500';

  const fieldErrorClass = isDark
    ? 'mt-1 text-[11px] font-medium text-rose-300'
    : 'mt-1 text-[11px] font-medium text-rose-600';

  const submitLabel =
    mode === 'NICKNAME'
      ? '북튜닝 시작하기'
      : mode === 'RESET_PASSWORD'
      ? '재설정 메일 보내기'
      : mode === 'SIGNUP'
      ? '계정 만들고 시작하기'
      : '로그인하여 내 서재 열기';

  const defaultButton = (label: string, disabled: boolean) => (
    <button
      type="submit"
      disabled={disabled}
      className="touch-target w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-all shadow-sm flex items-center justify-center gap-1.5 mt-1 disabled:opacity-50"
    >
      {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : label}
    </button>
  );

  return (
    <div className="space-y-4">
      {(mode === 'LOGIN' || mode === 'SIGNUP') && (
        <div
          className={
            isDark
              ? 'grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/5 border border-white/10'
              : 'grid grid-cols-2 gap-1 p-1 rounded-xl bg-neutral-100'
          }
        >
          <button
            type="button"
            onClick={() => switchMode('SIGNUP')}
            className={`py-2 rounded-lg text-xs font-bold transition-all ${
              mode === 'SIGNUP'
                ? isDark
                  ? 'bg-white text-neutral-950 shadow-sm'
                  : 'bg-white text-neutral-900 shadow-xs'
                : isDark
                ? 'text-neutral-300 hover:text-white'
                : 'text-neutral-500 hover:text-neutral-800'
            }`}
          >
            새 계정 만들기
          </button>
          <button
            type="button"
            onClick={() => switchMode('LOGIN')}
            className={`py-2 rounded-lg text-xs font-bold transition-all ${
              mode === 'LOGIN'
                ? isDark
                  ? 'bg-white text-neutral-950 shadow-sm'
                  : 'bg-white text-neutral-900 shadow-xs'
                : isDark
                ? 'text-neutral-300 hover:text-white'
                : 'text-neutral-500 hover:text-neutral-800'
            }`}
          >
            로그인
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className={
            isDark
              ? 'p-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs'
              : 'p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs'
          }
        >
          {errorMessage}
        </div>
      )}

      {infoMessage && (
        <div
          role="status"
          className={
            isDark
              ? 'p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs'
              : 'p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs'
          }
        >
          {infoMessage}
        </div>
      )}

      {mode === 'NICKNAME' ? (
        <form onSubmit={handleSaveNickname} noValidate className="flex flex-col gap-3">
          <p className={isDark ? 'text-xs text-neutral-300' : 'text-xs text-neutral-600'}>
            공개 피드와 댓글에 표시할 닉네임(2~10자)을 입력해 주세요.
          </p>
          <div>
            <label htmlFor={`${formUid}-nick-only`} className={labelClass}>
              닉네임 (2~10자)
            </label>
            <div className="relative">
              <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                id={`${formUid}-nick-only`}
                type="text"
                placeholder="닉네임 (2~10자)"
                value={nickname}
                onChange={(e) => {
                  const next = e.target.value;
                  setNickname(next);
                  if (fieldErrors.nickname) {
                    setFieldErrors((prev) => ({ ...prev, nickname: validateNicknameField(next) }));
                  }
                }}
                className={inputClass}
              />
            </div>
            {fieldErrors.nickname && (
              <p role="alert" className={fieldErrorClass}>
                {fieldErrors.nickname}
              </p>
            )}
          </div>
          {renderSubmitButton
            ? renderSubmitButton({
                label: submitLabel,
                isLoading,
                disabled: isLoading,
              })
            : defaultButton(submitLabel, isLoading)}
        </form>
      ) : mode === 'RESET_PASSWORD' ? (
        <form onSubmit={handleResetPassword} noValidate className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h4 className={isDark ? 'text-xs font-bold text-white' : 'text-xs font-bold text-neutral-900'}>
              비밀번호 재설정
            </h4>
            <button
              type="button"
              onClick={() => switchMode('LOGIN')}
              className={
                isDark
                  ? 'text-[11px] font-semibold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1'
                  : 'text-[11px] font-semibold text-amber-700 hover:text-amber-900 inline-flex items-center gap-1'
              }
            >
              <ArrowLeft className="w-3 h-3" />
              로그인으로 돌아가기
            </button>
          </div>
          <p className={isDark ? 'text-[11px] text-neutral-300 leading-relaxed' : 'text-[11px] text-neutral-600 leading-relaxed'}>
            가입한 이메일 주소를 입력하면 비밀번호 재설정 링크를 보내드립니다.
          </p>
          <div>
            <label htmlFor={`${formUid}-reset-email`} className={labelClass}>
              이메일 주소
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
              <input
                id={`${formUid}-reset-email`}
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => {
                  const next = e.target.value;
                  setEmail(next);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: validateEmailField(next) }));
                  }
                }}
                className={inputClass}
              />
            </div>
            {fieldErrors.email && (
              <p role="alert" className={fieldErrorClass}>
                {fieldErrors.email}
              </p>
            )}
          </div>
          {renderSubmitButton
            ? renderSubmitButton({
                label: submitLabel,
                isLoading,
                disabled: isLoading,
              })
            : defaultButton(submitLabel, isLoading)}
        </form>
      ) : (
        <div className="flex flex-col gap-3.5">
          <form onSubmit={handleEmailAuth} noValidate className="flex flex-col gap-2.5">
            {mode === 'SIGNUP' && showNicknameOnSignup && (
              <div>
                <label htmlFor={`${formUid}-nickname`} className={labelClass}>
                  닉네임 (2~10자)
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                  <input
                    id={`${formUid}-nickname`}
                    type="text"
                    placeholder="닉네임 (2~10자)"
                    value={nickname}
                    onChange={(e) => {
                      const next = e.target.value;
                      setNickname(next);
                      if (fieldErrors.nickname) {
                        setFieldErrors((prev) => ({ ...prev, nickname: validateNicknameField(next) }));
                      }
                    }}
                    className={inputClass}
                  />
                </div>
                {fieldErrors.nickname && (
                  <p role="alert" className={fieldErrorClass}>
                    {fieldErrors.nickname}
                  </p>
                )}
              </div>
            )}

            <div>
              <label htmlFor={`${formUid}-email`} className={labelClass}>
                이메일
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  id={`${formUid}-email`}
                  type="email"
                  placeholder="이메일 주소"
                  value={email}
                  onChange={(e) => {
                    const next = e.target.value;
                    setEmail(next);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: validateEmailField(next) }));
                    }
                  }}
                  className={inputClass}
                />
              </div>
              {fieldErrors.email && (
                <p role="alert" className={fieldErrorClass}>
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor={`${formUid}-password`} className={labelClass.replace(' mb-1', '')}>
                  {mode === 'SIGNUP' ? '비밀번호 (6자 이상)' : '비밀번호'}
                </label>
                {mode === 'LOGIN' && (
                  <button
                    type="button"
                    onClick={() => switchMode('RESET_PASSWORD')}
                    className={
                      isDark
                        ? 'text-[11px] font-medium text-amber-300 hover:text-amber-200 underline underline-offset-2'
                        : 'text-[11px] font-medium text-amber-700 hover:text-amber-900 underline underline-offset-2'
                    }
                  >
                    비밀번호 찾기
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                <input
                  id={`${formUid}-password`}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={mode === 'SIGNUP' ? '비밀번호 (6자 이상)' : '비밀번호'}
                  value={password}
                  onChange={(e) => {
                    const next = e.target.value;
                    setPassword(next);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        password: validatePasswordField(next, mode === 'SIGNUP'),
                      }));
                    }
                  }}
                  className={passwordInputClass}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className={
                    isDark
                      ? 'absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-300 hover:text-white'
                      : 'absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700'
                  }
                  aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 보기'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              {fieldErrors.password && (
                <p role="alert" className={fieldErrorClass}>
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {renderSubmitButton
              ? renderSubmitButton({
                  label: submitLabel,
                  isLoading,
                  disabled: isLoading,
                })
              : defaultButton(submitLabel, isLoading)}
          </form>

          <div className="flex items-center gap-2 text-xs">
            <span className={isDark ? 'flex-1 h-px bg-white/10' : 'flex-1 h-px bg-neutral-200'} />
            <span className="text-neutral-400">또는</span>
            <span className={isDark ? 'flex-1 h-px bg-white/10' : 'flex-1 h-px bg-neutral-200'} />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={isLoading}
            className={
              isDark
                ? 'touch-target w-full py-2.5 px-4 rounded-xl border border-white/15 bg-white/10 hover:bg-white/15 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2.5 transition-all'
                : 'touch-target w-full py-2.5 px-4 rounded-xl border border-neutral-300 hover:border-neutral-400 bg-white hover:bg-neutral-50 text-neutral-800 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2.5 shadow-xs transition-all'
            }
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
            <span>Google 계정으로 계속하기</span>
          </button>
        </div>
      )}
    </div>
  );
}
