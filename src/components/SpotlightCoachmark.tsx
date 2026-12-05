'use client';

import React, { useState, useEffect, useCallback, useLayoutEffect, useRef, useId } from 'react';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';

export interface TourStep {
  targetSelector: string;
  title: string;
  description: string;
  postitTip?: string;
  tab?: 'home' | 'library' | 'feed' | 'dex' | 'analytics';
}

export const DEFAULT_NAVBAR_STEPS: TourStep[] = [
  {
    targetSelector: '[data-tour="home-tab"]',
    title: '1. 홈 대시보드',
    description: '도서 검색, 지금 읽는 책 진행률, 월별 독서기록 캘린더를 한눈에 확인하는 시작 화면입니다.',
    postitTip: '날짜를 누르면 그날 작성한 독서 기록도 바로 볼 수 있습니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="reading-status"]',
    title: '2. 내 서재 탭',
    description: '가로 책장 프리뷰(Dock)와 상태별 필터로 등록한 모든 책을 관리하고 읽은 쪽수를 기록합니다.',
    postitTip: '로그인한 계정과 연결되어 다른 PC·모바일에서도 그대로 이어집니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="explore-feed"]',
    title: '3. 공개 피드 탭',
    description: '다른 독서가가 전체 공개로 남긴 문장과 독서 감상을 둘러보는 커뮤니티 공간입니다.',
    postitTip: '하트(공감)와 댓글로 의견을 나눌 수 있습니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="dex-tab"]',
    title: '4. 완독 도감 탭',
    description: '진도율 100%로 완독한 책들의 표지가 컬렉션으로 모이는 나만의 책 도감입니다.',
    postitTip: '표지를 누르면 책별 AI 종합 독서감상문 창이 열립니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="analytics-tab"]',
    title: '5. 독서 통계 탭',
    description: '누적 읽은 쪽수, 많이 만난 작가와 EXAONE AI 독서 성향 분석·맞춤 도서 추천을 확인합니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="home-search-bar"]',
    title: '6. 카카오+국립중앙도서관 검색 & 직접 등록',
    description: '책 제목·저자로 검색하면 표지와 총 쪽수를 자동으로 불러오며, 없는 책은 [직접 등록]으로 바로 추가할 수 있습니다.',
    postitTip: '서재에 책을 먼저 등록해야 책별 감상문을 묶을 수 있습니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="home-reading-now"]',
    title: '7. 지금 읽는 책',
    description: '현재 읽고 있는 책의 진도율을 24칸 세그먼트 바로 보여줍니다. 카드를 누르면 바로 기록을 남길 수 있습니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="home-calendar"]',
    title: '8. 월별 독서기록 캘린더',
    description: '독서 기록을 남긴 날짜가 달력에 표시되며, 오른쪽 원형 게이지로 전체 완독 현황을 확인합니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="write-post"]',
    title: '9. 기록하기 & 닉네임',
    description: '상단 [기록하기]로 언제든 문장 수집(사진 OCR 포함)·진도 메모를 남기고, 닉네임 버튼으로 활동명을 변경할 수 있습니다.',
    postitTip: '모든 기록의 기본값은 나만 보는 비공개입니다.',
    tab: 'home',
  },
  {
    targetSelector: '[data-tour="library-shelf"]',
    title: '10. 서재 책장 & 진도 조절',
    description: '서재 탭에서는 책 카드별로 -5 / +5 / +10 진도 조절, 종합 AI 감상문 생성, 상태 변경을 할 수 있습니다.',
    postitTip: '쪽수가 전체 쪽수에 도달하면 자동으로 완독 상태가 됩니다.',
    tab: 'library',
  },
  {
    targetSelector: '[data-tour="feed-section"]',
    title: '11. 공개 피드 타임라인',
    description: '전체 공개로 설정된 문장과 단상들이 날짜순으로 모이는 공간입니다. 좋아요와 댓글을 남겨보세요.',
    tab: 'feed',
  },
  {
    targetSelector: '[data-tour="dex-section"]',
    title: '12. 완독 도감 컬렉션',
    description: '끝까지 읽어낸 책들의 표지와 누적 완독 쪽수를 모아보며 성취감을 느낄 수 있습니다.',
    tab: 'dex',
  },
  {
    targetSelector: '[data-tour="analytics-section"]',
    title: '13. 독서 통계 & AI 추천',
    description: '상단 통계 카드를 눌러 세부 내역을 확인하고, AI 독서 비서로 나의 독서 성향과 추천 도서 3권을 받아보세요.',
    tab: 'analytics',
  },
];

