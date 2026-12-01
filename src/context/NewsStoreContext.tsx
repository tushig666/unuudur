import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AdminAuthStatus,
  Article,
  BlindspotEvent,
  CategorySlug,
  CommentItem,
  CoverageEvent,
  DailyDigestItem,
  ImportEditorialBundleResponse,
  SiteSettings,
  SourcePublication,
  SystemStatus,
  ToastMessage,
  TrendingTopic,
} from '../types';
import type { AnalyticsBenchmarkData } from '../../server/store';

const STORAGE_KEYS = {
  LIKED_ARTICLES: 'unuudur_liked_articles_v1',
  LIKED_COMMENTS: 'unuudur_liked_comments_v1',
  BOOKMARKS: 'unuudur_bookmarks_v1',
  FOLLOWED_TOPICS: 'unuudur_followed_topics_v1',
  FOLLOWED_CATEGORIES: 'unuudur_followed_categories_v1',
  RECENT_SEARCHES: 'unuudur_recent_searches_v1',
  SESSION_VIEWED_ARTICLES: 'unuudur_session_viewed_v1',
} as const;

const DEFAULT_SETTINGS: SiteSettings = {
  breakingTickerEnabled: true,
  allowAnonymousComments: true,
};

export interface ArticleMetricsOverrideInput {
  displayViewsOverride: number | null;
  displayLikesOverride: number | null;
  displayCommentsOverride: number | null;
}

export interface UploadArticleImageResult {
  ok: boolean;
  url?: string;
  storageProvider?: 'supabase-storage' | 'local-uploads';
  error?: string;
}

interface NewsStoreContextValue {
  // Public Data (resolved & sanitized by backend)
  articles: Article[];
  publishedArticles: Article[];
  sources: SourcePublication[];
  activeSources: SourcePublication[];
  comments: CommentItem[];
  topics: TrendingTopic[];
  coverageEvents: CoverageEvent[];
  blindspots: BlindspotEvent[];
  digestItems: DailyDigestItem[];
  siteSettings: SiteSettings;
  isPublicLoading: boolean;
  publicError: string | null;
  retryPublicLoad: () => Promise<void>;

  // Visitor Browser Preferences (No Account Needed)
  likedArticleIds: string[];
  likedCommentIds: string[];
  bookmarkedArticleIds: string[];
  followedTopics: string[];
  followedCategories: CategorySlug[];
  recentSearches: string[];
  toasts: ToastMessage[];

  // Admin Authenticated State (Strictly in JS Memory, never localStorage)
  adminAuthStatus: AdminAuthStatus | null;
  isAdminAuthenticated: boolean;
  adminAuthLoading: boolean;
  adminArticles: Article[];
  adminSources: SourcePublication[];
  adminComments: CommentItem[];
  adminTopics: TrendingTopic[];
  adminCoverageEvents: CoverageEvent[];
  adminBlindspots: BlindspotEvent[];
  adminDigestItems: DailyDigestItem[];
  adminTotalSiteViews: number;
  adminAnalytics: AnalyticsBenchmarkData | null;
  adminSystemStatus: SystemStatus | null;

  // Public Actions
  showToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
  recordArticleView: (articleId: string) => void;
  toggleArticleLike: (articleId: string) => void;
  toggleBookmark: (articleId: string) => void;
  addComment: (articleId: string, content: string, authorName?: string) => Promise<boolean>;
  addReply: (commentId: string, content: string, authorName?: string) => Promise<boolean>;
  toggleCommentLike: (commentId: string) => void;
  toggleFollowTopic: (slug: string) => void;
  toggleFollowCategory: (slug: CategorySlug) => void;
  resetPreferences: () => void;
  addRecentSearch: (query: string) => void;
  clearRecentSearches: () => void;

