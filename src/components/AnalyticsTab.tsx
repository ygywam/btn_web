'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  BookOpen,
  Sparkles,
  TrendingUp,
  Bookmark,
  Award,
  Search,
  Loader2,
  ArrowRight,
  UserCheck,
  KeyRound,
} from 'lucide-react';
import { buildAiRequestHeaders, getUserGeminiKey } from '@/lib/userGeminiKey';
import { getTotalPagesRead } from '@/lib/readingStats';
import type { Book, Post } from '@/types/database';
import type { StatsDetailType } from '@/components/StatsDetailModal';

interface AnalyticsTabProps {
  books: Book[];
  posts: Post[];
  isLoading?: boolean;
  onSearchBook: (bookTitle: string) => void;
  onSelectStat?: (type: StatsDetailType) => void;
  onOpenGeminiKey?: () => void;
}

interface AiReport {
  profileSummary: string;
  topAuthors?: Array<{ name: string; count: number }>;
  recommendations: Array<{
    title: string;
    authors: string;
    reason: string;
    theme: string;
  }>;
}

export default function AnalyticsTab({
  books,
  posts,
  isLoading = false,
  onSearchBook,
  onSelectStat,
  onOpenGeminiKey,
}: AnalyticsTabProps) {
  const [isLoadingAi, setIsLoadingAi] = useState(false);
  const [aiReport, setAiReport] = useState<AiReport | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [needsGeminiKey, setNeedsGeminiKey] = useState(false);

  // 기본 통계 계산 (공통 기준 사용)
  const completedBooks = books.filter((b) => b.status === 'COMPLETED');
  const readingBooks = books.filter((b) => b.status === 'READING');
  const quotesCount = posts.filter(
    (p) => p.post_type === 'QUOTE' || Boolean(p.quote && p.quote.trim())
  ).length;
  const totalPagesRead = getTotalPagesRead(books);

  // AI 분석 요청
  const handleGenerateAnalysis = async () => {
    setIsLoadingAi(true);
    setAiError(null);
    setNeedsGeminiKey(false);
    try {
      const res = await fetch('/api/ai/analytics', {
        method: 'POST',
        headers: buildAiRequestHeaders(),
        body: JSON.stringify({ books, posts }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.needsUserKey || res.status === 401 || !getUserGeminiKey()) {
          setNeedsGeminiKey(true);
        }
        throw new Error(
          data.needsUserKey
            ? 'AI 기능을 쓰려면 Gemini API 키 설정에서 개인 키를 입력해 주세요.'
            : data.error || 'AI 독서 성향 분석에 실패했습니다.'
        );
      }
      if (!data.profileSummary || !Array.isArray(data.recommendations)) {
        throw new Error('AI 분석 결과 형식이 올바르지 않습니다. 다시 시도해 주세요.');
      }
      setAiReport(data);
    } catch (err) {
      console.error('AI 분석 실패:', err);
      setAiError(
        err instanceof Error ? err.message : 'AI 독서 성향 분석 중 오류가 발생했습니다.'
      );
    } finally {
      setIsLoadingAi(false);
    }
  };

  // 작가별 집계
  const authorMap: Record<string, number> = {};
  books.forEach((b) => {
    const author = b.authors ? b.authors.split(',')[0].trim() : '미상';
    authorMap[author] = (authorMap[author] || 0) + 1;
  });
  const sortedAuthors = Object.entries(authorMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* 1. 상단 통계 요약 카드 4종 (클릭 시 세부 내역 모달 열기) */}
      <div data-tour="analytics-section" className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => onSelectStat?.('COMPLETED')}
          className="text-left p-4 sm:p-5 bg-white border border-[#E8E3D5] hover:border-emerald-400 hover:shadow-md rounded-3xl shadow-xs transition-all group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-800 mb-2">
            <Award className="w-5 h-5" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900">
            {isLoading ? '·' : `${completedBooks.length}권`}
          </div>
          <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
            <span>완독한 도서</span>
            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-emerald-600 transition-opacity" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectStat?.('READING')}
          className="text-left p-4 sm:p-5 bg-white border border-[#E8E3D5] hover:border-amber-400 hover:shadow-md rounded-3xl shadow-xs transition-all group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-800 mb-2">
            <BookOpen className="w-5 h-5" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900">
            {isLoading ? '·' : `${readingBooks.length}권`}
          </div>
          <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
            <span>읽고 있는 도서</span>
            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-amber-600 transition-opacity" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectStat?.('PAGES')}
          className="text-left p-4 sm:p-5 bg-white border border-[#E8E3D5] hover:border-blue-400 hover:shadow-md rounded-3xl shadow-xs transition-all group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center text-blue-800 mb-2">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900">
            {isLoading ? '·' : `${totalPagesRead.toLocaleString()}p`}
          </div>
          <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
            <span>누적 읽은 쪽수</span>
            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-blue-600 transition-opacity" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectStat?.('QUOTES')}
          className="text-left p-4 sm:p-5 bg-white border border-[#E8E3D5] hover:border-amber-400 hover:shadow-md rounded-3xl shadow-xs transition-all group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl bg-amber-100 flex items-center justify-center text-amber-800 mb-2">
            <Bookmark className="w-5 h-5" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-neutral-900">
            {isLoading ? '·' : `${quotesCount}개`}
          </div>
          <div className="flex items-center justify-between text-xs text-neutral-500 font-medium">
            <span>수집한 문장</span>
            <ArrowRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 text-amber-600 transition-opacity" />
          </div>
        </button>
      </div>

      {/* 2. AI 독서 비서: 성향 분석 및 다음에 읽을 책 추천 */}
      <div className="p-5 sm:p-7 bg-gradient-to-br from-[#FFFDF7] to-[#FAF5E6] border border-amber-200/80 rounded-3xl shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500 flex items-center justify-center text-slate-950 shadow-sm shadow-amber-500/20">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-neutral-900">
                AI 독서 비서 & 맞춤 도서 추천
              </h3>
              <p className="text-xs text-neutral-500">
                서재의 도서와 수집한 문장을 바탕으로 독서 성향과 추천 도서를 확인합니다.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateAnalysis}
            disabled={isLoadingAi}
            className="touch-target px-4 py-2.5 bg-neutral-900 hover:bg-neutral-800 active:scale-95 text-white text-xs sm:text-sm font-bold rounded-2xl shadow-sm flex items-center justify-center gap-2 transition-all flex-shrink-0"
          >
            {isLoadingAi ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                <span>독서 기록 분석 중...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>{aiReport ? '다시 분석하기' : '✨ AI 독서 분석 & 추천받기'}</span>
              </>
            )}
          </button>
        </div>

        {aiError && (
          <div
            role="alert"
            className={`p-3.5 rounded-2xl border text-xs sm:text-sm leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
              needsGeminiKey
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{aiError}</span>
            {needsGeminiKey && onOpenGeminiKey && (
              <button
                type="button"
                onClick={onOpenGeminiKey}
                className="touch-target px-3.5 py-1.5 rounded-xl bg-[#2d6a4f] hover:bg-[#1b4332] text-white font-bold text-xs inline-flex items-center gap-1.5 flex-shrink-0"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>Gemini API 키 설정</span>
              </button>
            )}
          </div>
        )}

        {/* AI 분석 결과 리포트 */}
        {aiReport && (
          <div className="space-y-5 pt-3 border-t border-amber-200/60 animate-in fade-in slide-in-from-top-2 duration-300">
            {/* 성향 분석 카드 */}
            <div className="p-4 sm:p-5 rounded-2xl bg-white/90 border border-amber-200 shadow-2xs">
              <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full inline-block mb-2">
                🧠 나의 독서 성향 리포트
              </span>
              <p className="text-xs sm:text-sm text-neutral-800 leading-relaxed font-medium">
                {aiReport.profileSummary}
              </p>
            </div>

            {/* 추천 도서 3권 카드 그리드 */}
            <div>
              <h4 className="font-bold text-xs sm:text-sm text-neutral-800 mb-3 flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-amber-600" />
                다음에 읽으면 좋을 맞춤 추천 도서
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {aiReport.recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white border border-[#E8E3D5] shadow-xs flex flex-col justify-between hover:border-amber-400 transition-all"
                  >
                    <div>
                      <span className="text-[10px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full inline-block mb-1.5">
                        {rec.theme}
                      </span>
                      <h5 className="font-bold text-sm text-neutral-900 leading-snug mb-0.5">
                        {rec.title}
                      </h5>
                      <p className="text-xs text-neutral-500 mb-2">
                        {rec.authors}
                      </p>
                      <p className="text-[11px] text-neutral-600 leading-relaxed bg-[#FAF8F0] p-2.5 rounded-xl border border-neutral-100 mb-3">
                        {rec.reason}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSearchBook(rec.title)}
                      className="touch-target w-full py-2 px-3 bg-amber-500 hover:bg-amber-400 active:scale-95 text-slate-950 font-bold text-xs rounded-xl shadow-2xs flex items-center justify-center gap-1.5 transition-all"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>책장에 바로 담기</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 3. 완독 도서 컬렉션 갤러리 */}
      <div className="p-5 sm:p-6 bg-white border border-[#E8E3D5] rounded-3xl shadow-xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-emerald-600" />
            <h3 className="font-bold text-base sm:text-lg text-neutral-900">
              완독 도서 컬렉션 ({completedBooks.length}권)
            </h3>
          </div>
          <span className="text-xs text-neutral-400">
            진도율 100% 또는 완독 지정 시 등록
          </span>
        </div>

        {completedBooks.length > 0 ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 sm:gap-4">
            {completedBooks.map((b) => (
              <div key={b.id} className="group relative flex flex-col items-center text-center">
                <div className="relative w-full aspect-[2/3] rounded-xl overflow-hidden shadow-sm border border-neutral-200 bg-neutral-100 mb-2">
                  {b.thumbnail_url ? (
                    <Image
                      src={b.thumbnail_url}
                      alt={b.title}
                      fill
                      sizes="150px"
                      className="object-cover group-hover:scale-105 transition-transform"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-amber-50 text-amber-800 p-2 text-[10px] font-bold">
                      {b.title}
                    </div>
                  )}
                  <span className="absolute top-1.5 right-1.5 bg-emerald-500 text-white text-[9px] font-extrabold px-1.5 py-0.5 rounded-full shadow-xs">
                    완독
                  </span>
                </div>
                <h5 className="font-bold text-xs text-neutral-900 line-clamp-1 w-full">{b.title}</h5>
                <p className="text-[11px] text-neutral-500 truncate w-full">{b.authors}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="py-10 text-center text-neutral-400">
            <Award className="w-10 h-10 mx-auto mb-2 text-neutral-300" />
            <p className="text-xs font-semibold text-neutral-700 mb-1">아직 완독한 책이 없습니다.</p>
            <p className="text-[11px] text-neutral-400">
              진도율 100%에 도달하면 완독 도서로 표시됩니다.
            </p>
          </div>
        )}
      </div>

      {/* 4. 작가별 통계 순위 */}
      {sortedAuthors.length > 0 && (
        <div className="p-5 sm:p-6 bg-white border border-[#E8E3D5] rounded-3xl shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-amber-600" />
            <h3 className="font-bold text-base text-neutral-900">
              내가 가장 많이 만난 작가
            </h3>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {sortedAuthors.map(([author, count], idx) => (
              <div key={idx} className="p-3 rounded-2xl bg-[#FAF8F0] border border-[#E8E3D5] flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold text-amber-800">TOP {idx + 1}</span>
                  <div className="text-xs font-bold text-neutral-900 truncate max-w-[100px]">{author}</div>
                </div>
                <span className="text-xs font-extrabold text-neutral-600">{count}권</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