interface SpotlightCoachmarkProps {
  forceOpen?: boolean;
  onClose?: () => void;
  steps?: TourStep[];
  onStepChange?: (step: TourStep, index: number) => void;
  /** localStorage 자동 실행 플래그 키 (undefined면 자동 실행 없이 forceOpen으로만 제어) */
  storageKey?: string;
  badgeLabel?: string;
  zIndexClass?: string;
}

export default function SpotlightCoachmark({
  forceOpen = false,
  onClose,
  steps = DEFAULT_NAVBAR_STEPS,
  onStepChange,
  storageKey = 'booktuning_coachmark_done',
  badgeLabel = '사용법 안내',
  zIndexClass = 'z-50',
}: SpotlightCoachmarkProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [viewport, setViewport] = useState({ width: 1280, height: 800 });
  const [cardHeight, setCardHeight] = useState(240);
  const cardRef = useRef<HTMLDivElement>(null);
  const onStepChangeRef = useRef(onStepChange);
  onStepChangeRef.current = onStepChange;
  const maskId = useId();

  // 실행 조건 체크
  useEffect(() => {
    if (forceOpen) {
      setCurrentStep(0);
      setIsOpen(true);
      return;
    }
    if (!storageKey) return;

    const seen = localStorage.getItem(storageKey);
    const timer = setTimeout(() => {
      if (!seen) {
        setCurrentStep(0);
        setIsOpen(true);
      }
    }, 900);

    return () => clearTimeout(timer);
  }, [forceOpen, storageKey]);

  // 단계 변경 시 상위 탭 전환 등 콜백 실행
  useEffect(() => {
    if (!isOpen) return;
    const step = steps[currentStep];
    if (step && onStepChangeRef.current) {
      onStepChangeRef.current(step, currentStep);
    }
  }, [isOpen, currentStep, steps]);

  // 대상 요소 위치 계산 및 필요 시 뷰포트 안으로 스크롤
  const updateTargetPosition = useCallback(() => {
    if (!isOpen) return;
    setViewport({ width: window.innerWidth, height: window.innerHeight });

    const step = steps[currentStep];
    if (!step) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(step.targetSelector);
    if (el) {
      const rect = el.getBoundingClientRect();
      // 스티키 헤더 등 이미 화면 안에 있는 요소는 불필요하게 스크롤하지 않음
      if (rect.top < 0 || rect.bottom > window.innerHeight) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        requestAnimationFrame(() => {
          setTargetRect(el.getBoundingClientRect());
        });
      } else {
        setTargetRect(rect);
      }
    } else {
      setTargetRect(null);
    }
  }, [isOpen, currentStep, steps]);

  useEffect(() => {
    updateTargetPosition();
    const rafId = requestAnimationFrame(() => updateTargetPosition());
    const delayedId = setTimeout(() => updateTargetPosition(), 80);
    window.addEventListener('resize', updateTargetPosition);
    window.addEventListener('scroll', updateTargetPosition, true);
    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(delayedId);
      window.removeEventListener('resize', updateTargetPosition);
      window.removeEventListener('scroll', updateTargetPosition, true);
    };
  }, [updateTargetPosition]);

  // 포스트잇 높이 측정 (하단 잘림/버튼 가림 방지)
  useLayoutEffect(() => {
    if (isOpen && cardRef.current) {
      setCardHeight(cardRef.current.offsetHeight);
    }
  }, [isOpen, currentStep, viewport.width]);

  const handleComplete = useCallback(() => {
    if (storageKey) {
      localStorage.setItem(storageKey, 'true');
    }
    setIsOpen(false);
    if (onClose) onClose();
  }, [storageKey, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleComplete();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, handleComplete]);

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  if (!isOpen || !steps[currentStep]) return null;

  const step = steps[currentStep];

  // 스포트라이트 구멍 여백
  const pad = 6;
  const spotTop = targetRect ? Math.max(0, targetRect.top - pad) : 0;
  const spotLeft = targetRect ? Math.max(0, targetRect.left - pad) : 0;
  const spotWidth = targetRect ? targetRect.width + pad * 2 : 0;
  const spotHeight = targetRect ? targetRect.height + pad * 2 : 0;

  // 포스트잇 카드가 타깃 버튼을 따라다니도록 동적 좌표 계산
  const edgeMargin = 12;
  const gap = 14;
  const cardWidth = Math.min(360, Math.max(260, viewport.width - edgeMargin * 2));

  let cardLeft = Math.max(edgeMargin, (viewport.width - cardWidth) / 2);
  let cardTop = Math.max(edgeMargin, (viewport.height - cardHeight) / 2);
  let placement: 'bottom' | 'top' | 'none' = 'none';
  let arrowLeft = cardWidth / 2;

  if (targetRect) {
    const targetCenterX = targetRect.left + targetRect.width / 2;
    const targetCenterY = targetRect.top + targetRect.height / 2;

    // 수평 위치: 타깃 중심에 맞추되 화면 양끝 밖으로 나가지 않게 클램프
    cardLeft = Math.max(
      edgeMargin,
      Math.min(viewport.width - cardWidth - edgeMargin, targetCenterX - cardWidth / 2)
    );

    const spaceBelow = viewport.height - targetRect.bottom - gap - edgeMargin;
    const spaceAbove = targetRect.top - gap - edgeMargin;

    if (spaceBelow >= cardHeight) {
      cardTop = targetRect.bottom + gap;
      placement = 'bottom';
    } else if (spaceAbove >= cardHeight) {
      cardTop = targetRect.top - cardHeight - gap;
      placement = 'top';
    } else if (targetCenterY <= viewport.height / 2) {
      // 타깃이 화면 상단 절반에 있으면 카드의 윗변을 타깃 아래쪽에 배치 (공간 최대 확보)
      cardTop = Math.min(
        viewport.height - cardHeight - edgeMargin,
        Math.max(targetRect.bottom + gap, viewport.height - cardHeight - edgeMargin)
      );
      placement = 'bottom';
    } else {
      // 타깃이 화면 하단 절반에 있으면 카드를 상단에 배치하여 타깃이 가려지지 않게 보호
      cardTop = edgeMargin;
      placement = cardTop + cardHeight < targetRect.top ? 'top' : 'none';
    }

    arrowLeft = Math.max(22, Math.min(cardWidth - 22, targetCenterX - cardLeft));
  }

  const overlapsTarget =
    targetRect !== null &&
    cardTop < targetRect.bottom + 4 &&
    cardTop + cardHeight > targetRect.top - 4;

  return (
    <div className={`fixed inset-0 ${zIndexClass} overflow-hidden pointer-events-auto`}>
      {/* 스포트라이트 구멍 뚫기 SVG 마스크 (useId로 다중 인스턴스 ID 충돌 방지) */}
      <svg className="absolute inset-0 w-full h-full pointer-events-none transition-all duration-300">
        <defs>
          <mask id={maskId}>
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <rect
                x={spotLeft}
                y={spotTop}
                width={spotWidth}
                height={spotHeight}
                rx="12"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(15, 23, 42, 0.72)"
          mask={`url(#${maskId})`}
        />
      </svg>

      {/* 타깃 박스 하이라이트 테두리 링 */}
      {targetRect && (
        <div
          className="absolute border-2 border-amber-400 rounded-2xl pointer-events-none transition-all duration-300 shadow-[0_0_24px_rgba(251,191,36,0.55)]"
          style={{
            top: `${spotTop}px`,
            left: `${spotLeft}px`,
            width: `${spotWidth}px`,
            height: `${spotHeight}px`,
          }}
        />
      )}

      {/* 강조된 버튼을 따라 이동하는 포스트잇 카드 */}
      <div
        ref={cardRef}
        className="fixed transition-all duration-300 ease-out"
        style={{
          top: `${cardTop}px`,
          left: `${cardLeft}px`,
          width: `${cardWidth}px`,
        }}
      >
        <div className="relative bg-[#FFFBEB] border-2 border-[#F59E0B] rounded-2xl p-4 sm:p-5 shadow-2xl text-[#1E232A]">
          {/* 말풍선 방향 꼬리 (타깃 버튼 위치를 직접 가리킴) */}
          {targetRect && !overlapsTarget && placement === 'bottom' && (
            <div
              aria-hidden="true"
              className="absolute -top-2 w-3.5 h-3.5 bg-[#FFFBEB] border-l-2 border-t-2 border-[#F59E0B] rotate-45 -translate-x-1/2 transition-all duration-300"
              style={{ left: `${arrowLeft}px` }}
            />
          )}
          {targetRect && !overlapsTarget && placement === 'top' && (
            <div
              aria-hidden="true"
              className="absolute -bottom-2 w-3.5 h-3.5 bg-[#FFFBEB] border-r-2 border-b-2 border-[#F59E0B] rotate-45 -translate-x-1/2 transition-all duration-300"
              style={{ left: `${arrowLeft}px` }}
            />
          )}

          {/* 상단 포스트잇 핀 & 스텝 번호 */}
          <div className="flex items-center justify-between pb-2.5 border-b border-amber-200/80 mb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-inner" />
              <span className="text-[11px] font-bold tracking-wide text-amber-800">
                {badgeLabel} ({currentStep + 1} / {steps.length})
              </span>
            </div>
            <button
              type="button"
              onClick={handleComplete}
              className="touch-target p-1 text-neutral-400 hover:text-neutral-700 rounded-lg"
              title="가이드 닫기"
              aria-label="가이드 닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 제목 */}
          <h3 className="text-sm sm:text-base font-bold text-neutral-900 mb-1">
            {step.title}
          </h3>

          {/* 본문 설명 */}
          <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed mb-3">
            {step.description}
          </p>

          {/* 선택적 메모 박스 */}
          {step.postitTip && (
            <div className="px-2.5 py-2 rounded-xl bg-amber-100/75 border border-amber-300/60 text-[11px] sm:text-xs text-amber-900 font-medium mb-3.5">
              {step.postitTip}
            </div>
          )}

          {/* 하단 컨트롤 버튼 */}
          <div className="flex items-center justify-between gap-2 pt-0.5">
            <button
              type="button"
              onClick={handleComplete}
              className="touch-target px-2.5 py-1.5 text-xs font-semibold text-neutral-500 hover:text-neutral-800 rounded-xl hover:bg-amber-200/50 transition-colors"
            >
              건너뛰기
            </button>

            <div className="flex items-center gap-1.5">
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={handlePrev}
                  className="touch-target px-3 py-1.5 text-xs font-semibold text-neutral-700 bg-amber-200/60 hover:bg-amber-200 rounded-xl flex items-center gap-1 transition-all"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  이전
                </button>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="touch-target px-3.5 py-1.5 text-xs sm:text-sm font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 active:scale-95 rounded-xl shadow-md shadow-amber-500/20 flex items-center gap-1 transition-all"
              >
                {currentStep === steps.length - 1 ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    완료
                  </>
                ) : (
                  <>
                    다음
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