  // Admin Auth & CRUD Actions
  checkAdminAuthStatus: () => Promise<AdminAuthStatus | null>;
  setupAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  loginAdmin: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logoutAdmin: () => Promise<void>;
  refreshAdminDashboard: () => Promise<void>;
  saveArticle: (article: Article, isNew: boolean) => Promise<boolean>;
  updateArticleMetricsOverride: (
    articleId: string,
    overrides: ArticleMetricsOverrideInput
  ) => Promise<boolean>;
  deleteArticle: (articleId: string) => Promise<boolean>;
  updateArticleStatus: (articleId: string, status: Article['status']) => Promise<boolean>;
  toggleArticleBreaking: (articleId: string) => Promise<boolean>;
  saveSource: (source: SourcePublication, isNew: boolean) => Promise<boolean>;
  deleteSource: (sourceId: string) => Promise<boolean>;
  moderateComment: (commentId: string, status: 'approved' | 'hidden') => Promise<boolean>;
  deleteComment: (commentId: string) => Promise<boolean>;
  updateSiteSettings: (settings: Partial<SiteSettings>) => Promise<boolean>;
  resetDemoDatabase: () => Promise<boolean>;
  uploadArticleImage: (
    file: File,
    onProgress?: (percent: number) => void
  ) => Promise<UploadArticleImageResult>;
  deleteUploadedArticleImage: (url: string) => Promise<boolean>;
  importEditorialBundle: (rawPayload: unknown) => Promise<ImportEditorialBundleResponse>;
}

const NewsStoreContext = createContext<NewsStoreContextValue | null>(null);

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

