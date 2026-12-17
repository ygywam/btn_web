'use client';

import React from 'react';
import Image from 'next/image';
import {
  Home,
  BookMarked,
  Compass,
  Award,
  Plus,
  HelpCircle,
  LogIn,
  LogOut,
  User,
  BarChart2,
  Pencil,
  KeyRound,
} from 'lucide-react';
import type { Profile } from '@/types/database';

export type MainTabId = 'home' | 'library' | 'feed' | 'dex' | 'analytics';

interface NavbarProps {
  activeTab: MainTabId;
  onTabChange: (tab: MainTabId) => void;
  libraryCount: number;
  dexCount: number;
  isInitialLoading?: boolean;
  hasGeminiKey: boolean;
  onOpenGeminiKey: () => void;
  onOpenSearch: () => void;
  onOpenNewPost: () => void;
  onOpenTour: () => void;
  onOpenAuth: () => void;
  onOpenNickname: () => void;
  profile: Profile | null;
  onSignOut: () => void;
}

export default function Navbar({
  activeTab,
  onTabChange,
  libraryCount,
  dexCount,
  isInitialLoading = false,
  hasGeminiKey,
  onOpenGeminiKey,
  onOpenSearch,
  onOpenNewPost,
  onOpenTour,
  onOpenAuth,
  onOpenNickname,
  profile,
  onSignOut,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 w-full bg-[#FAF8F0]/90 backdrop-blur-md border-b border-[#E8E3D5] transition-all">
      <div className="max-w-6xl mx-auto px-3 sm:px-6 py-2 md:py-0 md:h-16 flex flex-wrap items-center justify-between gap-2 md:gap-3">
        {/* 좌측: 로고 및 서비스 명 */}
        <button
          type="button"
          onClick={() => onTabChange('home')}
          className="order-1 flex items-center gap-2 cursor-pointer group select-none text-left"
          aria-label="북튜닝 홈으로 이동"
        >
          <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden shadow-sm group-hover:scale-105 transition-transform flex-shrink-0">
            <Image
              src="/icon.svg"
              alt="북튜닝 로고"
              width={36}
              height={36}
              className="w-full h-full object-cover"
            />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-sm sm:text-lg tracking-tight text-neutral-900 group-hover:text-amber-700 transition-colors whitespace-nowrap">
              북튜닝
            </span>
            <span className="hidden lg:inline-block text-[10px] text-neutral-500 font-medium -mt-1 tracking-wider">
              BOOK TUNING
            </span>
          </div>
        </button>

        {/* 중앙 메인 탭 (홈 · 서재 · 피드 · 도감 · 통계) */}
        <nav
          aria-label="주요 메뉴"
          className="order-4 md:order-2 w-full md:w-auto flex items-center gap-1 bg-[#EFE9D9]/80 p-1 rounded-xl overflow-x-auto no-scrollbar"
        >
          <button
            type="button"
            data-tour="home-tab"
            onClick={() => onTabChange('home')}
            className={`touch-target flex-1 md:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center justify-center whitespace-nowrap ${
              activeTab === 'home'
                ? 'bg-[#2d6a4f] text-white shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Home className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 flex-shrink-0" />
            <span>홈</span>
          </button>
          <button
            type="button"
            data-tour="reading-status"
            onClick={() => onTabChange('library')}
            className={`touch-target flex-1 md:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center justify-center whitespace-nowrap ${
              activeTab === 'library'
                ? 'bg-[#2d6a4f] text-white shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 flex-shrink-0" />
            <span>서재</span>
            <span className={`ml-1 text-[11px] font-bold ${activeTab === 'library' ? 'text-emerald-100' : 'text-[#2d6a4f]'}`}>
              {isInitialLoading ? '·' : libraryCount}
            </span>
          </button>
          <button
            type="button"
            data-tour="explore-feed"
            onClick={() => onTabChange('feed')}
            className={`touch-target flex-1 md:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center justify-center whitespace-nowrap ${
              activeTab === 'feed'
                ? 'bg-[#2d6a4f] text-white shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 flex-shrink-0" />
            <span>피드</span>
          </button>
          <button
            type="button"
            data-tour="dex-tab"
            onClick={() => onTabChange('dex')}
            className={`touch-target flex-1 md:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center justify-center whitespace-nowrap ${
              activeTab === 'dex'
                ? 'bg-[#2d6a4f] text-white shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <Award className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 flex-shrink-0" />
            <span>도감</span>
            <span className={`ml-1 text-[11px] font-bold ${activeTab === 'dex' ? 'text-emerald-100' : 'text-[#2d6a4f]'}`}>
              {isInitialLoading ? '·' : dexCount}
            </span>
          </button>
          <button
            type="button"
            data-tour="analytics-tab"
            onClick={() => onTabChange('analytics')}
            className={`touch-target flex-1 md:flex-none px-2.5 sm:px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all flex items-center justify-center whitespace-nowrap ${
              activeTab === 'analytics'
                ? 'bg-[#2d6a4f] text-white shadow-sm'
                : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            <BarChart2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1 flex-shrink-0" />
            <span>통계</span>
          </button>
        </nav>

        {/* 우측: 사용자 프로필/로그아웃 (모바일에서도 상단 우측에 항상 노출되어 닉네임 유지) */}
        <div className="order-2 md:order-4 flex items-center gap-1 flex-shrink-0">
          {profile ? (
            <>
              <button
                type="button"
                data-tour="nickname-btn"
                onClick={onOpenNickname}
                className="group touch-target flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white/90 hover:bg-amber-50 border border-[#E8E3D5] hover:border-amber-300 text-xs font-semibold text-neutral-800 transition-colors"
                title="클릭하여 닉네임 변경 · 백업 · 계정 설정"
                aria-label={`닉네임 변경 및 계정 설정 (현재 ${profile.nickname})`}
              >
                <User className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                <span className="max-w-[92px] sm:max-w-[110px] truncate">{profile.nickname}</span>
                <Pencil className="w-3 h-3 text-neutral-400 group-hover:text-amber-700 flex-shrink-0" />
              </button>
              <button
                type="button"
                data-tour="logout-btn"
                onClick={onSignOut}
                className="touch-target px-2 py-1.5 text-xs font-semibold text-neutral-500 hover:text-rose-600 rounded-xl transition-colors flex items-center gap-1"
                title="로그아웃"
                aria-label="로그아웃"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden xl:inline">로그아웃</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="touch-target px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-neutral-700 hover:text-neutral-950 border border-neutral-300 rounded-xl hover:bg-white transition-all flex items-center gap-1"
              aria-label="로그인"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>로그인</span>
            </button>
          )}
        </div>

        {/* 액션 버튼들 (도서 검색, 기록하기, AI 키, 사용법 가이드) */}
        <div className="order-3 md:order-3 w-full md:w-auto flex items-center justify-between md:justify-end gap-1.5">
          <button
            type="button"
            data-tour="search-btn"
            onClick={onOpenSearch}
            className="touch-target flex-1 md:flex-none px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold text-neutral-800 bg-[#EFE9D9] hover:bg-[#E4DDCB] active:scale-95 rounded-xl transition-all flex items-center justify-center gap-1 whitespace-nowrap"
            title="도서 검색 & 서재 추가"
            aria-label="도서 검색 및 서재 추가"
          >
            <Plus className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>도서 검색</span>
          </button>

          <button
            type="button"
            data-tour="write-post"
            onClick={onOpenNewPost}
            aria-label="새 독서 기록 작성"
            className="touch-target flex-1 md:flex-none px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-bold text-slate-950 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 active:scale-95 rounded-xl shadow-sm shadow-amber-500/20 transition-all flex items-center justify-center gap-1 whitespace-nowrap"
          >
            <span>기록하기</span>
          </button>

          <button
            type="button"
            onClick={onOpenGeminiKey}
            className={`touch-target px-2.5 py-1.5 text-xs font-semibold rounded-xl border transition-all flex items-center gap-1 whitespace-nowrap ${
              hasGeminiKey
                ? 'bg-emerald-50 border-emerald-200 text-[#1b4332] hover:bg-emerald-100'
                : 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100'
            }`}
            title="내 브라우저 전용 Gemini 무료 API 키 설정"
            aria-label={hasGeminiKey ? 'Gemini AI 키 관리 (연결됨)' : 'Gemini AI 키 설정 (미연결)'}
          >
            <KeyRound className="w-3.5 h-3.5 flex-shrink-0" />
            <span>AI 키</span>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                hasGeminiKey ? 'bg-emerald-600' : 'bg-amber-600'
              }`}
            />
          </button>

          <button
            type="button"
            data-tour="tour-btn"
            onClick={onOpenTour}
            className="touch-target px-2 py-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900 rounded-xl hover:bg-neutral-200/50 transition-colors flex items-center gap-1 whitespace-nowrap"
            title="사용법 가이드 다시보기"
            aria-label="사용법 가이드 다시보기"
          >
            <HelpCircle className="w-4 h-4 flex-shrink-0" />
            <span className="hidden sm:inline">가이드</span>
          </button>
        </div>
      </div>
    </header>
  );
}
