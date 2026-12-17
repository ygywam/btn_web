'use client';

import React, { useState, useCallback, useEffect, useMemo } from 'react';
import Navbar, { type MainTabId } from '@/components/Navbar';
import EntryGate from '@/components/EntryGate';
import SpotlightCoachmark, { type TourStep } from '@/components/SpotlightCoachmark';
import BookSearchModal from '@/components/BookSearchModal';
import ManualBookModal, { type ManualBookDraft } from '@/components/ManualBookModal';
import GeminiKeyModal from '@/components/GeminiKeyModal';
import AddPostModal from '@/components/AddPostModal';
import AuthModal from '@/components/AuthModal';
import NicknameModal from '@/components/NicknameModal';
import AccountDeleteModal from '@/components/AccountDeleteModal';
import HomeTab from '@/components/HomeTab';
import LibraryDockTab from '@/components/LibraryDockTab';
import DexTab from '@/components/DexTab';
import FeedCard from '@/components/FeedCard';
import AnalyticsTab from '@/components/AnalyticsTab';
import BookReportModal from '@/components/BookReportModal';
import StatsDetailModal, { type StatsDetailType } from '@/components/StatsDetailModal';
import BookDetailModal from '@/components/BookDetailModal';
import PostDetailModal from '@/components/PostDetailModal';
import ConfirmModal from '@/components/ConfirmModal';
import ErrorBoundary from '@/components/ErrorBoundary';
import { Plus, Compass, MessageSquare, Lock, BookOpen } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';
import { consumeGoogleReauthPending, saveProfileToStorage } from '@/lib/auth';
import { getUserGeminiKey } from '@/lib/userGeminiKey';
import { useBookTuningData } from '@/lib/useBookTuningData';
import type { Book, Post } from '@/types/database';

const AUTH_VISITED_STORAGE_KEY = 'booktuning_has_visited_auth';

