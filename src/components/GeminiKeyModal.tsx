'use client';

import React, { useState, useEffect } from 'react';
import { X, KeyRound, ShieldCheck, ExternalLink, Trash2, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { clearUserGeminiKey, getUserGeminiKey, saveUserGeminiKey } from '@/lib/userGeminiKey';

interface GeminiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * 사용자 개인 Google Gemini 무료 API 키 발급·로컬 브라우저 저장 안내 모달
 */
export default function GeminiKeyModal({ isOpen, onClose }: GeminiKeyModalProps) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savedKey, setSavedKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const current = getUserGeminiKey();
    setSavedKey(current);
    setApiKeyInput(current);
    setNotice('');
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = apiKeyInput.trim();
    if (!cleaned) {
      setNotice('API 키를 입력해 주세요.');
      return;
    }
    if (cleaned.length < 15) {
      setNotice('올바른 Google Gemini API 키 형식인지 확인해 주세요.');
      return;
    }
    saveUserGeminiKey(cleaned);
    setSavedKey(cleaned);
    setNotice('내 브라우저에 안전하게 저장되었습니다. 이제 AI 독서노트와 사진 OCR을 사용할 수 있습니다.');
  };

  const handleDelete = () => {
    clearUserGeminiKey();
    setSavedKey('');
    setApiKeyInput('');
    setNotice('저장된 API 키를 브라우저에서 삭제했습니다.');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-xs">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-[#E8E3D5] rounded-3xl shadow-2xl p-5 sm:p-6 space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-[#2d6a4f] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-neutral-900">
                개인 AI(Gemini) API 키 연결
              </h3>
              <p className="text-xs text-neutral-500">
                독서감상문·성향 분석·책 사진 글자 추출(OCR)에 사용됩니다.
              </p>
            </div>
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

        {/* 개인정보·로컬 저장 원칙 명시 */}
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5 leading-relaxed">
          <div className="flex items-center gap-1.5 font-extrabold">
            <ShieldCheck className="w-4 h-4 text-emerald-700 flex-shrink-0" />
            <span>내 브라우저에만 저장되며, 운영자는 절대 알 수 없습니다</span>
          </div>
          <p className="text-[11px] text-emerald-800 pl-5">
            입력하신 Gemini API 키는 현재 기기의 <strong>로컬 브라우저(localStorage)</strong>에만 저장됩니다.
            서버 데이터베이스에는 저장되지 않으며, 운영자나 다른 사용자는 키를 조회·열람할 수 없습니다.
          </p>
        </div>

        {/* 발급 방법 안내 */}
        <div className="p-3.5 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] space-y-2 text-xs text-neutral-700">
          <p className="font-extrabold text-neutral-900">📌 무료 Gemini API 키 발급 방법</p>
          <ol className="list-decimal pl-4 space-y-1 text-[11px] leading-relaxed">
            <li>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[#2d6a4f] font-bold underline inline-flex items-center gap-0.5"
              >
                Google AI Studio (aistudio.google.com/apikey)
                <ExternalLink className="w-3 h-3" />
              </a>{' '}
              에 접속해 구글 계정으로 로그인합니다.
            </li>
            <li>
              <strong>[API 키 만들기 (Create API key)]</strong> 버튼을 눌러 무료 키를 발급받습니다.
            </li>
            <li>
              발급된 키(<code>AIza...</code>로 시작)를 복사해 아래 입력칸에 붙여넣고 저장하세요.
            </li>
          </ol>
        </div>

        {/* 현재 상태 및 입력 폼 */}
        <form onSubmit={handleSave} className="space-y-3">
          <div className="flex items-center justify-between text-xs">
            <label htmlFor="gemini-api-key-input" className="font-bold text-neutral-700">
              Gemini API 키 입력
            </label>
            <span
              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                savedKey
                  ? 'bg-emerald-100 text-[#1b4332]'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {savedKey ? '● 연결됨 (내 브라우저)' : '○ 미연결'}
            </span>
          </div>

          <div className="relative">
            <input
              id="gemini-api-key-input"
              type={showKey ? 'text' : 'password'}
              value={apiKeyInput}
              onChange={(e) => setApiKeyInput(e.target.value)}
              placeholder="AIza... 로 시작하는 개인 Gemini API 키"
              autoComplete="off"
              className="w-full pl-3.5 pr-10 py-2.5 text-xs sm:text-sm rounded-xl bg-neutral-50 border border-neutral-200 focus:outline-none focus:ring-2 focus:ring-[#2d6a4f] text-neutral-900"
            />
            <button
              type="button"
              onClick={() => setShowKey((v) => !v)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-neutral-400 hover:text-neutral-700"
              aria-label={showKey ? '키 숨기기' : '키 보기'}
            >
              {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>

          {notice && (
            <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-amber-700 flex-shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            {savedKey ? (
              <button
                type="button"
                onClick={handleDelete}
                className="touch-target px-3.5 py-2 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-xl inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>브라우저에서 삭제</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="touch-target px-4 py-2 text-xs font-semibold text-neutral-600 bg-neutral-100 hover:bg-neutral-200 rounded-xl"
              >
                닫기
              </button>
              <button
                type="submit"
                className="touch-target px-4 py-2 text-xs sm:text-sm font-bold text-white bg-[#2d6a4f] hover:bg-[#1b4332] rounded-xl shadow-sm"
              >
                브라우저에 저장
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
