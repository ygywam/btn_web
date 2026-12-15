'use client';

import React from 'react';
import { RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * 클라이언트 예외 발생 시 앱 전체가 멈추지 않도록 복구 화면을 제공하는 에러 바운더리
 */
export default class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('화면 렌더링 예외 복구:', error);
  }

  handleRecover = () => {
    this.setState({ hasError: false });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white border border-[#E8E3D5] rounded-3xl p-6 shadow-2xl text-center space-y-3">
            <h3 className="font-extrabold text-base text-neutral-900">
              {this.props.fallbackTitle || '화면을 표시하는 중 일시적인 오류가 발생했습니다.'}
            </h3>
            <p className="text-xs text-neutral-500 leading-relaxed">
              다시 시도를 누르면 이전 화면으로 안전하게 돌아갑니다.
            </p>
            <button
              type="button"
              onClick={this.handleRecover}
              className="touch-target px-4 py-2 text-xs font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 rounded-xl inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>다시 시도하기</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