type FeedScope = 'public' | 'mine';
type MyPostFilter = 'ALL' | 'QUOTE' | 'PROGRESS' | 'NOTE' | 'PRIVATE' | 'PUBLIC';

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<MainTabId>('home');
  const [feedScope, setFeedScope] = useState<FeedScope>('public');
  const [myPostFilter, setMyPostFilter] = useState<MyPostFilter>('ALL');
  const [entryDefaultMode, setEntryDefaultMode] = useState<'LOGIN' | 'SIGNUP'>('SIGNUP');

  // 모달 제어 상태
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [manualDraft, setManualDraft] = useState<ManualBookDraft | null>(null);
  const [editingBook, setEditingBook] = useState<Book | null>(null);
  const [isGeminiKeyOpen, setIsGeminiKeyOpen] = useState(false);
  const [hasGeminiKey, setHasGeminiKey] = useState(false);

  const [isAddPostOpen, setIsAddPostOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isNicknameOpen, setIsNicknameOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [forceTour, setForceTour] = useState(false);
  const [selectedBookForPost, setSelectedBookForPost] = useState<string | undefined>();
  const [selectedBookForReport, setSelectedBookForReport] = useState<Book | null>(null);
  const [detailBookId, setDetailBookId] = useState<string | null>(null);
  const [detailPostId, setDetailPostId] = useState<string | null>(null);
  const [statsDetailType, setStatsDetailType] = useState<StatsDetailType | null>(null);

  // 확인 및 탈퇴 모달 상태
  const [isLogoutConfirmOpen, setIsLogoutConfirmOpen] = useState(false);
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [deleteModalInitialStep, setDeleteModalInitialStep] = useState<1 | 2 | 3>(1);
  const [googleReauthDone, setGoogleReauthDone] = useState(false);
  const [accountDeletedMessage, setAccountDeletedMessage] = useState('');
  const [deleteBookTarget, setDeleteBookTarget] = useState<Book | null>(null);
  const [deletePostTarget, setDeletePostTarget] = useState<Post | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setHasGeminiKey(Boolean(getUserGeminiKey()));
    const syncKey = () => setHasGeminiKey(Boolean(getUserGeminiKey()));
    window.addEventListener('booktuning-gemini-key-changed', syncKey);

    if (typeof window !== 'undefined') {
      if (localStorage.getItem(AUTH_VISITED_STORAGE_KEY)) {
        setEntryDefaultMode('LOGIN');
      }
      const url = new URL(window.location.href);
      if (url.searchParams.get('reauth') === 'delete') {
        url.searchParams.delete('reauth');
        window.history.replaceState({}, '', url.pathname + url.search + url.hash);
        if (consumeGoogleReauthPending()) {
          setDeleteModalInitialStep(3);
          setGoogleReauthDone(true);
          setIsDeleteAccountOpen(true);
        }
      }
    }
    return () => window.removeEventListener('booktuning-gemini-key-changed', syncKey);
  }, []);

  const {
    profile,
    setProfile,
    books,
    posts,
    setPosts,
    isLoaded,
    isDataLoading,
    dataError,
    loadCloudData,
    handleSignOut,
    handleAccountDeletedLocal,
    handleAddBook,
    handleUpdateBook,
    handleDeleteBook,
    handleUpdateProgress,
    handleUpdateTotalPages,
    handleUpdateStatus,
    handleAddPost,
    handleUpdatePost,
    handleDeletePost,
    handleToggleLike,
    handleLoadComments,
    handleAddComment,
    handleDeleteComment,
  } = useBookTuningData();

  const handleTourStepChange = useCallback((step: TourStep) => {
    if (step.tab) setActiveTab(step.tab);
  }, []);

  // 내 기록과 공개 피드 분리 (타인의 글이 내 통계에 합산되지 않도록 격리)
  const myPosts = useMemo(
    () => (profile ? posts.filter((p) => p.user_id === profile.id) : []),
    [posts, profile]
  );
  const publicPosts = useMemo(() => posts.filter((p) => p.is_public), [posts]);

  const filteredMyPosts = useMemo(() => {
    return myPosts.filter((p) => {
      if (myPostFilter === 'ALL') return true;
      if (myPostFilter === 'PRIVATE') return !p.is_public;
      if (myPostFilter === 'PUBLIC') return p.is_public;
      return p.post_type === myPostFilter;
    });
  }, [myPosts, myPostFilter]);

  const detailBook = useMemo(
    () => (detailBookId ? books.find((b) => b.id === detailBookId) || null : null),
    [books, detailBookId]
  );

  const detailPost = useMemo(
    () => (detailPostId ? myPosts.find((p) => p.id === detailPostId) || null : null),
    [myPosts, detailPostId]
  );

  // 독서 통계 계산 (내 도서 + 내 문장 기준)
  const readingCount = books.filter((b) => b.status === 'READING').length;
  const completedCount = books.filter((b) => b.status === 'COMPLETED').length;
  const quoteCount = myPosts.filter(
    (p) => p.post_type === 'QUOTE' || Boolean(p.quote && p.quote.trim())
  ).length;

  const openManualBookModal = (draft?: ManualBookDraft | null) => {
    setEditingBook(null);
    setManualDraft(draft ?? null);
    setIsManualOpen(true);
  };

  const openEditBookModal = (book: Book) => {
    setManualDraft(null);
    setEditingBook(book);
    setIsManualOpen(true);
  };

  const openCreatePostModal = (bookId?: string) => {
    setEditingPost(null);
    setSelectedBookForPost(bookId);
    setIsAddPostOpen(true);
  };

  const openEditPostModal = (post: Post) => {
    setSelectedBookForPost(undefined);
    setEditingPost(post);
    setIsAddPostOpen(true);
  };

  const handleAuthSuccess = (p: NonNullable<typeof profile>) => {
    saveProfileToStorage(p);
    if (typeof window !== 'undefined') {
      localStorage.setItem(AUTH_VISITED_STORAGE_KEY, '1');
    }
    setAccountDeletedMessage('');
    setProfile(p);
  };

  const handleConfirmSignOut = async () => {
    await handleSignOut();
    setAccountDeletedMessage('');
    setEntryDefaultMode('LOGIN');
    if (typeof window !== 'undefined') {
      localStorage.setItem(AUTH_VISITED_STORAGE_KEY, '1');
    }
    setIsLogoutConfirmOpen(false);
  };

  const handleAccountDeleted = () => {
    setIsDeleteAccountOpen(false);
    setDeleteModalInitialStep(1);
    setGoogleReauthDone(false);
    setIsNicknameOpen(false);
    setDetailBookId(null);
    setDetailPostId(null);
    handleAccountDeletedLocal();
    setEntryDefaultMode('LOGIN');
    setAccountDeletedMessage(
      '회원 탈퇴가 완료되었습니다. 계정과 모든 독서 기록·서재 데이터가 즉시 영구 삭제되었습니다.'
    );
  };

  const handleConfirmDeleteBook = async () => {
    if (!deleteBookTarget) return;
    setIsDeleting(true);
    try {
      await handleDeleteBook(deleteBookTarget.id);
      if (detailBookId === deleteBookTarget.id) setDetailBookId(null);
      setDeleteBookTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirmDeletePost = async () => {
    if (!deletePostTarget) return;
    setIsDeleting(true);
    try {
      await handleDeletePost(deletePostTarget.id);
      if (detailPostId === deletePostTarget.id) setDetailPostId(null);
      setDeletePostTarget(null);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-xs tracking-widest uppercase text-white/60">BOOK TUNING...</div>
      </div>
    );
  }

  if (!profile) {
    return (
      <EntryGate
        defaultMode={entryDefaultMode}
        noticeMessage={accountDeletedMessage}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F0] text-[#1E232A] flex flex-col">
      <Navbar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        libraryCount={books.length}
        dexCount={completedCount}
        isInitialLoading={isDataLoading}
        hasGeminiKey={hasGeminiKey}
        onOpenGeminiKey={() => setIsGeminiKeyOpen(true)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenNewPost={() => openCreatePostModal(undefined)}
        onOpenTour={() => {
          setActiveTab('home');
          setForceTour(true);
        }}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenNickname={() => setIsNicknameOpen(true)}
        profile={profile}
        onSignOut={() => setIsLogoutConfirmOpen(true)}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {!isSupabaseConfigured && (
          <div className="mb-4 p-3 rounded-2xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
            <span>⚠️</span>
            <span>
              클라우드(Supabase) 환경변수가 연결되지 않은 상태입니다. 현재 기기 브라우저에만 임시 저장됩니다.
            </span>
          </div>
        )}

        {dataError && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between gap-2">
            <span>{dataError}</span>
            <button
              type="button"
              onClick={() => loadCloudData(profile.id)}
              className="px-2.5 py-1 rounded-lg bg-white border border-rose-300 font-bold text-rose-700 hover:bg-rose-100 flex-shrink-0"
            >
              다시 불러오기
            </button>
          </div>
        )}

        {/* 탭 1: 홈 대시보드 */}
        {activeTab === 'home' && (
          <HomeTab
            books={books}
            posts={myPosts}
            isLoading={isDataLoading}
            onOpenManualModal={openManualBookModal}
            onOpenGeminiModal={() => setIsGeminiKeyOpen(true)}
            onSelectBookForPost={(bookId) => openCreatePostModal(bookId)}
            onOpenBookDetail={(book) => setDetailBookId(book.id)}
            onOpenPostDetail={(post) => setDetailPostId(post.id)}
            onGoToLibrary={() => setActiveTab('library')}
            onGoToMyRecords={() => {
              setFeedScope('mine');
              setActiveTab('feed');
            }}
            onGoToFeed={() => {
              setFeedScope('public');
              setActiveTab('feed');
            }}
          />
        )}

        {/* 탭 2: 내 서재 (Dock 캐러셀 + 상세 관리) */}
        {activeTab === 'library' && (
          <LibraryDockTab
            books={books}
            isDataLoading={isDataLoading}
            readingCount={readingCount}
            completedCount={completedCount}
            quoteCount={quoteCount}
            onSelectStat={(type) => setStatsDetailType(type)}
            onOpenManualModal={() => openManualBookModal(null)}
            onUpdateProgress={handleUpdateProgress}
            onUpdateTotalPages={handleUpdateTotalPages}
            onUpdateStatus={handleUpdateStatus}
            onSelectForPost={(selected) => openCreatePostModal(selected.id)}
            onOpenReport={(selected) => {
              setSelectedBookForReport(selected);
              setIsReportOpen(true);
            }}
            onOpenDetail={(selected) => setDetailBookId(selected.id)}
            onEditBook={openEditBookModal}
            onDeleteBook={(selected) => setDeleteBookTarget(selected)}
          />
        )}

        {/* 탭 3: 피드 (내 기록 전체 목록 / 공개 피드 전환) */}
        {activeTab === 'feed' && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div
              data-tour="feed-section"
              className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-neutral-200"
            >
              <div className="flex items-center gap-2">
                {feedScope === 'mine' ? (
                  <BookOpen className="w-5 h-5 text-[#2d6a4f]" />
                ) : (
                  <Compass className="w-5 h-5 text-amber-600" />
                )}
                <h2 className="font-bold text-base sm:text-lg text-neutral-900">
                  {feedScope === 'mine' ? '내 독서 기록 전체보기' : '공개 피드 타임라인'}
                </h2>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EFE9D9]/80">
                <button
                  type="button"
                  onClick={() => setFeedScope('mine')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    feedScope === 'mine'
                      ? 'bg-[#2d6a4f] text-white shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  내 기록 ({isDataLoading ? '·' : myPosts.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFeedScope('public')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    feedScope === 'public'
                      ? 'bg-[#2d6a4f] text-white shadow-xs'
                      : 'text-neutral-600 hover:text-neutral-900'
                  }`}
                >
                  공개 피드 ({isDataLoading ? '·' : publicPosts.length})
                </button>
              </div>
            </div>

            {feedScope === 'mine' && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                {(
                  [
                    { id: 'ALL', label: `전체 (${myPosts.length})` },
                    { id: 'QUOTE', label: '📜 문장수집' },
                    { id: 'PROGRESS', label: '📖 진도기록' },
                    { id: 'NOTE', label: '📝 자유단상' },
                    { id: 'PRIVATE', label: '🔒 비공개' },
                    { id: 'PUBLIC', label: '🌐 공개' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMyPostFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      myPostFilter === tab.id
                        ? 'bg-amber-500 text-slate-950 font-bold shadow-2xs'
                        : 'bg-white border border-[#E8E3D5] text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            )}

            {isDataLoading ? (
              <div className="space-y-4">
                {[0, 1].map((idx) => (
                  <div
                    key={idx}
                    className="h-44 rounded-2xl bg-white border border-[#E8E3D5] p-5 space-y-3 animate-pulse"
                  >
                    <div className="flex items-center gap-2">
                      <div className="w-9 h-9 rounded-full bg-neutral-200" />
                      <div className="space-y-1.5">
                        <div className="h-3 w-24 bg-neutral-200 rounded" />
                        <div className="h-2.5 w-16 bg-neutral-100 rounded" />
                      </div>
                    </div>
                    <div className="h-16 rounded-xl bg-neutral-100" />
                  </div>
                ))}
              </div>
            ) : feedScope === 'mine' ? (
              filteredMyPosts.length > 0 ? (
                <div className="space-y-4">
                  {filteredMyPosts.map((post) => (
                    <FeedCard
                      key={post.id}
                      post={post}
                      currentUserId={profile?.id}
                      showVisibilityBadge={true}
                      onToggleLike={handleToggleLike}
                      onLoadComments={handleLoadComments}
                      onAddComment={handleAddComment}
                      onDeleteComment={handleDeleteComment}
                      onEditPost={openEditPostModal}
                      onDeletePost={(p) => setDeletePostTarget(p)}
                    />
                  ))}
                </div>
              ) : (
                <div className="py-16 text-center bg-white border border-[#E8E3D5] rounded-3xl p-6">
                  <Lock className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                  <h3 className="font-bold text-base text-neutral-800 mb-1">
                    {myPosts.length === 0 ? '아직 작성한 내 기록이 없습니다.' : '조건에 맞는 내 기록이 없습니다.'}
                  </h3>
                  <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
                    인상 깊은 문장이나 독서 메모를 남기면 이곳에서 모아보고 수정·삭제할 수 있습니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => openCreatePostModal(undefined)}
                    className="touch-target px-4 py-2.5 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 active:scale-95 rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />첫 기록 남기기
                  </button>
                </div>
              )
            ) : publicPosts.length > 0 ? (
              <div className="space-y-4">
                {publicPosts.map((post) => (
                  <FeedCard
                    key={post.id}
                    post={post}
                    currentUserId={profile?.id}
                    onToggleLike={handleToggleLike}
                    onLoadComments={handleLoadComments}
                    onAddComment={handleAddComment}
                    onDeleteComment={handleDeleteComment}
                    onEditPost={openEditPostModal}
                    onDeletePost={(p) => setDeletePostTarget(p)}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center bg-white border border-[#E8E3D5] rounded-3xl p-6">
                <MessageSquare className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
                <h3 className="font-bold text-base text-neutral-800 mb-1">
                  아직 공개된 피드가 없습니다.
                </h3>
                <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
                  책을 읽고 감명 깊었던 문장이나 단상을 전체 공개로 남겨보세요.
                </p>
                <button
                  type="button"
                  onClick={() => openCreatePostModal(undefined)}
                  className="touch-target px-4 py-2.5 text-xs font-bold text-slate-950 bg-amber-500 hover:bg-amber-400 active:scale-95 rounded-xl shadow-sm transition-all inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />첫 기록 남기기
                </button>
              </div>
            )}
          </div>
        )}

        {/* 탭 4: 완독 도서 도감 */}
        {activeTab === 'dex' && (
          <DexTab
            books={books}
            isLoading={isDataLoading}
            onOpenReport={(selected) => {
              setSelectedBookForReport(selected);
              setIsReportOpen(true);
            }}
          />
        )}

        {/* 탭 5: 독서 통계 및 AI 분석 */}
        {activeTab === 'analytics' && (
          <AnalyticsTab
            books={books}
            posts={myPosts}
            isLoading={isDataLoading}
            onSearchBook={() => setIsSearchOpen(true)}
            onSelectStat={(type) => setStatsDetailType(type)}
            onOpenGeminiKey={() => setIsGeminiKeyOpen(true)}
          />
        )}

        <footer className="mt-16 pt-8 pb-12 border-t border-[#E8E3D5] text-center space-y-2">
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-semibold text-neutral-600">
            <a href="/privacy" className="hover:text-amber-700 transition-colors">
              개인정보처리방침
            </a>
            <span className="text-neutral-300">·</span>
            <a href="/terms" className="hover:text-amber-700 transition-colors">
              이용약관
            </a>
            <span className="text-neutral-300">·</span>
            <span className="text-neutral-500">운영: 조용희(서울외고, 활동명: 기록조율사 · @record_tuner)</span>
          </div>
          <p className="text-[11px] text-neutral-400">
            © 2026 북튜닝 (Book Tuning) · 의미 있는 독서로 삶을 튜닝하자
          </p>
        </footer>
      </main>

      <SpotlightCoachmark
        forceOpen={forceTour}
        onClose={() => setForceTour(false)}
        onStepChange={handleTourStepChange}
      />

      <BookSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onOpenManualModal={openManualBookModal}
        onAddBook={handleAddBook}
      />

      <ManualBookModal
        isOpen={isManualOpen}
        initialDraft={manualDraft}
        editingBook={editingBook}
        onClose={() => {
          setIsManualOpen(false);
          setEditingBook(null);
        }}
        onSubmit={handleAddBook}
        onUpdate={handleUpdateBook}
      />

      <GeminiKeyModal
        isOpen={isGeminiKeyOpen}
        onClose={() => setIsGeminiKeyOpen(false)}
      />

      <AddPostModal
        isOpen={isAddPostOpen}
        onClose={() => {
          setIsAddPostOpen(false);
          setEditingPost(null);
        }}
        books={books}
        selectedBookId={selectedBookForPost}
        editingPost={editingPost}
        onSubmit={handleAddPost}
        onUpdate={handleUpdatePost}
        onOpenGeminiKey={() => setIsGeminiKeyOpen(true)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        onClose={() => setIsAuthOpen(false)}
        onSuccess={handleAuthSuccess}
      />

      <ErrorBoundary
        fallbackTitle="닉네임 변경 화면을 여는 중 오류가 발생했습니다."
        onReset={() => setIsNicknameOpen(false)}
      >
        <NicknameModal
          isOpen={isNicknameOpen}
          onClose={() => setIsNicknameOpen(false)}
          currentProfile={profile}
          books={books}
          allPosts={posts}
          onSaved={(updated) => {
            saveProfileToStorage(updated);
            setProfile(updated);
            setPosts((prev) =>
              prev.map((post) =>
                post.user_id === updated.id ? { ...post, profiles: updated } : post
              )
            );
          }}
          onOpenDeleteAccount={() => {
            setDeleteModalInitialStep(1);
            setGoogleReauthDone(false);
            setIsDeleteAccountOpen(true);
          }}
        />
      </ErrorBoundary>

      <AccountDeleteModal
        isOpen={isDeleteAccountOpen}
        profile={profile}
        books={books}
        allPosts={posts}
        initialStep={deleteModalInitialStep}
        googleReauthCompleted={googleReauthDone}
        onClose={() => {
          setIsDeleteAccountOpen(false);
          setDeleteModalInitialStep(1);
          setGoogleReauthDone(false);
        }}
        onDeleted={handleAccountDeleted}
      />

      <BookReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        book={selectedBookForReport}
        posts={myPosts}
        onShareToFeed={(content, bookId) =>
          handleAddPost({ book_id: bookId, post_type: 'NOTE', content, is_public: true })
        }
        onOpenGeminiKey={() => setIsGeminiKeyOpen(true)}
      />

      <StatsDetailModal
        detailType={statsDetailType}
        onClose={() => setStatsDetailType(null)}
        books={books}
        posts={myPosts}
        onOpenReport={(book) => {
          setSelectedBookForReport(book);
          setIsReportOpen(true);
        }}
        onSelectForPost={(book) => openCreatePostModal(book.id)}
      />

      <BookDetailModal
        book={detailBook}
        posts={myPosts}
        onClose={() => setDetailBookId(null)}
        onUpdateProgress={handleUpdateProgress}
        onUpdateStatus={handleUpdateStatus}
        onSelectForPost={(book) => openCreatePostModal(book.id)}
        onOpenReport={(book) => {
          setSelectedBookForReport(book);
          setIsReportOpen(true);
        }}
        onEditBook={openEditBookModal}
        onRequestDeleteBook={(book) => setDeleteBookTarget(book)}
        onEditPost={openEditPostModal}
        onRequestDeletePost={(post) => setDeletePostTarget(post)}
      />

      <PostDetailModal
        post={detailPost}
        onClose={() => setDetailPostId(null)}
        onEdit={openEditPostModal}
        onRequestDelete={(post) => setDeletePostTarget(post)}
      />

      <ConfirmModal
        isOpen={isLogoutConfirmOpen}
        title="로그아웃할까요?"
        description="로그아웃하면 로그인 화면으로 돌아갑니다. 다시 로그인하면 서재와 기록이 그대로 이어집니다."
        confirmLabel="로그아웃"
        cancelLabel="취소"
        onConfirm={handleConfirmSignOut}
        onCancel={() => setIsLogoutConfirmOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(deleteBookTarget)}
        title="이 책을 서재에서 삭제할까요?"
        description={
          deleteBookTarget
            ? `「${deleteBookTarget.title}」을(를) 서재에서 삭제합니다. 삭제한 책은 되돌릴 수 없습니다.`
            : ''
        }
        confirmLabel="삭제하기"
        cancelLabel="취소"
        tone="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDeleteBook}
        onCancel={() => setDeleteBookTarget(null)}
      />

      <ConfirmModal
        isOpen={Boolean(deletePostTarget)}
        title="이 독서 기록을 삭제할까요?"
        description="선택한 독서 기록을 삭제합니다. 삭제한 기록은 복구할 수 없습니다."
        confirmLabel="삭제하기"
        cancelLabel="취소"
        tone="danger"
        isLoading={isDeleting}
        onConfirm={handleConfirmDeletePost}
        onCancel={() => setDeletePostTarget(null)}
      />
    </div>
  );
}