export const NewsStoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Public state loaded from Express API
  const [articles, setArticles] = useState<Article[]>([]);
  const [sources, setSources] = useState<SourcePublication[]>([]);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [topics, setTopics] = useState<TrendingTopic[]>([]);
  const [coverageEvents, setCoverageEvents] = useState<CoverageEvent[]>([]);
  const [blindspots, setBlindspots] = useState<BlindspotEvent[]>([]);
  const [digestItems, setDigestItems] = useState<DailyDigestItem[]>([]);
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(DEFAULT_SETTINGS);
  const [isPublicLoading, setIsPublicLoading] = useState<boolean>(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  // Visitor preferences (localStorage)
  const [likedArticleIds, setLikedArticleIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.LIKED_ARTICLES, [])
  );
  const [likedCommentIds, setLikedCommentIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.LIKED_COMMENTS, [])
  );
  const [bookmarkedArticleIds, setBookmarkedArticleIds] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.BOOKMARKS, [])
  );
  const [followedTopics, setFollowedTopics] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.FOLLOWED_TOPICS, [
      'mongolian-economy',
      'artificial-intelligence',
    ])
  );
  const [followedCategories, setFollowedCategories] = useState<CategorySlug[]>(() =>
    readJsonStorage<CategorySlug[]>(STORAGE_KEYS.FOLLOWED_CATEGORIES, [
      'mongolia',
      'economy',
      'technology',
    ])
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJsonStorage<string[]>(STORAGE_KEYS.RECENT_SEARCHES, [
      'Эдийн засгийн бодлого',
      'Хиймэл оюун ухаан',
      'Төмөр зам',
    ])
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Admin authenticated state (strictly in React JS memory)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [adminAuthLoading, setAdminAuthLoading] = useState<boolean>(false);
  const [adminArticles, setAdminArticles] = useState<Article[]>([]);
  const [adminSources, setAdminSources] = useState<SourcePublication[]>([]);
  const [adminComments, setAdminComments] = useState<CommentItem[]>([]);
  const [adminTopics, setAdminTopics] = useState<TrendingTopic[]>([]);
  const [adminCoverageEvents, setAdminCoverageEvents] = useState<CoverageEvent[]>([]);
  const [adminBlindspots, setAdminBlindspots] = useState<BlindspotEvent[]>([]);
  const [adminDigestItems, setAdminDigestItems] = useState<DailyDigestItem[]>([]);
  const [adminTotalSiteViews, setAdminTotalSiteViews] = useState<number>(0);
  const [adminAnalytics, setAdminAnalytics] = useState<AnalyticsBenchmarkData | null>(null);
  const [adminSystemStatus, setAdminSystemStatus] = useState<SystemStatus | null>(null);

  useEffect(() => writeJsonStorage(STORAGE_KEYS.LIKED_ARTICLES, likedArticleIds), [likedArticleIds]);
  useEffect(() => writeJsonStorage(STORAGE_KEYS.LIKED_COMMENTS, likedCommentIds), [likedCommentIds]);
  useEffect(() => writeJsonStorage(STORAGE_KEYS.BOOKMARKS, bookmarkedArticleIds), [bookmarkedArticleIds]);
  useEffect(() => writeJsonStorage(STORAGE_KEYS.FOLLOWED_TOPICS, followedTopics), [followedTopics]);
  useEffect(() => writeJsonStorage(STORAGE_KEYS.FOLLOWED_CATEGORIES, followedCategories), [followedCategories]);
  useEffect(() => writeJsonStorage(STORAGE_KEYS.RECENT_SEARCHES, recentSearches), [recentSearches]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const loadPublicBootstrap = useCallback(async () => {
    setIsPublicLoading(true);
    setPublicError(null);
    try {
      const res = await fetch('/api/public/bootstrap');
      if (!res.ok) {
        throw new Error('Серверээс мэдээлэл татах үед алдаа гарлаа.');
      }
      const data = await res.json();
      setArticles(data.articles ?? []);
      setSources(data.sources ?? []);
      setComments(data.comments ?? []);
      setTopics(data.topics ?? []);
      setCoverageEvents(data.coverageEvents ?? []);
      setBlindspots(data.blindspots ?? []);
      setDigestItems(data.digestItems ?? []);
      setSiteSettings(data.siteSettings ?? DEFAULT_SETTINGS);
    } catch (err) {
      setPublicError(
        err instanceof Error ? err.message : 'Сүлжээний алдаа: дахин оролдоно уу.'
      );
    } finally {
      setIsPublicLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicBootstrap();
  }, [loadPublicBootstrap]);

  const clearAdminSession = useCallback(() => {
    setAdminToken(null);
    setAdminArticles([]);
    setAdminSources([]);
    setAdminComments([]);
    setAdminTopics([]);
    setAdminCoverageEvents([]);
    setAdminBlindspots([]);
    setAdminDigestItems([]);
    setAdminTotalSiteViews(0);
    setAdminAnalytics(null);
    setAdminSystemStatus(null);
    setAdminAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
  }, []);

  const fetchAdminDashboardWithToken = useCallback(
    async (token: string) => {
      const res = await fetch('/api/admin/dashboard', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      if (res.status === 401) {
        clearAdminSession();
        return false;
      }
      if (!res.ok) {
        throw new Error('Админ мэдээлэл татаж чадсангүй.');
      }
      const data = await res.json();
      setAdminArticles(data.articles ?? []);
      setAdminSources(data.sources ?? []);
      setAdminComments(data.comments ?? []);
      setAdminTopics(data.topics ?? []);
      setAdminCoverageEvents(data.coverageEvents ?? []);
      setAdminBlindspots(data.blindspots ?? []);
      setAdminDigestItems(data.digestItems ?? []);
      setAdminTotalSiteViews(data.totalSiteViews ?? 0);
      setAdminAnalytics(data.analytics ?? null);
      setAdminSystemStatus(data.systemStatus ?? null);
      setSiteSettings(data.siteSettings ?? DEFAULT_SETTINGS);
      return true;
    },
    [clearAdminSession]
  );

  const checkAdminAuthStatus = useCallback(async () => {
    setAdminAuthLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (adminToken) {
        headers.Authorization = `Bearer ${adminToken}`;
      }
      const res = await fetch('/api/admin/auth/status', { headers });
      if (!res.ok) return null;
      const status = (await res.json()) as AdminAuthStatus;
      setAdminAuthStatus(status);
      if (status.authenticated && adminToken) {
        await fetchAdminDashboardWithToken(adminToken);
      } else if (!status.authenticated && adminToken) {
        clearAdminSession();
      }
      return status;
    } catch {
      return null;
    } finally {
      setAdminAuthLoading(false);
    }
  }, [adminToken, clearAdminSession, fetchAdminDashboardWithToken]);

  const setupAdmin = useCallback(
    async (email: string, password: string) => {
      setAdminAuthLoading(true);
      try {
        const res = await fetch('/api/admin/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Тохиргоо хийхэд алдаа гарлаа.' };
        }
        setAdminToken(data.token);
        setAdminAuthStatus({
          configured: true,
          mode: 'login',
          authenticated: true,
          adminEmail: data.adminEmail,
          authSource: 'database',
        });
        await fetchAdminDashboardWithToken(data.token);
        showToast('Админ нууц үг амжилттай үүсэж нэвтэрлээ.', 'success');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Сервертэй холбогдож чадсангүй.' };
      } finally {
        setAdminAuthLoading(false);
      }
    },
    [fetchAdminDashboardWithToken, showToast]
  );

  const loginAdmin = useCallback(
    async (email: string, password: string) => {
      setAdminAuthLoading(true);
      try {
        const res = await fetch('/api/admin/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const data = await res.json();
        if (!res.ok) {
          return { ok: false, error: data.error || 'Нэвтрэхэд алдаа гарлаа.' };
        }
        setAdminToken(data.token);
        setAdminAuthStatus((prev) => ({
          configured: true,
          mode: 'login',
          authenticated: true,
          adminEmail: data.adminEmail,
          authSource: prev?.authSource,
        }));
        await fetchAdminDashboardWithToken(data.token);
        showToast('Редакцийн удирдлагын хэсэгт амжилттай нэвтэрлээ.', 'success');
        return { ok: true };
      } catch {
        return { ok: false, error: 'Сервертэй холбогдож чадсангүй.' };
      } finally {
        setAdminAuthLoading(false);
      }
    },
    [fetchAdminDashboardWithToken, showToast]
  );

  const logoutAdmin = useCallback(async () => {
    try {
      if (adminToken) {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      }
    } catch {
      // Clear local memory state regardless
    }
    clearAdminSession();
    showToast('Админ системээс гарлаа.', 'info');
  }, [adminToken, clearAdminSession, showToast]);

  const refreshAdminDashboard = useCallback(async () => {
    if (!adminToken) return;
    await fetchAdminDashboardWithToken(adminToken);
  }, [adminToken, fetchAdminDashboardWithToken]);

  const adminFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      if (!adminToken) {
        showToast('Админ эрхээр нэвтрэх шаардлагатай.', 'error');
        return null;
      }
      const res = await fetch(url, {
        ...init,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
          ...(init.headers || {}),
        },
      });
      if (res.status === 401) {
        clearAdminSession();
        showToast('Нэвтрэх хугацаа дууссан тул дахин нэвтэрнэ үү.', 'error');
        return null;
      }
      return res;
    },
    [adminToken, clearAdminSession, showToast]
  );

  // Public interaction actions
  const recordArticleView = useCallback((articleId: string) => {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEYS.SESSION_VIEWED_ARTICLES);
      const viewed: string[] = raw ? JSON.parse(raw) : [];
      if (viewed.includes(articleId)) return;
      sessionStorage.setItem(
        STORAGE_KEYS.SESSION_VIEWED_ARTICLES,
        JSON.stringify([...viewed, articleId])
      );
    } catch {
      // Proceed even if sessionStorage is unavailable
    }

    void fetch(`/api/public/articles/${encodeURIComponent(articleId)}/view`, {
      method: 'POST',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.views === 'number') {
          setArticles((prev) =>
            prev.map((a) => (a.id === articleId ? { ...a, views: data.views } : a))
          );
        }
      })
      .catch(() => {});
  }, []);

  const toggleArticleLike = useCallback(
    (articleId: string) => {
      const alreadyLiked = likedArticleIds.includes(articleId);
      const nextLikedIds = alreadyLiked
        ? likedArticleIds.filter((id) => id !== articleId)
        : [...likedArticleIds, articleId];

      setLikedArticleIds(nextLikedIds);
      showToast(
        alreadyLiked ? 'Таалагдсан тэмдэглэгээг цуцаллаа.' : 'Нийтлэлд таалагдлаа дарлаа.',
        alreadyLiked ? 'info' : 'success'
      );

      void fetch(`/api/public/articles/${encodeURIComponent(articleId)}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: alreadyLiked ? 'unlike' : 'like' }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.likes === 'number') {
            setArticles((prev) =>
              prev.map((a) => (a.id === articleId ? { ...a, likes: data.likes } : a))
            );
          }
        })
        .catch(() => {});
    },
    [likedArticleIds, showToast]
  );

  const toggleBookmark = useCallback(
    (articleId: string) => {
      setBookmarkedArticleIds((prev) => {
        const exists = prev.includes(articleId);
        if (exists) {
          showToast('Хадгалсан жагсаалтаас хаслаа.', 'info');
          return prev.filter((id) => id !== articleId);
        }
        showToast('Энэ хөтөч дээр хадгаллаа (Бүртгэл шаардахгүй).', 'success');
        return [...prev, articleId];
      });
    },
    [showToast]
  );

  const addComment = useCallback(
    async (articleId: string, content: string, authorName?: string): Promise<boolean> => {
      const trimmed = content.trim();
      if (trimmed.length < 3) {
        showToast('Сэтгэгдэл дор хаяж 3 тэмдэгт байх ёстой.', 'error');
        return false;
      }
      try {
        const res = await fetch(`/api/public/articles/${encodeURIComponent(articleId)}/comments`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: trimmed, authorName: authorName?.trim() || '' }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Сэтгэгдэл илгээхэд алдаа гарлаа.', 'error');
          return false;
        }
        setComments((prev) => [data.comment, ...prev]);
        if (typeof data.commentCount === 'number') {
          setArticles((prev) =>
            prev.map((a) => (a.id === articleId ? { ...a, commentCount: data.commentCount } : a))
          );
        }
        showToast('Таны сэтгэгдэл амжилттай нийтлэгдлээ.', 'success');
        return true;
      } catch {
        showToast('Сэтгэгдэл илгээх үед сүлжээний алдаа гарлаа.', 'error');
        return false;
      }
    },
    [showToast]
  );

  const addReply = useCallback(
    async (commentId: string, content: string, authorName?: string): Promise<boolean> => {
      const trimmed = content.trim();
      if (trimmed.length < 2) {
        showToast('Хариу сэтгэгдэл дор хаяж 2 тэмдэгт байх ёстой.', 'error');
        return false;
      }
      try {
        const res = await fetch(`/api/public/comments/${encodeURIComponent(commentId)}/replies`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ content: trimmed, authorName: authorName?.trim() || '' }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Хариу илгээхэд алдаа гарлаа.', 'error');
          return false;
        }
        const updatedComment = data.comment as CommentItem;
        setComments((prev) =>
          prev.map((c) => (c.id === commentId ? updatedComment : c))
        );
        if (typeof data.commentCount === 'number') {
          setArticles((prev) =>
            prev.map((a) =>
              a.id === updatedComment.articleId ? { ...a, commentCount: data.commentCount } : a
            )
          );
        }
        showToast('Хариу сэтгэгдэл нэмэгдлээ.', 'success');
        return true;
      } catch {
        showToast('Хариу илгээх үед алдаа гарлаа.', 'error');
        return false;
      }
    },
    [showToast]
  );

  const toggleCommentLike = useCallback(
    (commentId: string) => {
      const exists = likedCommentIds.includes(commentId);
      const nextLiked = exists
        ? likedCommentIds.filter((id) => id !== commentId)
        : [...likedCommentIds, commentId];
      setLikedCommentIds(nextLiked);

      void fetch(`/api/public/comments/${encodeURIComponent(commentId)}/like`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: exists ? 'unlike' : 'like' }),
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.likes === 'number') {
            setComments((prev) =>
              prev.map((c) => {
                if (c.id === commentId) return { ...c, likes: data.likes };
                return {
                  ...c,
                  replies: c.replies.map((r) =>
                    r.id === commentId ? { ...r, likes: data.likes } : r
                  ),
                };
              })
            );
          }
        })
        .catch(() => {});
    },
    [likedCommentIds]
  );

  const toggleFollowTopic = useCallback(
    (slug: string) => {
      setFollowedTopics((prev) => {
        const exists = prev.includes(slug);
        if (exists) {
          showToast('Сэдвийг дагахаа болилоо.', 'info');
          return prev.filter((s) => s !== slug);
        }
        showToast('Сэдвийг таны сонирхолд нэмлээ.', 'success');
        return [...prev, slug];
      });
    },
    [showToast]
  );

  const toggleFollowCategory = useCallback((slug: CategorySlug) => {
    setFollowedCategories((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }, []);

  const resetPreferences = useCallback(() => {
    setFollowedTopics([]);
    setFollowedCategories([]);
    showToast('Таны хөтөч дээрх сонирхлын тохиргоо шинэчлэгдлээ.', 'info');
  }, [showToast]);

  const addRecentSearch = useCallback((query: string) => {
    const clean = query.trim();
    if (!clean) return;
    setRecentSearches((prev) => [clean, ...prev.filter((item) => item !== clean)].slice(0, 6));
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

  // Admin CRUD actions backed by Express API
  const saveArticle = useCallback(
    async (article: Article, isNew: boolean): Promise<boolean> => {
      const url = isNew
        ? '/api/admin/articles'
        : `/api/admin/articles/${encodeURIComponent(article.id)}`;
      const res = await adminFetch(url, {
        method: isNew ? 'POST' : 'PUT',
        body: JSON.stringify(article),
      });
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Нийтлэл хадгалахад алдаа гарлаа.', 'error');
        return false;
      }
      const saved = data.article as Article;
      setAdminArticles((prev) => {
        const exists = prev.some((a) => a.id === saved.id);
        return exists ? prev.map((a) => (a.id === saved.id ? saved : a)) : [saved, ...prev];
      });
      await loadPublicBootstrap();
      showToast('Нийтлэл амжилттай хадгалагдлаа.', 'success');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const updateArticleMetricsOverride = useCallback(
    async (articleId: string, overrides: ArticleMetricsOverrideInput): Promise<boolean> => {
      const res = await adminFetch(`/api/admin/articles/${encodeURIComponent(articleId)}/metrics`, {
        method: 'PATCH',
        body: JSON.stringify(overrides),
      });
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Харагдах тоо шинэчлэхэд алдаа гарлаа.', 'error');
        return false;
      }
      const saved = data.article as Article;
      setAdminArticles((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
      await loadPublicBootstrap();
      showToast('Харагдах статистикийн тохиргоо хадгалагдлаа.', 'success');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const deleteArticle = useCallback(
    async (articleId: string): Promise<boolean> => {
      const res = await adminFetch(`/api/admin/articles/${encodeURIComponent(articleId)}`, {
        method: 'DELETE',
      });
      if (!res) return false;
      if (!res.ok) {
        const data = await res.json();
        showToast(data.error || 'Устгах үед алдаа гарлаа.', 'error');
        return false;
      }
      setAdminArticles((prev) => prev.filter((a) => a.id !== articleId));
      await loadPublicBootstrap();
      showToast('Нийтлэл бүрмөсөн устгагдлаа.', 'info');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const updateArticleStatus = useCallback(
    async (articleId: string, status: Article['status']): Promise<boolean> => {
      const res = await adminFetch(`/api/admin/articles/${encodeURIComponent(articleId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Төлөв шинэчлэхэд алдаа гарлаа.', 'error');
        return false;
      }
      const saved = data.article as Article;
      setAdminArticles((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
      await loadPublicBootstrap();
      showToast('Нийтлэлийн төлөв шинэчлэгдлээ.', 'success');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const toggleArticleBreaking = useCallback(
    async (articleId: string): Promise<boolean> => {
      const res = await adminFetch(`/api/admin/articles/${encodeURIComponent(articleId)}/breaking`, {
        method: 'PATCH',
      });
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Алдаа гарлаа.', 'error');
        return false;
      }
      const saved = data.article as Article;
      setAdminArticles((prev) => prev.map((a) => (a.id === saved.id ? saved : a)));
      await loadPublicBootstrap();
      showToast('Шуурхай мэдээний төлөв өөрчлөгдлөө.', 'info');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const saveSource = useCallback(
    async (source: SourcePublication, isNew: boolean): Promise<boolean> => {
      const url = isNew
        ? '/api/admin/sources'
        : `/api/admin/sources/${encodeURIComponent(source.id)}`;
      const res = await adminFetch(url, {
        method: isNew ? 'POST' : 'PUT',
        body: JSON.stringify(source),
      });
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Эх сурвалж хадгалахад алдаа гарлаа.', 'error');
        return false;
      }
      const saved = data.source as SourcePublication;
      setAdminSources((prev) => {
        const exists = prev.some((s) => s.id === saved.id);
        return exists ? prev.map((s) => (s.id === saved.id ? saved : s)) : [saved, ...prev];
      });
      await loadPublicBootstrap();
      showToast('Эх сурвалжийн мэдээлэл хадгалагдлаа.', 'success');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const deleteSource = useCallback(
    async (sourceId: string): Promise<boolean> => {
      const res = await adminFetch(`/api/admin/sources/${encodeURIComponent(sourceId)}`, {
        method: 'DELETE',
      });
      if (!res) return false;
      if (!res.ok) {
        showToast('Устгах үед алдаа гарлаа.', 'error');
        return false;
      }
      setAdminSources((prev) => prev.filter((s) => s.id !== sourceId));
      await loadPublicBootstrap();
      showToast('Эх сурвалж устгагдлаа.', 'info');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const moderateComment = useCallback(
    async (commentId: string, status: 'approved' | 'hidden'): Promise<boolean> => {
      const res = await adminFetch(`/api/admin/comments/${encodeURIComponent(commentId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Алдаа гарлаа.', 'error');
        return false;
      }
      const updated = data.comment as CommentItem;
      setAdminComments((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      await loadPublicBootstrap();
      showToast(
        status === 'approved' ? 'Сэтгэгдлийг зөвшөөрлөө.' : 'Сэтгэгдлийг нуулаа.',
        'info'
      );
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const deleteComment = useCallback(
    async (commentId: string): Promise<boolean> => {
      const res = await adminFetch(`/api/admin/comments/${encodeURIComponent(commentId)}`, {
        method: 'DELETE',
      });
      if (!res) return false;
      if (!res.ok) {
        showToast('Сэтгэгдэл устгах үед алдаа гарлаа.', 'error');
        return false;
      }
      setAdminComments((prev) => prev.filter((c) => c.id !== commentId));
      await loadPublicBootstrap();
      showToast('Сэтгэгдлийг устгалаа.', 'info');
      return true;
    },
    [adminFetch, loadPublicBootstrap, showToast]
  );

  const updateSiteSettings = useCallback(
    async (partial: Partial<SiteSettings>): Promise<boolean> => {
      const res = await adminFetch('/api/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify(partial),
      });
      if (!res) return false;
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Тохиргоо хадгалахад алдаа гарлаа.', 'error');
        return false;
      }
      setSiteSettings(data.siteSettings);
      showToast('Платформын тохиргоо хадгалагдлаа.', 'success');
      return true;
    },
    [adminFetch, showToast]
  );

  const uploadArticleImage = useCallback(
    (file: File, onProgress?: (percent: number) => void): Promise<UploadArticleImageResult> => {
      if (!adminToken) {
        const error = 'Админ эрхээр нэвтрэх шаардлагатай.';
        showToast(error, 'error');
        return Promise.resolve({ ok: false, error });
      }

      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      const mimeType =
        file.type && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type.toLowerCase())
          ? file.type.toLowerCase()
          : ext === 'png'
            ? 'image/png'
            : ext === 'webp'
              ? 'image/webp'
              : ext === 'jpg' || ext === 'jpeg'
                ? 'image/jpeg'
                : file.type || 'application/octet-stream';

      return new Promise((resolve) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/admin/uploads/article-image');
        xhr.setRequestHeader('Authorization', `Bearer ${adminToken}`);
        xhr.setRequestHeader('Content-Type', mimeType);

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable && event.total > 0) {
            const pct = Math.min(99, Math.max(1, Math.round((event.loaded / event.total) * 100)));
            onProgress?.(pct);
          }
        };

        xhr.onload = () => {
          if (xhr.status === 401) {
            clearAdminSession();
            const error = 'Нэвтрэх хугацаа дууссан тул дахин нэвтэрнэ үү.';
            showToast(error, 'error');
            resolve({ ok: false, error });
            return;
          }

          let parsed: { url?: string; storageProvider?: string; error?: string } = {};
          try {
            parsed = JSON.parse(xhr.responseText || '{}');
          } catch {
            parsed = {};
          }

          if (xhr.status >= 200 && xhr.status < 300 && parsed.url) {
            onProgress?.(100);
            showToast('Зураг амжилттай байршуулагдлаа.', 'success');
            resolve({
              ok: true,
              url: parsed.url,
              storageProvider:
                parsed.storageProvider === 'supabase-storage' ? 'supabase-storage' : 'local-uploads',
            });
            return;
          }

          const error = parsed.error || 'Зураг байршуулах үед алдаа гарлаа.';
          showToast(error, 'error');
          resolve({ ok: false, error });
        };

        xhr.onerror = () => {
          const error = 'Сүлжээний алдаа: зураг байршуулж чадсангүй.';
          showToast(error, 'error');
          resolve({ ok: false, error });
        };

        xhr.onabort = () => {
          resolve({ ok: false, error: 'Зураг байршуулалт цуцлагдлаа.' });
        };

        xhr.send(file);
      });
    },
    [adminToken, clearAdminSession, showToast]
  );

  const deleteUploadedArticleImage = useCallback(
    async (url: string): Promise<boolean> => {
      if (!url) return false;
      const res = await adminFetch('/api/admin/uploads/article-image', {
        method: 'DELETE',
        body: JSON.stringify({ url }),
      });
      if (!res) return false;
      return res.ok;
    },
    [adminFetch]
  );

  const resetDemoDatabase = useCallback(async (): Promise<boolean> => {
    const res = await adminFetch('/api/admin/reset-demo', { method: 'POST' });
    if (!res) return false;
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Өгөгдөл сэргээхэд алдаа гарлаа.', 'error');
      return false;
    }
    setAdminArticles(data.articles ?? []);
    setAdminSources(data.sources ?? []);
    setAdminComments(data.comments ?? []);
    setAdminTopics(data.topics ?? []);
    setAdminCoverageEvents(data.coverageEvents ?? []);
    setAdminBlindspots(data.blindspots ?? []);
    setAdminDigestItems(data.digestItems ?? []);
    setAdminTotalSiteViews(data.totalSiteViews ?? 0);
    setAdminAnalytics(data.analytics ?? null);
    setAdminSystemStatus(data.systemStatus ?? null);
    setSiteSettings(data.siteSettings ?? DEFAULT_SETTINGS);
    await loadPublicBootstrap();
    showToast('Анхны жишээ өгөгдөл сэргээгдлээ.', 'info');
    return true;
  }, [adminFetch, loadPublicBootstrap, showToast]);

  const importEditorialBundle = useCallback(
    async (rawPayload: unknown): Promise<ImportEditorialBundleResponse> => {
      try {
        const res = await adminFetch('/api/admin/import', {
          method: 'POST',
          body: JSON.stringify(rawPayload),
        });
        if (!res) {
          return {
            ok: false,
            error: 'Админ сесси баталгаажаагүй эсвэл хугацаа дууссан байна. Дахин нэвтэрнэ үү.',
          };
        }

        let data: ImportEditorialBundleResponse = { ok: false };
        try {
          data = (await res.json()) as ImportEditorialBundleResponse;
        } catch {
          data = { ok: false, error: `Серверээс хүчингүй хариу ирлээ (HTTP ${res.status}).` };
        }

        if (!res.ok || !data.ok) {
          const errorMsg = data.error || `Импорт амжилтгүй боллоо (HTTP ${res.status}).`;
          showToast(errorMsg, 'error');
          return {
            ok: false,
            error: errorMsg,
            details: Array.isArray(data.details) ? data.details : undefined,
          };
        }

        await Promise.all([refreshAdminDashboard(), loadPublicBootstrap()]);
        showToast('Редакцийн JSON багц серверт амжилттай импортлогдлоо.', 'success');
        return {
          ok: true,
          storageMode: data.storageMode,
          summary: data.summary,
        };
      } catch (err) {
        const msg =
          err instanceof Error
            ? `Сүлжээний алдаа: ${err.message}`
            : 'Сервертэй холбогдох үед алдаа гарлаа.';
        showToast(msg, 'error');
        return { ok: false, error: msg };
      }
    },
    [adminFetch, loadPublicBootstrap, refreshAdminDashboard, showToast]
  );

  const publishedArticles = useMemo(
    () => articles.filter((a) => a.status === 'published'),
    [articles]
  );

  const activeSources = useMemo(
    () => sources.filter((s) => s.status === 'active'),
    [sources]
  );

  const isAdminAuthenticated = Boolean(adminToken && adminAuthStatus?.authenticated);

  const value: NewsStoreContextValue = {
    articles,
    publishedArticles,
    sources,
    activeSources,
    comments,
    topics,
    coverageEvents,
    blindspots,
    digestItems,
    siteSettings,
    isPublicLoading,
    publicError,
    retryPublicLoad: loadPublicBootstrap,
    likedArticleIds,
    likedCommentIds,
    bookmarkedArticleIds,
    followedTopics,
    followedCategories,
    recentSearches,
    toasts,
    adminAuthStatus,
    isAdminAuthenticated,
    adminAuthLoading,
    adminArticles,
    adminSources,
    adminComments,
    adminTopics,
    adminCoverageEvents,
    adminBlindspots,
    adminDigestItems,
    adminTotalSiteViews,
    adminAnalytics,
    adminSystemStatus,
    showToast,
    dismissToast,
    recordArticleView,
    toggleArticleLike,
    toggleBookmark,
    addComment,
    addReply,
    toggleCommentLike,
    toggleFollowTopic,
    toggleFollowCategory,
    resetPreferences,
    addRecentSearch,
    clearRecentSearches,
    checkAdminAuthStatus,
    setupAdmin,
    loginAdmin,
    logoutAdmin,
    refreshAdminDashboard,
    saveArticle,
    updateArticleMetricsOverride,
    deleteArticle,
    updateArticleStatus,
    toggleArticleBreaking,
    saveSource,
    deleteSource,
    moderateComment,
    deleteComment,
    updateSiteSettings,
    resetDemoDatabase,
    uploadArticleImage,
    deleteUploadedArticleImage,
    importEditorialBundle,
  };

  return <NewsStoreContext.Provider value={value}>{children}</NewsStoreContext.Provider>;
};

export function useNewsStore(): NewsStoreContextValue {
  const ctx = useContext(NewsStoreContext);
  if (!ctx) {
    throw new Error('useNewsStore must be used inside NewsStoreProvider');
  }
  return ctx;
}
