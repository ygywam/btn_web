'use client';

import { useState, useEffect, useCallback } from 'react';
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import {
  translateAuthError,
  loadProfileFromStorage,
  restoreSessionProfile,
  signOutUser,
} from '@/lib/auth';
import {
  deleteBookDb,
  deletePostComment,
  deletePostDb,
  fetchPostComments,
  fetchUserBooks,
  fetchVisiblePosts,
  insertBook,
  insertPost,
  insertPostComment,
  togglePostLikeDb,
  updateBookFields,
  updatePostDb,
} from '@/lib/db';
import type { Book, Post, Profile, BookStatus, PostType, Comment } from '@/types/database';

const LOCAL_BOOKS_KEY = 'booktuning_books_data';
const LOCAL_POSTS_KEY = 'booktuning_posts_data';

/**
 * 북튜닝의 인증 세션, 도서, 피드, 좋아요, 댓글 데이터를 Supabase 또는 로컬 저장소와 동기화하는 훅
 */
export function useBookTuningData() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isDataLoading, setIsDataLoading] = useState(false);
  const [hasInitialDataLoaded, setHasInitialDataLoaded] = useState(false);
  const [dataError, setDataError] = useState('');

  // Supabase 세션 복원 (비연동 환경에서만 브라우저 임시 저장소 복원)
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setProfile(loadProfileFromStorage());
      try {
        const savedBooks = localStorage.getItem(LOCAL_BOOKS_KEY);
        if (savedBooks) setBooks(JSON.parse(savedBooks));
        const savedPosts = localStorage.getItem(LOCAL_POSTS_KEY);
        if (savedPosts) setPosts(JSON.parse(savedPosts));
      } catch (e) {
        console.error('로컬 데이터 복원 실패:', e);
      }
      setHasInitialDataLoaded(true);
      setIsLoaded(true);
      return;
    }

    let cancelled = false;
    restoreSessionProfile()
      .then((restored) => {
        if (!cancelled) {
          setProfile(restored);
          if (!restored) setHasInitialDataLoaded(true);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoaded(true);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
        restoreSessionProfile().then((restored) => {
          if (!cancelled && restored) setProfile(restored);
        });
      } else if (event === 'SIGNED_OUT') {
        if (!cancelled) {
          setProfile(null);
          setBooks([]);
          setPosts([]);
          setHasInitialDataLoaded(true);
        }
      }
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  const loadCloudData = useCallback(async (userId: string) => {
    setIsDataLoading(true);
    setDataError('');
    try {
      const userBooks = await fetchUserBooks(userId);
      const visiblePosts = await fetchVisiblePosts(userId, userBooks);
      setBooks(userBooks);
      setPosts(visiblePosts);
    } catch (err) {
      console.error('Supabase 데이터 불러오기 실패:', err);
      setDataError(
        `클라우드 서재를 불러오는 중 오류가 발생했습니다: ${translateAuthError(err, '잠시 후 다시 시도해 주세요.')}`
      );
    } finally {
      setIsDataLoading(false);
      setHasInitialDataLoaded(true);
    }
  }, []);

  const profileId = profile?.id;

  useEffect(() => {
    if (!isLoaded || !isSupabaseConfigured) return;
    if (!profileId) {
      setBooks([]);
      setPosts([]);
      setHasInitialDataLoaded(true);
      return;
    }
    setHasInitialDataLoaded(false);
    loadCloudData(profileId);
  }, [isLoaded, profileId, loadCloudData]);

  useEffect(() => {
    if (isLoaded && !isSupabaseConfigured) {
      localStorage.setItem(LOCAL_BOOKS_KEY, JSON.stringify(books));
    }
  }, [books, isLoaded]);

  useEffect(() => {
    if (isLoaded && !isSupabaseConfigured) {
      localStorage.setItem(LOCAL_POSTS_KEY, JSON.stringify(posts));
    }
  }, [posts, isLoaded]);

  const handleSignOut = async () => {
    await signOutUser();
    setProfile(null);
    setBooks([]);
    setPosts([]);
  };

  const handleAccountDeletedLocal = () => {
    setProfile(null);
    setBooks([]);
    setPosts([]);
  };

  const handleAddBook = async (newBookData: {
    title: string;
    authors: string;
    publisher: string;
    thumbnail_url: string;
    total_pages: number;
    status: BookStatus;
  }) => {
    if (!profile) return;
    const initialPage =
      newBookData.status === 'COMPLETED' && newBookData.total_pages > 0
        ? newBookData.total_pages
        : 0;

    if (!isSupabaseConfigured) {
      const localBook: Book = {
        id: `book-${Date.now()}`,
        user_id: profile.id,
        ...newBookData,
        current_page: initialPage,
        is_public: false,
        created_at: new Date().toISOString(),
      };
      setBooks((prev) => [localBook, ...prev]);
      return;
    }

    try {
      const created = await insertBook(profile.id, {
        ...newBookData,
        current_page: initialPage,
      });
      setBooks((prev) => [created, ...prev]);
    } catch (err) {
      console.error('도서 등록 실패:', err);
      alert(translateAuthError(err, '도서를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
    }
  };

  const handleUpdateProgress = async (bookId: string, newPage: number) => {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;

    const clampedPage =
      target.total_pages > 0 ? Math.min(Math.max(0, newPage), target.total_pages) : Math.max(0, newPage);
    const isCompletedNow = target.total_pages > 0 && clampedPage >= target.total_pages;
    let nextStatus: BookStatus = target.status;

    if (isCompletedNow && target.status !== 'COMPLETED') {
      nextStatus = 'COMPLETED';
    } else if (!isCompletedNow && target.status === 'COMPLETED') {
      nextStatus = 'READING';
    }

    const prevBooks = books;
    setBooks((prev) =>
      prev.map((b) => (b.id === bookId ? { ...b, current_page: clampedPage, status: nextStatus } : b))
    );

    if (isSupabaseConfigured && profile) {
      try {
        await updateBookFields(bookId, profile.id, {
          current_page: clampedPage,
          status: nextStatus,
        });
      } catch (err) {
        console.error('진도 업데이트 실패:', err);
        setBooks(prevBooks);
        alert(translateAuthError(err, '진도를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    }
  };

  const handleUpdateTotalPages = async (bookId: string, newTotal: number) => {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;
    const isCompletedNow =
      target.status === 'COMPLETED' || (newTotal > 0 && target.current_page >= newTotal);
    const nextStatus: BookStatus = isCompletedNow ? 'COMPLETED' : target.status;
    const nextCurrentPage =
      nextStatus === 'COMPLETED' && newTotal > 0
        ? newTotal
        : newTotal > 0
        ? Math.min(target.current_page, newTotal)
        : target.current_page;

    const prevBooks = books;
    setBooks((prev) =>
      prev.map((b) =>
        b.id === bookId ? { ...b, total_pages: newTotal, current_page: nextCurrentPage, status: nextStatus } : b
      )
    );

    if (isSupabaseConfigured && profile) {
      try {
        await updateBookFields(bookId, profile.id, {
          total_pages: newTotal,
          current_page: nextCurrentPage,
          status: nextStatus,
        });
      } catch (err) {
        console.error('전체 쪽수 수정 실패:', err);
        setBooks(prevBooks);
        alert(translateAuthError(err, '전체 쪽수를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    }
  };

  const handleUpdateStatus = async (bookId: string, newStatus: BookStatus) => {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;

    const nextPage =
      newStatus === 'COMPLETED' && target.total_pages > 0
        ? Math.max(target.current_page || 0, target.total_pages)
        : target.current_page;

    const prevBooks = books;
    setBooks((prev) =>
      prev.map((b) => (b.id === bookId ? { ...b, status: newStatus, current_page: nextPage } : b))
    );

    if (isSupabaseConfigured && profile) {
      try {
        await updateBookFields(bookId, profile.id, {
          status: newStatus,
          current_page: nextPage,
        });
      } catch (err) {
        console.error('상태 변경 실패:', err);
        setBooks(prevBooks);
        alert(translateAuthError(err, '독서 상태를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    }
  };

  const handleUpdateBook = async (
    bookId: string,
    updates: {
      title: string;
      authors: string;
      publisher: string;
      thumbnail_url: string;
      total_pages: number;
      status: BookStatus;
    }
  ) => {
    const target = books.find((b) => b.id === bookId);
    if (!target) return;

    const nextPage =
      updates.status === 'COMPLETED' && updates.total_pages > 0
        ? updates.total_pages
        : updates.total_pages > 0
        ? Math.min(target.current_page || 0, updates.total_pages)
        : target.current_page || 0;

    const updatedLocal: Book = {
      ...target,
      ...updates,
      current_page: nextPage,
    };

    const prevBooks = books;
    const prevPosts = posts;
    setBooks((prev) => prev.map((b) => (b.id === bookId ? updatedLocal : b)));
    setPosts((prev) =>
      prev.map((p) => (p.book_id === bookId ? { ...p, books: updatedLocal } : p))
    );

    if (isSupabaseConfigured && profile) {
      try {
        const saved = await updateBookFields(bookId, profile.id, {
          ...updates,
          current_page: nextPage,
        });
        setBooks((prev) => prev.map((b) => (b.id === bookId ? saved : b)));
        setPosts((prev) =>
          prev.map((p) => (p.book_id === bookId ? { ...p, books: saved } : p))
        );
      } catch (err) {
        console.error('도서 수정 실패:', err);
        setBooks(prevBooks);
        setPosts(prevPosts);
        throw new Error(translateAuthError(err, '도서 정보를 수정하지 못했습니다.'));
      }
    }
  };

  const handleDeleteBook = async (bookId: string) => {
    const prevBooks = books;
    const prevPosts = posts;
    setBooks((prev) => prev.filter((b) => b.id !== bookId));
    setPosts((prev) =>
      prev.map((p) => (p.book_id === bookId ? { ...p, book_id: null, books: undefined } : p))
    );

    if (isSupabaseConfigured && profile) {
      try {
        await deleteBookDb(bookId, profile.id);
      } catch (err) {
        console.error('도서 삭제 실패:', err);
        setBooks(prevBooks);
        setPosts(prevPosts);
        alert(translateAuthError(err, '도서를 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    }
  };

  const handleAddPost = async (newPostData: {
    book_id: string | null;
    post_type: PostType;
    content: string;
    quote?: string;
    page_number?: number;
    is_public: boolean;
  }) => {
    if (!profile) return;

    if (!isSupabaseConfigured) {
      const targetBook = books.find((b) => b.id === newPostData.book_id);
      const localPost: Post = {
        id: `post-${Date.now()}`,
        user_id: profile.id,
        ...newPostData,
        created_at: new Date().toISOString(),
        profiles: profile,
        books: targetBook,
        likes_count: 0,
        comments_count: 0,
        user_has_liked: false,
      };
      setPosts((prev) => [localPost, ...prev]);
    } else {
      try {
        const created = await insertPost(profile.id, newPostData, books, profile);
        setPosts((prev) => [created, ...prev]);
      } catch (err) {
        console.error('기록 저장 실패:', err);
        throw new Error(translateAuthError(err, '기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    }

    if (
      newPostData.book_id &&
      typeof newPostData.page_number === 'number' &&
      newPostData.page_number > 0
    ) {
      const targetBook = books.find((b) => b.id === newPostData.book_id);
      if (targetBook) {
        if (
          newPostData.post_type === 'PROGRESS' ||
          newPostData.page_number > (targetBook.current_page || 0)
        ) {
          await handleUpdateProgress(newPostData.book_id, newPostData.page_number);
        }
      }
    }
  };

  const handleUpdatePost = async (
    postId: string,
    updates: {
      book_id: string | null;
      post_type: PostType;
      content: string;
      quote?: string;
      page_number?: number;
      is_public: boolean;
    }
  ) => {
    if (!profile) return;
    const prevPosts = posts;
    const linkedBook = updates.book_id ? books.find((b) => b.id === updates.book_id) : undefined;

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              ...updates,
              books: linkedBook,
            }
          : p
      )
    );

    if (isSupabaseConfigured) {
      try {
        const saved = await updatePostDb(postId, profile.id, updates, books);
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  ...saved,
                  profiles: p.profiles || profile,
                  books: linkedBook,
                }
              : p
          )
        );
      } catch (err) {
        console.error('기록 수정 실패:', err);
        setPosts(prevPosts);
        throw new Error(translateAuthError(err, '기록을 수정하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    }

    if (
      updates.book_id &&
      typeof updates.page_number === 'number' &&
      updates.page_number > 0 &&
      linkedBook &&
      (updates.post_type === 'PROGRESS' || updates.page_number > (linkedBook.current_page || 0))
    ) {
      await handleUpdateProgress(updates.book_id, updates.page_number);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!profile) return;
    const prevPosts = posts;
    setPosts((prev) => prev.filter((p) => p.id !== postId));

    if (isSupabaseConfigured) {
      try {
        await deletePostDb(postId, profile.id);
      } catch (err) {
        console.error('기록 삭제 실패:', err);
        setPosts(prevPosts);
        alert(translateAuthError(err, '기록을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
      }
    }
  };

  const handleToggleLike = async (postId: string) => {
    const target = posts.find((p) => p.id === postId);
    if (!target) return;
    const wasLiked = Boolean(target.user_has_liked);

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              user_has_liked: !wasLiked,
              likes_count: Math.max(0, (p.likes_count || 0) + (wasLiked ? -1 : 1)),
            }
          : p
      )
    );

    if (isSupabaseConfigured && profile) {
      try {
        await togglePostLikeDb(postId, profile.id, wasLiked);
      } catch (err) {
        console.error('좋아요 처리 실패:', err);
        setPosts((prev) =>
          prev.map((p) =>
            p.id === postId
              ? { ...p, user_has_liked: wasLiked, likes_count: target.likes_count || 0 }
              : p
          )
        );
      }
    }
  };

  const handleLoadComments = useCallback(async (postId: string): Promise<Comment[]> => {
    if (!isSupabaseConfigured) return [];
    return fetchPostComments(postId);
  }, []);

  const handleAddComment = async (postId: string, commentContent: string): Promise<Comment | void> => {
    let created: Comment | undefined;
    if (isSupabaseConfigured && profile) {
      try {
        created = await insertPostComment(postId, profile.id, commentContent, profile);
      } catch (err) {
        console.error('댓글 등록 실패:', err);
        alert(translateAuthError(err, '댓글을 등록하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
        return;
      }
    }

    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments_count: (p.comments_count || 0) + 1 } : p
      )
    );
    return created;
  };

  const handleDeleteComment = async (postId: string, commentId: string) => {
    if (isSupabaseConfigured && profile) {
      try {
        await deletePostComment(commentId, profile.id);
      } catch (err) {
        console.error('댓글 삭제 실패:', err);
        alert(translateAuthError(err, '댓글을 삭제하지 못했습니다. 잠시 후 다시 시도해 주세요.'));
        return;
      }
    }
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, comments_count: Math.max(0, (p.comments_count || 0) - 1) } : p
      )
    );
  };

  const isInitialLoading =
    isDataLoading || (isSupabaseConfigured && Boolean(profile) && !hasInitialDataLoaded);

  return {
    profile,
    setProfile,
    books,
    posts,
    setPosts,
    isLoaded,
    isDataLoading: isInitialLoading,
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
  };
}
