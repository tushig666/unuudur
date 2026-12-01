export type CategorySlug =
  | 'mongolia'
  | 'world'
  | 'politics'
  | 'economy'
  | 'business'
  | 'technology'
  | 'society'
  | 'science'
  | 'sports'
  | 'culture'
  | 'hov-jiv';

export interface CategoryMeta {
  slug: CategorySlug;
  label: string;
  description: string;
}

export type PoliticalLean = 'left' | 'center-left' | 'center' | 'center-right' | 'right';

export interface SourcePublication {
  id: string;
  name: string;
  shortCode: string;
  country: 'Монгол' | 'Олон улс';
  countryDetail: string;
  description: string;
  ownershipDemo: string;
  factualityDemoScore: number; // Illustrative benchmark score 0-100
  lean: PoliticalLean;
  leanPosition: number; // -100 (Зүүн) to +100 (Баруун)
  leanLabel: string;
  articleCount: number;
  categories: CategorySlug[];
  website: string;
  status: 'active' | 'inactive';
  foundedYear: string;
  methodologyNote: string;
}

export interface RelatedSourceCoverage {
  sourceId: string;
  headline: string;
  summary: string;
  publishedAt: string;
  url: string;
}

export interface ArticleSection {
  type: 'paragraph' | 'heading' | 'quote' | 'image';
  content: string;
  caption?: string;
  author?: string;
}

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  summary: string;
  content: string[];
  structuredBody?: ArticleSection[];
  category: CategorySlug;
  author: string;
  sourceId: string;
  sourceName: string;
  image: string;
  imageCaption?: string;
  publishedAt: string;
  updatedAt: string;
  readTimeMinutes: number;
  tags: string[];
  topicSlugs: string[];
  eventId?: string;
  /** Real server-recorded views count (never overwritten by display overrides) */
  views: number;
  /** Real server-recorded likes count (never overwritten by display overrides) */
  likes: number;
  /** Optional admin-configured public display override for views */
  displayViewsOverride?: number | null;
  /** Optional admin-configured public display override for likes */
  displayLikesOverride?: number | null;
  /** Optional admin-configured public display override for comments count */
  displayCommentsOverride?: number | null;
  /** Server-resolved displayed comment count provided to public routes */
  commentCount?: number;
  isBreaking: boolean;
  isTrending: boolean;
  isHeroFeatured?: boolean;
  status: 'published' | 'draft' | 'unpublished';
  relatedSources: RelatedSourceCoverage[];
}

export interface CommentReply {
  id: string;
  authorName: string;
  isAnonymous: boolean;
  content: string;
  createdAt: string;
  likes: number;
}

export interface CommentItem {
  id: string;
  articleId: string;
  authorName: string;
  isAnonymous: boolean;
  content: string;
  createdAt: string;
  likes: number;
  status: 'approved' | 'hidden';
  replies: CommentReply[];
}

export interface TrendingTopic {
  slug: string;
  title: string;
  description: string;
  category: CategorySlug;
  articleCount: number;
  growthPercent: number;
  trendSeries: { day: string; mentions: number }[];
}

export interface CoverageTimelinePoint {
  time: string;
  mongolianOutlets: number;
  internationalOutlets: number;
}

export interface CoverageEvent {
  id: string;
  title: string;
  summary: string;
  category: CategorySlug;
  updatedAt: string;
  totalArticles: number;
  publicationCount: number;
  distribution: {
    left: number;
    center: number;
    right: number;
  };
  timeline: CoverageTimelinePoint[];
  coverages: RelatedSourceCoverage[];
  primaryArticleId: string;
}

export interface BlindspotEvent {
  id: string;
  title: string;
  summary: string;
  category: CategorySlug;
  blindspotType: 'domestic-focus' | 'international-focus' | 'niche-focus';
  blindspotLabel: string;
  publicationCount: number;
  totalTrackedOutlets: number;
  coverageSharePercent: number;
  distribution: {
    mongolian: number;
    international: number;
    independent: number;
  };
  publishedWindow: string;
  timeline: { time: string; count: number }[];
  relatedArticles: {
    sourceId: string;
    sourceName: string;
    headline: string;
    publishedAt: string;
    articleId?: string;
  }[];
  primaryArticleId: string;
}

export interface DailyDigestItem {
  id: string;
  order: number;
  section: 'Гол үйл явдал' | 'Дотоод мэдээ' | 'Дэлхий дахин' | 'Эдийн засаг' | 'Технологи';
  title: string;
  summary: string;
  keyTakeaway: string;
  articleId: string;
  sourceCount: number;
  publishedAt: string;
}

export interface SiteSettings {
  breakingTickerEnabled: boolean;
  allowAnonymousComments: boolean;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export interface AdminAuthStatus {
  configured: boolean;
  mode: 'setup_required' | 'login';
  authenticated: boolean;
  adminEmail?: string;
  authSource?: 'env' | 'database';
}

export interface SystemStatus {
  storageMode: 'local-json' | 'supabase-configured' | 'supabase-postgresql' | 'unconfigured-production';
  supabaseConfigured: boolean;
  supabaseUrlPresent: boolean;
  supabaseServiceRolePresent: boolean;
  databaseFile: string;
}

export interface ImportEntityCounts {
  created: number;
  updated: number;
  skipped: number;
}

export interface ImportBundleSummary {
  sources: ImportEntityCounts;
  topics: ImportEntityCounts;
  articles: ImportEntityCounts;
  coverageEvents: ImportEntityCounts;
  blindspots: ImportEntityCounts;
  digestItems: ImportEntityCounts;
}

export interface ImportBundlePayload {
  sources: SourcePublication[];
  topics: TrendingTopic[];
  articles: Article[];
  coverageEvents: CoverageEvent[];
  blindspots: BlindspotEvent[];
  digestItems: DailyDigestItem[];
}

export interface ImportEditorialBundleResponse {
  ok: boolean;
  storageMode?: SystemStatus['storageMode'];
  summary?: ImportBundleSummary;
  error?: string;
  details?: string[];
}
