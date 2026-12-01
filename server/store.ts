import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  Article,
  ArticleSection,
  BlindspotEvent,
  CategorySlug,
  CommentItem,
  CommentReply,
  CoverageEvent,
  DailyDigestItem,
  PoliticalLean,
  RelatedSourceCoverage,
  SiteSettings,
  SourcePublication,
  SystemStatus,
  TrendingTopic,
} from '../src/types/index.ts';
import { getRealCommentsCount } from '../src/utils/format.ts';
import type { AdminCredentialRecord } from './auth.ts';
import {
  ConfigurationError,
  getSupabaseAdminClient,
  isProductionRuntime,
  isSupabaseConfigured,
} from './config.ts';

export interface TrafficPoint {
  label: string;
  views: number;
  sessions: number;
}

export interface AnalyticsBenchmarkData {
  dailyTraffic: TrafficPoint[];
  weeklyTraffic: TrafficPoint[];
  monthlyTraffic: TrafficPoint[];
}

export interface DatabaseState {
  adminAuth: AdminCredentialRecord | null;
  articles: Article[];
  sources: SourcePublication[];
  comments: CommentItem[];
  topics: TrendingTopic[];
  coverageEvents: CoverageEvent[];
  blindspots: BlindspotEvent[];
  digestItems: DailyDigestItem[];
  siteSettings: SiteSettings;
  totalSiteViews: number;
  analytics: AnalyticsBenchmarkData;
}

export interface ImportBundleInput {
  sources?: SourcePublication[];
  topics?: TrendingTopic[];
  articles?: Article[];
  coverageEvents?: CoverageEvent[];
  blindspots?: BlindspotEvent[];
  digestItems?: DailyDigestItem[];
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

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  breakingTickerEnabled: true,
  allowAnonymousComments: true,
};

export const DEFAULT_ANALYTICS: AnalyticsBenchmarkData = {
  dailyTraffic: [
    { label: '11.24', views: 14200, sessions: 9400 },
    { label: '11.25', views: 16800, sessions: 11200 },
    { label: '11.26', views: 15900, sessions: 10500 },
    { label: '11.27', views: 19400, sessions: 13100 },
    { label: '11.28', views: 22100, sessions: 14800 },
    { label: '11.29', views: 24900, sessions: 16700 },
    { label: '11.30', views: 28400, sessions: 19100 },
  ],
  weeklyTraffic: [
    { label: '7 хоног 1', views: 94000, sessions: 62000 },
    { label: '7 хоног 2', views: 112000, sessions: 75000 },
    { label: '7 хоног 3', views: 128500, sessions: 86400 },
    { label: '7 хоног 4', views: 141700, sessions: 94800 },
  ],
  monthlyTraffic: [
    { label: '7-р сар', views: 310000, sessions: 205000 },
    { label: '8-р сар', views: 342000, sessions: 228000 },
    { label: '9-р сар', views: 389000, sessions: 259000 },
    { label: '10-р сар', views: 425000, sessions: 284000 },
    { label: '11-р сар', views: 476200, sessions: 318000 },
  ],
};

const DEFAULT_SOURCE: SourcePublication = {
  id: 'unuudur',
  name: 'ӨНӨӨДӨР.',
  shortCode: 'ӨН',
  country: 'Монгол',
  countryDetail: 'Монгол Улс · Улаанбаатар',
  description: 'Бие даасан дижитал редакци болон олон эх сурвалжийн харьцуулалт.',
  ownershipDemo: 'Бие даасан редакци',
  factualityDemoScore: 92,
  lean: 'center',
  leanPosition: 0,
  leanLabel: 'Төв (Жишээ)',
  articleCount: 0,
  categories: ['mongolia', 'politics', 'economy', 'technology', 'society'],
  website: 'https://unuudur.mn',
  status: 'active',
  foundedYear: '2026',
  methodologyNote: 'Редакцийн шинжилгээний үзүүлэлт.',
};

const STORE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(STORE_DIR, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'unuudur-db.json');

type PersistenceBackend = 'supabase' | 'local-json';

function resolveBackend(): PersistenceBackend {
  if (isSupabaseConfigured()) {
    return 'supabase';
  }
  if (isProductionRuntime()) {
    throw new ConfigurationError(
      'Production орчинд Supabase өгөгдлийн сан тохируулагдаагүй байна. SUPABASE_URL болон SUPABASE_SERVICE_ROLE_KEY орчны хувьсагчийг шалгана уу.',
      'SUPABASE_NOT_CONFIGURED'
    );
  }
  return 'local-json';
}

export function getSystemStatus(): SystemStatus {
  const supabaseUrl = process.env.SUPABASE_URL?.trim() ?? '';
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  const supabaseConfigured = Boolean(supabaseUrl && supabaseServiceKey);
  const inProd = isProductionRuntime();

  return {
    storageMode: supabaseConfigured
      ? 'supabase-postgresql'
      : inProd
        ? 'unconfigured-production'
        : 'local-json',
    supabaseConfigured,
    supabaseUrlPresent: Boolean(supabaseUrl),
    supabaseServiceRolePresent: Boolean(supabaseServiceKey),
    databaseFile: supabaseConfigured
      ? 'Supabase PostgreSQL (public.*)'
      : inProd
        ? 'UNCONFIGURED (Production requires Supabase)'
        : 'data/unuudur-db.json (Local Dev Fallback)',
  };
}

// ============================================================================
// PUBLIC SANITIZATION HELPER
// ============================================================================

export function sanitizePublicArticle(article: Article, approvedComments: CommentItem[]): Article {
  const realCommentCount = getRealCommentsCount(article.id, approvedComments);
  const publicViews =
    typeof article.displayViewsOverride === 'number' ? article.displayViewsOverride : article.views;
  const publicLikes =
    typeof article.displayLikesOverride === 'number' ? article.displayLikesOverride : article.likes;
  const publicComments =
    typeof article.displayCommentsOverride === 'number'
      ? article.displayCommentsOverride
      : realCommentCount;

  const {
    displayViewsOverride: _dv,
    displayLikesOverride: _dl,
    displayCommentsOverride: _dc,
    ...publicFields
  } = article;

  return {
    ...publicFields,
    views: publicViews,
    likes: publicLikes,
    commentCount: publicComments,
  };
}

// ============================================================================
// LOCAL DEVELOPMENT JSON STORE (Strictly disallowed in production)
// ============================================================================

let cachedLocalState: DatabaseState | null = null;

function createEmptyInitialState(): DatabaseState {
  return {
    adminAuth: null,
    articles: [],
    sources: [{ ...DEFAULT_SOURCE }],
    comments: [],
    topics: [],
    coverageEvents: [],
    blindspots: [],
    digestItems: [],
    siteSettings: { ...DEFAULT_SITE_SETTINGS },
    totalSiteViews: 0,
    analytics: structuredClone(DEFAULT_ANALYTICS),
  };
}

function normalizeLoadedState(raw: Partial<DatabaseState>): DatabaseState {
  const initial = createEmptyInitialState();
  const articles = Array.isArray(raw.articles)
    ? raw.articles.map((a) => ({
        ...a,
        views: typeof a.views === 'number' && a.views >= 0 ? Math.floor(a.views) : 0,
        likes: typeof a.likes === 'number' && a.likes >= 0 ? Math.floor(a.likes) : 0,
        displayViewsOverride:
          typeof a.displayViewsOverride === 'number' && a.displayViewsOverride >= 0
            ? Math.floor(a.displayViewsOverride)
            : null,
        displayLikesOverride:
          typeof a.displayLikesOverride === 'number' && a.displayLikesOverride >= 0
            ? Math.floor(a.displayLikesOverride)
            : null,
        displayCommentsOverride:
          typeof a.displayCommentsOverride === 'number' && a.displayCommentsOverride >= 0
            ? Math.floor(a.displayCommentsOverride)
            : null,
      }))
    : initial.articles;

  return {
    adminAuth: raw.adminAuth ?? null,
    articles,
    sources: Array.isArray(raw.sources) && raw.sources.length > 0 ? raw.sources : initial.sources,
    comments: Array.isArray(raw.comments) ? raw.comments : initial.comments,
    topics: Array.isArray(raw.topics) ? raw.topics : initial.topics,
    coverageEvents: Array.isArray(raw.coverageEvents) ? raw.coverageEvents : initial.coverageEvents,
    blindspots: Array.isArray(raw.blindspots) ? raw.blindspots : initial.blindspots,
    digestItems: Array.isArray(raw.digestItems) ? raw.digestItems : initial.digestItems,
    siteSettings: raw.siteSettings ? { ...DEFAULT_SITE_SETTINGS, ...raw.siteSettings } : initial.siteSettings,
    totalSiteViews:
      typeof raw.totalSiteViews === 'number'
        ? raw.totalSiteViews
        : articles.reduce((sum, a) => sum + a.views, 0),
    analytics: raw.analytics ?? initial.analytics,
  };
}

function getLocalDbState(): DatabaseState {
  if (isProductionRuntime()) {
    throw new ConfigurationError(
      'Production орчинд локал JSON хадгалалт ашиглах боломжгүй.',
      'LOCAL_STORAGE_FORBIDDEN_IN_PRODUCTION'
    );
  }
  if (cachedLocalState) return cachedLocalState;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(content) as Partial<DatabaseState>;
      cachedLocalState = normalizeLoadedState(parsed);
      return cachedLocalState;
    }
  } catch (err) {
    console.error('Failed to load local dev DB file, initializing fallback state:', err);
  }

  cachedLocalState = createEmptyInitialState();
  saveLocalDbState(cachedLocalState);
  return cachedLocalState;
}

function saveLocalDbState(state: DatabaseState): void {
  if (isProductionRuntime()) {
    throw new ConfigurationError(
      'Production орчинд локал JSON хадгалалт руу бичих хориотой.',
      'LOCAL_STORAGE_FORBIDDEN_IN_PRODUCTION'
    );
  }
  cachedLocalState = state;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

// ============================================================================
// SUPABASE ROW MAPPERS
// ============================================================================

function mapSourceRow(row: Record<string, unknown>): SourcePublication {
  return {
    id: String(row.id),
    name: String(row.name ?? ''),
    shortCode: String(row.short_code ?? 'ЭХ'),
    country: row.country === 'Олон улс' ? 'Олон улс' : 'Монгол',
    countryDetail: String(row.country_detail ?? ''),
    description: String(row.description ?? ''),
    ownershipDemo: String(row.ownership_demo ?? ''),
    factualityDemoScore: Number(row.factuality_demo_score ?? 80),
    lean: (row.lean as PoliticalLean) ?? 'center',
    leanPosition: Number(row.lean_position ?? 0),
    leanLabel: String(row.lean_label ?? 'Төв'),
    articleCount: Number(row.article_count ?? 0),
    categories: Array.isArray(row.categories) ? (row.categories as CategorySlug[]) : [],
    website: String(row.website ?? ''),
    status: row.status === 'inactive' ? 'inactive' : 'active',
    foundedYear: String(row.founded_year ?? '2026'),
    methodologyNote: String(row.methodology_note ?? ''),
  };
}

function sourceToRow(src: SourcePublication): Record<string, unknown> {
  return {
    id: src.id,
    name: src.name,
    short_code: src.shortCode,
    country: src.country,
    country_detail: src.countryDetail,
    description: src.description,
    ownership_demo: src.ownershipDemo,
    factuality_demo_score: src.factualityDemoScore,
    lean: src.lean,
    lean_position: src.leanPosition,
    lean_label: src.leanLabel,
    article_count: src.articleCount,
    categories: src.categories,
    website: src.website,
    status: src.status,
    founded_year: src.foundedYear,
    methodology_note: src.methodologyNote,
    updated_at: new Date().toISOString(),
  };
}

function mapArticleRow(row: Record<string, unknown>): Article {
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    subtitle: String(row.subtitle ?? ''),
    summary: String(row.summary ?? ''),
    content: Array.isArray(row.content) ? (row.content as string[]) : [],
    structuredBody: Array.isArray(row.structured_body)
      ? (row.structured_body as ArticleSection[])
      : undefined,
    category: (row.category as CategorySlug) ?? 'mongolia',
    author: String(row.author ?? 'Редакцийн баг'),
    sourceId: String(row.source_id ?? 'unuudur'),
    sourceName: String(row.source_name ?? 'ӨНӨӨДӨР.'),
    image: String(row.image ?? ''),
    imageCaption: typeof row.image_caption === 'string' && row.image_caption ? row.image_caption : undefined,
    publishedAt: row.published_at ? new Date(String(row.published_at)).toISOString() : new Date().toISOString(),
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
    readTimeMinutes: Number(row.read_time_minutes ?? 4),
    tags: Array.isArray(row.tags) ? (row.tags as string[]) : [],
    topicSlugs: Array.isArray(row.topic_slugs) ? (row.topic_slugs as string[]) : [],
    eventId: typeof row.event_id === 'string' && row.event_id ? row.event_id : undefined,
    views: Math.max(0, Number(row.real_views ?? 0)),
    likes: Math.max(0, Number(row.real_likes ?? 0)),
    displayViewsOverride:
      typeof row.display_views_override === 'number' ? row.display_views_override : null,
    displayLikesOverride:
      typeof row.display_likes_override === 'number' ? row.display_likes_override : null,
    displayCommentsOverride:
      typeof row.display_comments_override === 'number' ? row.display_comments_override : null,
    isBreaking: Boolean(row.is_breaking),
    isTrending: Boolean(row.is_trending),
    isHeroFeatured: Boolean(row.is_hero_featured),
    status: (row.status as Article['status']) ?? 'draft',
    relatedSources: Array.isArray(row.related_sources)
      ? (row.related_sources as RelatedSourceCoverage[])
      : [],
  };
}

function mapTopicRow(row: Record<string, unknown>): TrendingTopic {
  return {
    slug: String(row.slug),
    title: String(row.title ?? ''),
    description: String(row.description ?? ''),
    category: (row.category as CategorySlug) ?? 'mongolia',
    articleCount: Number(row.article_count ?? 0),
    growthPercent: Number(row.growth_percent ?? 0),
    trendSeries: Array.isArray(row.trend_series)
      ? (row.trend_series as TrendingTopic['trendSeries'])
      : [],
  };
}

function mapCoverageEventRow(row: Record<string, unknown>): CoverageEvent {
  const dist = (row.distribution as CoverageEvent['distribution']) || { left: 33, center: 34, right: 33 };
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    summary: String(row.summary ?? ''),
    category: (row.category as CategorySlug) ?? 'mongolia',
    updatedAt: row.updated_at ? new Date(String(row.updated_at)).toISOString() : new Date().toISOString(),
    totalArticles: Number(row.total_articles ?? 0),
    publicationCount: Number(row.publication_count ?? 0),
    distribution: {
      left: Number(dist.left ?? 0),
      center: Number(dist.center ?? 0),
      right: Number(dist.right ?? 0),
    },
    timeline: Array.isArray(row.timeline) ? (row.timeline as CoverageEvent['timeline']) : [],
    coverages: Array.isArray(row.coverages) ? (row.coverages as RelatedSourceCoverage[]) : [],
    primaryArticleId: String(row.primary_article_id ?? ''),
  };
}

function mapBlindspotRow(row: Record<string, unknown>): BlindspotEvent {
  const dist = (row.distribution as BlindspotEvent['distribution']) || {
    mongolian: 0,
    international: 0,
    independent: 0,
  };
  return {
    id: String(row.id),
    title: String(row.title ?? ''),
    summary: String(row.summary ?? ''),
    category: (row.category as CategorySlug) ?? 'mongolia',
    blindspotType: (row.blindspot_type as BlindspotEvent['blindspotType']) ?? 'niche-focus',
    blindspotLabel: String(row.blindspot_label ?? ''),
    publicationCount: Number(row.publication_count ?? 0),
    totalTrackedOutlets: Number(row.total_tracked_outlets ?? 1),
    coverageSharePercent: Number(row.coverage_share_percent ?? 0),
    distribution: {
      mongolian: Number(dist.mongolian ?? 0),
      international: Number(dist.international ?? 0),
      independent: Number(dist.independent ?? 0),
    },
    publishedWindow: String(row.published_window ?? ''),
    timeline: Array.isArray(row.timeline) ? (row.timeline as BlindspotEvent['timeline']) : [],
    relatedArticles: Array.isArray(row.related_articles)
      ? (row.related_articles as BlindspotEvent['relatedArticles'])
      : [],
    primaryArticleId: String(row.primary_article_id ?? ''),
  };
}

function mapDigestItemRow(row: Record<string, unknown>): DailyDigestItem {
  return {
    id: String(row.id),
    order: Number(row.sort_order ?? 1),
    section: (row.section as DailyDigestItem['section']) ?? 'Гол үйл явдал',
    title: String(row.title ?? ''),
    summary: String(row.summary ?? ''),
    keyTakeaway: String(row.key_takeaway ?? ''),
    articleId: String(row.article_id ?? ''),
    sourceCount: Number(row.source_count ?? 1),
    publishedAt: row.published_at ? new Date(String(row.published_at)).toISOString() : new Date().toISOString(),
  };
}

function mapCommentsWithReplies(
  commentRows: Record<string, unknown>[],
  replyRows: Record<string, unknown>[]
): CommentItem[] {
  const repliesByComment = new Map<string, CommentReply[]>();
  for (const r of replyRows) {
    const commentId = String(r.comment_id);
    const list = repliesByComment.get(commentId) ?? [];
    list.push({
      id: String(r.id),
      authorName: String(r.author_name ?? 'Зочин уншигч'),
      isAnonymous: Boolean(r.is_anonymous),
      content: String(r.content ?? ''),
      createdAt: r.created_at ? new Date(String(r.created_at)).toISOString() : new Date().toISOString(),
      likes: Math.max(0, Number(r.likes ?? 0)),
    });
    repliesByComment.set(commentId, list);
  }

  return commentRows.map((c) => ({
    id: String(c.id),
    articleId: String(c.article_id),
    authorName: String(c.author_name ?? 'Зочин уншигч'),
    isAnonymous: Boolean(c.is_anonymous),
    content: String(c.content ?? ''),
    createdAt: c.created_at ? new Date(String(c.created_at)).toISOString() : new Date().toISOString(),
    likes: Math.max(0, Number(c.likes ?? 0)),
    status: c.status === 'hidden' ? 'hidden' : 'approved',
    replies: repliesByComment.get(String(c.id)) ?? [],
  }));
}

function resolveAnalyticsData(raw: unknown): AnalyticsBenchmarkData {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<AnalyticsBenchmarkData>;
    if (
      Array.isArray(obj.dailyTraffic) &&
      Array.isArray(obj.weeklyTraffic) &&
      Array.isArray(obj.monthlyTraffic)
    ) {
      return {
        dailyTraffic: obj.dailyTraffic,
        weeklyTraffic: obj.weeklyTraffic,
        monthlyTraffic: obj.monthlyTraffic,
      };
    }
  }
  return structuredClone(DEFAULT_ANALYTICS);
}

function assertNoSupabaseError(error: { message: string; code?: string } | null, context: string): void {
  if (!error) return;
  if (
    error.code === 'PGRST205' ||
    error.code === 'PGRST202' ||
    error.code === '42P01' ||
    error.code === '42703' ||
    error.code === '42883' ||
    /schema cache|does not exist/i.test(error.message)
  ) {
    throw new ConfigurationError(
      `Supabase өгөгдлийн сангийн бүтэц бүрэн шинэчлэгдээгүй байна (${context}). Supabase SQL Editor дээр supabase/migrations/001_production_schema.sql файлыг ажиллуулна уу.`,
      'SUPABASE_SCHEMA_INCOMPLETE'
    );
  }
  throw new Error(`Supabase (${context}): ${error.message}`);
}

// ============================================================================
// PUBLIC & ADMIN READ OPERATIONS
// ============================================================================

export async function getPublicBootstrapData(): Promise<{
  articles: Article[];
  sources: SourcePublication[];
  comments: CommentItem[];
  topics: TrendingTopic[];
  coverageEvents: CoverageEvent[];
  blindspots: BlindspotEvent[];
  digestItems: DailyDigestItem[];
  siteSettings: SiteSettings;
}> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const approvedComments = db.comments.filter((c) => c.status === 'approved');
    return {
      articles: db.articles
        .filter((a) => a.status === 'published')
        .map((a) => sanitizePublicArticle(a, approvedComments)),
      sources: db.sources.filter((s) => s.status === 'active'),
      comments: approvedComments,
      topics: db.topics,
      coverageEvents: db.coverageEvents,
      blindspots: db.blindspots,
      digestItems: db.digestItems,
      siteSettings: db.siteSettings,
    };
  }

  const supabase = getSupabaseAdminClient();
  const [
    articlesRes,
    sourcesRes,
    commentsRes,
    repliesRes,
    topicsRes,
    eventsRes,
    blindspotsRes,
    digestRes,
    settingsRes,
  ] = await Promise.all([
    supabase
      .from('articles')
      .select('*')
      .eq('status', 'published')
      .order('published_at', { ascending: false }),
    supabase.from('sources').select('*').eq('status', 'active').order('name', { ascending: true }),
    supabase
      .from('comments')
      .select('*')
      .eq('status', 'approved')
      .order('created_at', { ascending: false }),
    supabase.from('comment_replies').select('*').order('created_at', { ascending: true }),
    supabase.from('trending_topics').select('*').order('growth_percent', { ascending: false }),
    supabase.from('coverage_events').select('*').order('updated_at', { ascending: false }),
    supabase.from('blindspots').select('*').order('coverage_share_percent', { ascending: true }),
    supabase.from('digest_items').select('*').order('sort_order', { ascending: true }),
    supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  assertNoSupabaseError(articlesRes.error, 'articles');
  assertNoSupabaseError(sourcesRes.error, 'sources');
  assertNoSupabaseError(commentsRes.error, 'comments');
  assertNoSupabaseError(repliesRes.error, 'comment_replies');
  assertNoSupabaseError(topicsRes.error, 'trending_topics');
  assertNoSupabaseError(eventsRes.error, 'coverage_events');
  assertNoSupabaseError(blindspotsRes.error, 'blindspots');
  assertNoSupabaseError(digestRes.error, 'digest_items');
  assertNoSupabaseError(settingsRes.error, 'site_settings');

  const approvedComments = mapCommentsWithReplies(
    (commentsRes.data ?? []) as Record<string, unknown>[],
    (repliesRes.data ?? []) as Record<string, unknown>[]
  );
  const rawArticles = ((articlesRes.data ?? []) as Record<string, unknown>[]).map(mapArticleRow);
  const sanitizedArticles = rawArticles.map((a) => sanitizePublicArticle(a, approvedComments));

  const siteSettings: SiteSettings = settingsRes.data
    ? {
        breakingTickerEnabled: Boolean(settingsRes.data.breaking_ticker_enabled),
        allowAnonymousComments: Boolean(settingsRes.data.allow_anonymous_comments),
      }
    : { ...DEFAULT_SITE_SETTINGS };

  return {
    articles: sanitizedArticles,
    sources: ((sourcesRes.data ?? []) as Record<string, unknown>[]).map(mapSourceRow),
    comments: approvedComments,
    topics: ((topicsRes.data ?? []) as Record<string, unknown>[]).map(mapTopicRow),
    coverageEvents: ((eventsRes.data ?? []) as Record<string, unknown>[]).map(mapCoverageEventRow),
    blindspots: ((blindspotsRes.data ?? []) as Record<string, unknown>[]).map(mapBlindspotRow),
    digestItems: ((digestRes.data ?? []) as Record<string, unknown>[]).map(mapDigestItemRow),
    siteSettings,
  };
}

export async function getAdminDashboardData(): Promise<{
  articles: Article[];
  sources: SourcePublication[];
  comments: CommentItem[];
  topics: TrendingTopic[];
  coverageEvents: CoverageEvent[];
  blindspots: BlindspotEvent[];
  digestItems: DailyDigestItem[];
  siteSettings: SiteSettings;
  totalSiteViews: number;
  analytics: AnalyticsBenchmarkData;
  systemStatus: SystemStatus;
}> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    return {
      articles: db.articles,
      sources: db.sources,
      comments: db.comments,
      topics: db.topics,
      coverageEvents: db.coverageEvents,
      blindspots: db.blindspots,
      digestItems: db.digestItems,
      siteSettings: db.siteSettings,
      totalSiteViews: db.totalSiteViews,
      analytics: db.analytics,
      systemStatus: getSystemStatus(),
    };
  }

  const supabase = getSupabaseAdminClient();
  const [
    articlesRes,
    sourcesRes,
    commentsRes,
    repliesRes,
    topicsRes,
    eventsRes,
    blindspotsRes,
    digestRes,
    settingsRes,
    statsRes,
  ] = await Promise.all([
    supabase.from('articles').select('*').order('published_at', { ascending: false }),
    supabase.from('sources').select('*').order('name', { ascending: true }),
    supabase.from('comments').select('*').order('created_at', { ascending: false }),
    supabase.from('comment_replies').select('*').order('created_at', { ascending: true }),
    supabase.from('trending_topics').select('*').order('growth_percent', { ascending: false }),
    supabase.from('coverage_events').select('*').order('updated_at', { ascending: false }),
    supabase.from('blindspots').select('*').order('coverage_share_percent', { ascending: true }),
    supabase.from('digest_items').select('*').order('sort_order', { ascending: true }),
    supabase.from('site_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('site_stats').select('*').eq('id', 1).maybeSingle(),
  ]);

  assertNoSupabaseError(articlesRes.error, 'admin.articles');
  assertNoSupabaseError(sourcesRes.error, 'admin.sources');
  assertNoSupabaseError(commentsRes.error, 'admin.comments');
  assertNoSupabaseError(repliesRes.error, 'admin.comment_replies');
  assertNoSupabaseError(topicsRes.error, 'admin.trending_topics');
  assertNoSupabaseError(eventsRes.error, 'admin.coverage_events');
  assertNoSupabaseError(blindspotsRes.error, 'admin.blindspots');
  assertNoSupabaseError(digestRes.error, 'admin.digest_items');
  assertNoSupabaseError(settingsRes.error, 'admin.site_settings');
  assertNoSupabaseError(statsRes.error, 'admin.site_stats');

  const articles = ((articlesRes.data ?? []) as Record<string, unknown>[]).map(mapArticleRow);
  const totalSiteViews =
    statsRes.data && typeof statsRes.data.total_site_views === 'number'
      ? Number(statsRes.data.total_site_views)
      : articles.reduce((sum, a) => sum + a.views, 0);

  return {
    articles,
    sources: ((sourcesRes.data ?? []) as Record<string, unknown>[]).map(mapSourceRow),
    comments: mapCommentsWithReplies(
      (commentsRes.data ?? []) as Record<string, unknown>[],
      (repliesRes.data ?? []) as Record<string, unknown>[]
    ),
    topics: ((topicsRes.data ?? []) as Record<string, unknown>[]).map(mapTopicRow),
    coverageEvents: ((eventsRes.data ?? []) as Record<string, unknown>[]).map(mapCoverageEventRow),
    blindspots: ((blindspotsRes.data ?? []) as Record<string, unknown>[]).map(mapBlindspotRow),
    digestItems: ((digestRes.data ?? []) as Record<string, unknown>[]).map(mapDigestItemRow),
    siteSettings: settingsRes.data
      ? {
          breakingTickerEnabled: Boolean(settingsRes.data.breaking_ticker_enabled),
          allowAnonymousComments: Boolean(settingsRes.data.allow_anonymous_comments),
        }
      : { ...DEFAULT_SITE_SETTINGS },
    totalSiteViews,
    analytics: resolveAnalyticsData(statsRes.data?.analytics),
    systemStatus: getSystemStatus(),
  };
}

// ============================================================================
// ADMIN AUTH RECORD OPERATIONS
// ============================================================================

export async function getAdminAuthRecord(): Promise<AdminCredentialRecord | null> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().adminAuth;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('admin_auth')
    .select('*')
    .eq('id', 1)
    .maybeSingle();

  assertNoSupabaseError(error, 'admin_auth.select');
  if (!data) return null;
  return {
    adminEmail: String(data.admin_email),
    passwordSalt: String(data.password_salt),
    passwordHash: String(data.password_hash),
    createdAt: data.created_at ? new Date(String(data.created_at)).toISOString() : new Date().toISOString(),
  };
}

export async function saveAdminAuthRecord(record: AdminCredentialRecord): Promise<void> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    db.adminAuth = record;
    saveLocalDbState(db);
    return;
  }

  const supabase = getSupabaseAdminClient();
  const { error } = await supabase.from('admin_auth').upsert(
    {
      id: 1,
      admin_email: record.adminEmail,
      password_salt: record.passwordSalt,
      password_hash: record.passwordHash,
      created_at: record.createdAt,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  assertNoSupabaseError(error, 'admin_auth.upsert');
}

// ============================================================================
// PUBLIC ENGAGEMENT MUTATIONS
// ============================================================================

export async function recordArticleView(articleId: string): Promise<number | null> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.articles.findIndex((a) => a.id === articleId && a.status === 'published');
    if (idx === -1) return null;
    const updated = { ...db.articles[idx], views: db.articles[idx].views + 1 };
    db.articles[idx] = updated;
    db.totalSiteViews += 1;
    saveLocalDbState(db);
    return typeof updated.displayViewsOverride === 'number'
      ? updated.displayViewsOverride
      : updated.views;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.rpc('increment_article_view', {
    p_article_id: articleId,
  });
  assertNoSupabaseError(error, 'rpc.increment_article_view');
  if (data === null || data === undefined) return null;
  return Number(data);
}

export async function toggleArticleLike(
  articleId: string,
  action: 'like' | 'unlike'
): Promise<number | null> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.articles.findIndex((a) => a.id === articleId && a.status === 'published');
    if (idx === -1) return null;
    const current = db.articles[idx];
    const nextLikes = Math.max(0, current.likes + (action === 'unlike' ? -1 : 1));
    const updated = { ...current, likes: nextLikes };
    db.articles[idx] = updated;
    saveLocalDbState(db);
    return typeof updated.displayLikesOverride === 'number'
      ? updated.displayLikesOverride
      : updated.likes;
  }

  const supabase = getSupabaseAdminClient();
  const { data: row, error: fetchErr } = await supabase
    .from('articles')
    .select('id, real_likes, display_likes_override')
    .eq('id', articleId)
    .eq('status', 'published')
    .maybeSingle();

  assertNoSupabaseError(fetchErr, 'articles.like.fetch');
  if (!row) return null;

  const nextLikes = Math.max(0, Number(row.real_likes ?? 0) + (action === 'unlike' ? -1 : 1));
  const { error: updateErr } = await supabase
    .from('articles')
    .update({ real_likes: nextLikes })
    .eq('id', articleId);
  assertNoSupabaseError(updateErr, 'articles.like.update');

  return typeof row.display_likes_override === 'number'
    ? row.display_likes_override
    : nextLikes;
}

export async function createPublicComment(
  articleId: string,
  comment: CommentItem
): Promise<{ status: 'ok'; comment: CommentItem; commentCount: number } | { status: 'not_found' | 'forbidden' }> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    if (!db.siteSettings.allowAnonymousComments) return { status: 'forbidden' };
    const article = db.articles.find((a) => a.id === articleId && a.status === 'published');
    if (!article) return { status: 'not_found' };
    db.comments = [comment, ...db.comments];
    saveLocalDbState(db);
    const approved = db.comments.filter((c) => c.status === 'approved');
    const realCount = getRealCommentsCount(articleId, approved);
    const commentCount =
      typeof article.displayCommentsOverride === 'number'
        ? article.displayCommentsOverride
        : realCount;
    return { status: 'ok', comment, commentCount };
  }

  const supabase = getSupabaseAdminClient();
  const [settingsRes, articleRes] = await Promise.all([
    supabase.from('site_settings').select('allow_anonymous_comments').eq('id', 1).maybeSingle(),
    supabase
      .from('articles')
      .select('id, display_comments_override')
      .eq('id', articleId)
      .eq('status', 'published')
      .maybeSingle(),
  ]);

  assertNoSupabaseError(settingsRes.error, 'comments.settings');
  assertNoSupabaseError(articleRes.error, 'comments.article');

  if (settingsRes.data && !settingsRes.data.allow_anonymous_comments) {
    return { status: 'forbidden' };
  }
  if (!articleRes.data) {
    return { status: 'not_found' };
  }

  const { error: insertErr } = await supabase.from('comments').insert({
    id: comment.id,
    article_id: articleId,
    author_name: comment.authorName,
    is_anonymous: comment.isAnonymous,
    content: comment.content,
    created_at: comment.createdAt,
    likes: 0,
    status: 'approved',
  });
  assertNoSupabaseError(insertErr, 'comments.insert');

  const commentCount = await computeDisplayedArticleCommentCountSupabase(
    articleId,
    articleRes.data.display_comments_override as number | null
  );

  return { status: 'ok', comment, commentCount };
}

export async function createPublicCommentReply(
  commentId: string,
  reply: CommentReply
): Promise<
  { status: 'ok'; comment: CommentItem; commentCount: number } | { status: 'not_found' | 'forbidden' }
> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    if (!db.siteSettings.allowAnonymousComments) return { status: 'forbidden' };
    const cIdx = db.comments.findIndex((c) => c.id === commentId && c.status === 'approved');
    if (cIdx === -1) return { status: 'not_found' };
    const updatedComment: CommentItem = {
      ...db.comments[cIdx],
      replies: [...db.comments[cIdx].replies, reply],
    };
    db.comments[cIdx] = updatedComment;
    saveLocalDbState(db);
    const article = db.articles.find((a) => a.id === updatedComment.articleId);
    const approved = db.comments.filter((c) => c.status === 'approved');
    const realCount = getRealCommentsCount(updatedComment.articleId, approved);
    const commentCount =
      article && typeof article.displayCommentsOverride === 'number'
        ? article.displayCommentsOverride
        : realCount;
    return { status: 'ok', comment: updatedComment, commentCount };
  }

  const supabase = getSupabaseAdminClient();
  const [settingsRes, commentRes] = await Promise.all([
    supabase.from('site_settings').select('allow_anonymous_comments').eq('id', 1).maybeSingle(),
    supabase.from('comments').select('*').eq('id', commentId).eq('status', 'approved').maybeSingle(),
  ]);

  assertNoSupabaseError(settingsRes.error, 'replies.settings');
  assertNoSupabaseError(commentRes.error, 'replies.comment');

  if (settingsRes.data && !settingsRes.data.allow_anonymous_comments) {
    return { status: 'forbidden' };
  }
  if (!commentRes.data) {
    return { status: 'not_found' };
  }

  const { error: insertErr } = await supabase.from('comment_replies').insert({
    id: reply.id,
    comment_id: commentId,
    author_name: reply.authorName,
    is_anonymous: reply.isAnonymous,
    content: reply.content,
    created_at: reply.createdAt,
    likes: 0,
  });
  assertNoSupabaseError(insertErr, 'replies.insert');

  const [repliesRes, articleRes] = await Promise.all([
    supabase.from('comment_replies').select('*').eq('comment_id', commentId).order('created_at', { ascending: true }),
    supabase
      .from('articles')
      .select('display_comments_override')
      .eq('id', String(commentRes.data.article_id))
      .maybeSingle(),
  ]);
  assertNoSupabaseError(repliesRes.error, 'replies.list');
  assertNoSupabaseError(articleRes.error, 'replies.article');

  const [hydratedComment] = mapCommentsWithReplies(
    [commentRes.data as Record<string, unknown>],
    (repliesRes.data ?? []) as Record<string, unknown>[]
  );
  const commentCount = await computeDisplayedArticleCommentCountSupabase(
    hydratedComment.articleId,
    (articleRes.data?.display_comments_override as number | null) ?? null
  );

  return { status: 'ok', comment: hydratedComment, commentCount };
}

async function computeDisplayedArticleCommentCountSupabase(
  articleId: string,
  override: number | null
): Promise<number> {
  if (typeof override === 'number') return override;
  const supabase = getSupabaseAdminClient();
  const { data: commentsData, error: cErr } = await supabase
    .from('comments')
    .select('id')
    .eq('article_id', articleId)
    .eq('status', 'approved');
  assertNoSupabaseError(cErr, 'comments.count');

  const ids = (commentsData ?? []).map((r) => String(r.id));
  if (ids.length === 0) return 0;
  const { count: replyCount, error: rErr } = await supabase
    .from('comment_replies')
    .select('id', { count: 'exact', head: true })
    .in('comment_id', ids);
  assertNoSupabaseError(rErr, 'replies.count');
  return ids.length + (replyCount ?? 0);
}

export async function toggleCommentOrReplyLike(
  targetId: string,
  action: 'like' | 'unlike'
): Promise<number | null> {
  const delta = action === 'unlike' ? -1 : 1;

  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    let updatedLikes: number | null = null;
    db.comments = db.comments.map((c) => {
      if (c.id === targetId && c.status === 'approved') {
        updatedLikes = Math.max(0, c.likes + delta);
        return { ...c, likes: updatedLikes };
      }
      if (c.status === 'approved' && c.replies.some((r) => r.id === targetId)) {
        return {
          ...c,
          replies: c.replies.map((r) => {
            if (r.id === targetId) {
              updatedLikes = Math.max(0, r.likes + delta);
              return { ...r, likes: updatedLikes };
            }
            return r;
          }),
        };
      }
      return c;
    });
    if (updatedLikes === null) return null;
    saveLocalDbState(db);
    return updatedLikes;
  }

  const supabase = getSupabaseAdminClient();
  const { data: cmt, error: cErr } = await supabase
    .from('comments')
    .select('id, likes')
    .eq('id', targetId)
    .eq('status', 'approved')
    .maybeSingle();
  assertNoSupabaseError(cErr, 'comments.like.fetch');

  if (cmt) {
    const nextLikes = Math.max(0, Number(cmt.likes ?? 0) + delta);
    const { error: uErr } = await supabase
      .from('comments')
      .update({ likes: nextLikes })
      .eq('id', targetId);
    assertNoSupabaseError(uErr, 'comments.like.update');
    return nextLikes;
  }

  const { data: rep, error: rErr } = await supabase
    .from('comment_replies')
    .select('id, likes, comment_id')
    .eq('id', targetId)
    .maybeSingle();
  assertNoSupabaseError(rErr, 'replies.like.fetch');
  if (!rep) return null;

  const { data: parent, error: pErr } = await supabase
    .from('comments')
    .select('status')
    .eq('id', String(rep.comment_id))
    .maybeSingle();
  assertNoSupabaseError(pErr, 'replies.like.parent');
  if (!parent || parent.status !== 'approved') return null;

  const nextLikes = Math.max(0, Number(rep.likes ?? 0) + delta);
  const { error: ruErr } = await supabase
    .from('comment_replies')
    .update({ likes: nextLikes })
    .eq('id', targetId);
  assertNoSupabaseError(ruErr, 'replies.like.update');
  return nextLikes;
}

// ============================================================================
// ADMIN ARTICLE CRUD
// ============================================================================

export async function getAllArticles(): Promise<Article[]> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().articles;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('articles')
    .select('*')
    .order('published_at', { ascending: false });
  assertNoSupabaseError(error, 'articles.list');
  return ((data ?? []) as Record<string, unknown>[]).map(mapArticleRow);
}

export async function getArticleById(id: string): Promise<Article | null> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().articles.find((a) => a.id === id) ?? null;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from('articles').select('*').eq('id', id).maybeSingle();
  assertNoSupabaseError(error, 'articles.get');
  return data ? mapArticleRow(data as Record<string, unknown>) : null;
}

export async function createArticleRecord(article: Article): Promise<Article> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    db.articles = [article, ...db.articles];
    saveLocalDbState(db);
    return article;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('articles')
    .insert({
      id: article.id,
      title: article.title,
      subtitle: article.subtitle,
      summary: article.summary,
      content: article.content,
      structured_body: article.structuredBody ?? null,
      category: article.category,
      author: article.author,
      source_id: article.sourceId || null,
      source_name: article.sourceName,
      image: article.image,
      image_caption: article.imageCaption ?? null,
      published_at: article.publishedAt,
      updated_at: article.updatedAt,
      read_time_minutes: article.readTimeMinutes,
      tags: article.tags,
      topic_slugs: article.topicSlugs,
      event_id: article.eventId ?? null,
      real_views: 0,
      real_likes: 0,
      display_views_override: article.displayViewsOverride ?? null,
      display_likes_override: article.displayLikesOverride ?? null,
      display_comments_override: article.displayCommentsOverride ?? null,
      is_breaking: article.isBreaking,
      is_trending: article.isTrending,
      is_hero_featured: Boolean(article.isHeroFeatured),
      status: article.status,
      related_sources: article.relatedSources ?? [],
    })
    .select('*')
    .single();

  assertNoSupabaseError(error, 'articles.insert');
  return mapArticleRow(data as Record<string, unknown>);
}

export async function updateArticleRecord(article: Article): Promise<Article> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.articles.findIndex((a) => a.id === article.id);
    if (idx === -1) throw new Error('Нийтлэл олдсонгүй.');
    db.articles[idx] = article;
    saveLocalDbState(db);
    return article;
  }

  const supabase = getSupabaseAdminClient();
  // Explicitly preserve real_views and real_likes by never including them in UPDATE payload
  const { data, error } = await supabase
    .from('articles')
    .update({
      title: article.title,
      subtitle: article.subtitle,
      summary: article.summary,
      content: article.content,
      structured_body: article.structuredBody ?? null,
      category: article.category,
      author: article.author,
      source_id: article.sourceId || null,
      source_name: article.sourceName,
      image: article.image,
      image_caption: article.imageCaption ?? null,
      published_at: article.publishedAt,
      updated_at: article.updatedAt,
      read_time_minutes: article.readTimeMinutes,
      tags: article.tags,
      topic_slugs: article.topicSlugs,
      event_id: article.eventId ?? null,
      display_views_override: article.displayViewsOverride ?? null,
      display_likes_override: article.displayLikesOverride ?? null,
      display_comments_override: article.displayCommentsOverride ?? null,
      is_breaking: article.isBreaking,
      is_trending: article.isTrending,
      is_hero_featured: Boolean(article.isHeroFeatured),
      status: article.status,
      related_sources: article.relatedSources ?? [],
    })
    .eq('id', article.id)
    .select('*')
    .single();

  assertNoSupabaseError(error, 'articles.update');
  return mapArticleRow(data as Record<string, unknown>);
}

export async function deleteArticleRecord(id: string): Promise<Article | null> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const target = db.articles.find((a) => a.id === id);
    if (!target) return null;
    db.articles = db.articles.filter((a) => a.id !== id);
    saveLocalDbState(db);
    return target;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('articles')
    .delete()
    .eq('id', id)
    .select('*')
    .maybeSingle();

  assertNoSupabaseError(error, 'articles.delete');
  return data ? mapArticleRow(data as Record<string, unknown>) : null;
}

// ============================================================================
// ADMIN SOURCE CRUD
// ============================================================================

export async function getAllSources(): Promise<SourcePublication[]> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().sources;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('sources')
    .select('*')
    .order('name', { ascending: true });
  assertNoSupabaseError(error, 'sources.list');
  return ((data ?? []) as Record<string, unknown>[]).map(mapSourceRow);
}

export async function getSourceById(id: string): Promise<SourcePublication | null> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().sources.find((s) => s.id === id) ?? null;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.from('sources').select('*').eq('id', id).maybeSingle();
  assertNoSupabaseError(error, 'sources.get');
  return data ? mapSourceRow(data as Record<string, unknown>) : null;
}

export async function saveSourceRecord(
  source: SourcePublication,
  isNew: boolean
): Promise<SourcePublication> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    if (isNew) {
      db.sources = [source, ...db.sources];
    } else {
      const idx = db.sources.findIndex((s) => s.id === source.id);
      if (idx === -1) throw new Error('Эх сурвалж олдсонгүй.');
      db.sources[idx] = source;
    }
    saveLocalDbState(db);
    return source;
  }

  const supabase = getSupabaseAdminClient();
  const row = sourceToRow(source);
  const query = isNew
    ? supabase.from('sources').insert(row).select('*').single()
    : supabase.from('sources').update(row).eq('id', source.id).select('*').single();

  const { data, error } = await query;
  assertNoSupabaseError(error, isNew ? 'sources.insert' : 'sources.update');
  return mapSourceRow(data as Record<string, unknown>);
}

export async function deleteSourceRecord(id: string): Promise<boolean> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const before = db.sources.length;
    db.sources = db.sources.filter((s) => s.id !== id);
    if (db.sources.length === before) return false;
    saveLocalDbState(db);
    return true;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('sources')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  assertNoSupabaseError(error, 'sources.delete');
  return Boolean(data);
}

// ============================================================================
// ADMIN COMMENTS & SETTINGS
// ============================================================================

export async function moderateCommentRecord(
  id: string,
  status: 'approved' | 'hidden'
): Promise<CommentItem | null> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.comments.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    db.comments[idx] = { ...db.comments[idx], status };
    saveLocalDbState(db);
    return db.comments[idx];
  }

  const supabase = getSupabaseAdminClient();
  const { data: updated, error } = await supabase
    .from('comments')
    .update({ status })
    .eq('id', id)
    .select('*')
    .maybeSingle();
  assertNoSupabaseError(error, 'comments.moderate');
  if (!updated) return null;

  const { data: replies, error: rErr } = await supabase
    .from('comment_replies')
    .select('*')
    .eq('comment_id', id)
    .order('created_at', { ascending: true });
  assertNoSupabaseError(rErr, 'comments.moderate.replies');

  return mapCommentsWithReplies(
    [updated as Record<string, unknown>],
    (replies ?? []) as Record<string, unknown>[]
  )[0];
}

export async function deleteCommentRecord(id: string): Promise<boolean> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const before = db.comments.length;
    db.comments = db.comments.filter((c) => c.id !== id);
    if (db.comments.length === before) return false;
    saveLocalDbState(db);
    return true;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('comments')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  assertNoSupabaseError(error, 'comments.delete');
  return Boolean(data);
}

export async function updateSiteSettingsRecord(
  partial: Partial<SiteSettings>
): Promise<SiteSettings> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const next: SiteSettings = { ...db.siteSettings };
    if (typeof partial.breakingTickerEnabled === 'boolean') {
      next.breakingTickerEnabled = partial.breakingTickerEnabled;
    }
    if (typeof partial.allowAnonymousComments === 'boolean') {
      next.allowAnonymousComments = partial.allowAnonymousComments;
    }
    db.siteSettings = next;
    saveLocalDbState(db);
    return next;
  }

  const supabase = getSupabaseAdminClient();
  const { data: current, error: curErr } = await supabase
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle();
  assertNoSupabaseError(curErr, 'site_settings.read');

  const next: SiteSettings = {
    breakingTickerEnabled:
      typeof partial.breakingTickerEnabled === 'boolean'
        ? partial.breakingTickerEnabled
        : Boolean(current?.breaking_ticker_enabled ?? true),
    allowAnonymousComments:
      typeof partial.allowAnonymousComments === 'boolean'
        ? partial.allowAnonymousComments
        : Boolean(current?.allow_anonymous_comments ?? true),
  };

  const { error: upsertErr } = await supabase.from('site_settings').upsert(
    {
      id: 1,
      breaking_ticker_enabled: next.breakingTickerEnabled,
      allow_anonymous_comments: next.allowAnonymousComments,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'id' }
  );
  assertNoSupabaseError(upsertErr, 'site_settings.upsert');
  return next;
}

export async function resetContentKeepingAuth(): Promise<ReturnType<typeof getAdminDashboardData>> {
  if (resolveBackend() === 'local-json') {
    const current = getLocalDbState();
    const refreshed: DatabaseState = {
      ...current,
      siteSettings: { ...DEFAULT_SITE_SETTINGS },
      analytics: structuredClone(DEFAULT_ANALYTICS),
    };
    saveLocalDbState(refreshed);
    return getAdminDashboardData();
  }

  const supabase = getSupabaseAdminClient();
  const [settingsRes, statsRes] = await Promise.all([
    supabase.from('site_settings').upsert(
      {
        id: 1,
        breaking_ticker_enabled: DEFAULT_SITE_SETTINGS.breakingTickerEnabled,
        allow_anonymous_comments: DEFAULT_SITE_SETTINGS.allowAnonymousComments,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    ),
    supabase.from('site_stats').upsert(
      {
        id: 1,
        analytics: DEFAULT_ANALYTICS,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    ),
  ]);
  assertNoSupabaseError(settingsRes.error, 'reset.site_settings');
  assertNoSupabaseError(statsRes.error, 'reset.site_stats');
  return getAdminDashboardData();
}

// ============================================================================
// EDITORIAL INTELLIGENCE CRUD (Topics, Coverage Events, Blindspots, Digest)
// ============================================================================

export async function listTopics(): Promise<TrendingTopic[]> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().topics;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('trending_topics')
    .select('*')
    .order('growth_percent', { ascending: false });
  assertNoSupabaseError(error, 'topics.list');
  return ((data ?? []) as Record<string, unknown>[]).map(mapTopicRow);
}

export async function saveTopicRecord(topic: TrendingTopic, isNew: boolean): Promise<TrendingTopic> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.topics.findIndex((t) => t.slug === topic.slug);
    if (isNew && idx !== -1) throw new Error('Ижил slug-тэй сэдэв аль хэдийн байна.');
    if (!isNew && idx === -1) throw new Error('Сэдэв олдсонгүй.');
    if (isNew) db.topics = [topic, ...db.topics];
    else db.topics[idx] = topic;
    saveLocalDbState(db);
    return topic;
  }

  const supabase = getSupabaseAdminClient();
  const row = {
    slug: topic.slug,
    title: topic.title,
    description: topic.description,
    category: topic.category,
    article_count: topic.articleCount,
    growth_percent: topic.growthPercent,
    trend_series: topic.trendSeries,
    updated_at: new Date().toISOString(),
  };
  const query = isNew
    ? supabase.from('trending_topics').insert(row).select('*').single()
    : supabase.from('trending_topics').update(row).eq('slug', topic.slug).select('*').single();
  const { data, error } = await query;
  assertNoSupabaseError(error, isNew ? 'topics.insert' : 'topics.update');
  return mapTopicRow(data as Record<string, unknown>);
}

export async function deleteTopicRecord(slug: string): Promise<boolean> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const before = db.topics.length;
    db.topics = db.topics.filter((t) => t.slug !== slug);
    if (db.topics.length === before) return false;
    saveLocalDbState(db);
    return true;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('trending_topics')
    .delete()
    .eq('slug', slug)
    .select('slug')
    .maybeSingle();
  assertNoSupabaseError(error, 'topics.delete');
  return Boolean(data);
}

export async function listCoverageEvents(): Promise<CoverageEvent[]> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().coverageEvents;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('coverage_events')
    .select('*')
    .order('updated_at', { ascending: false });
  assertNoSupabaseError(error, 'coverage_events.list');
  return ((data ?? []) as Record<string, unknown>[]).map(mapCoverageEventRow);
}

export async function saveCoverageEventRecord(
  event: CoverageEvent,
  isNew: boolean
): Promise<CoverageEvent> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.coverageEvents.findIndex((e) => e.id === event.id);
    if (isNew && idx !== -1) throw new Error('Ижил ID-тай харьцуулалтын үйл явдал байна.');
    if (!isNew && idx === -1) throw new Error('Харьцуулалтын үйл явдал олдсонгүй.');
    if (isNew) db.coverageEvents = [event, ...db.coverageEvents];
    else db.coverageEvents[idx] = event;
    saveLocalDbState(db);
    return event;
  }

  const supabase = getSupabaseAdminClient();
  const row = {
    id: event.id,
    title: event.title,
    summary: event.summary,
    category: event.category,
    updated_at: event.updatedAt,
    total_articles: event.totalArticles,
    publication_count: event.publicationCount,
    distribution: event.distribution,
    timeline: event.timeline,
    coverages: event.coverages,
    primary_article_id: event.primaryArticleId || null,
  };
  const query = isNew
    ? supabase.from('coverage_events').insert(row).select('*').single()
    : supabase.from('coverage_events').update(row).eq('id', event.id).select('*').single();
  const { data, error } = await query;
  assertNoSupabaseError(error, isNew ? 'coverage_events.insert' : 'coverage_events.update');
  return mapCoverageEventRow(data as Record<string, unknown>);
}

export async function deleteCoverageEventRecord(id: string): Promise<boolean> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const before = db.coverageEvents.length;
    db.coverageEvents = db.coverageEvents.filter((e) => e.id !== id);
    if (db.coverageEvents.length === before) return false;
    saveLocalDbState(db);
    return true;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('coverage_events')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  assertNoSupabaseError(error, 'coverage_events.delete');
  return Boolean(data);
}

export async function listBlindspots(): Promise<BlindspotEvent[]> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().blindspots;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('blindspots')
    .select('*')
    .order('coverage_share_percent', { ascending: true });
  assertNoSupabaseError(error, 'blindspots.list');
  return ((data ?? []) as Record<string, unknown>[]).map(mapBlindspotRow);
}

export async function saveBlindspotRecord(
  item: BlindspotEvent,
  isNew: boolean
): Promise<BlindspotEvent> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.blindspots.findIndex((b) => b.id === item.id);
    if (isNew && idx !== -1) throw new Error('Ижил ID-тай Blindspot бичлэг байна.');
    if (!isNew && idx === -1) throw new Error('Blindspot бичлэг олдсонгүй.');
    if (isNew) db.blindspots = [item, ...db.blindspots];
    else db.blindspots[idx] = item;
    saveLocalDbState(db);
    return item;
  }

  const supabase = getSupabaseAdminClient();
  const row = {
    id: item.id,
    title: item.title,
    summary: item.summary,
    category: item.category,
    blindspot_type: item.blindspotType,
    blindspot_label: item.blindspotLabel,
    publication_count: item.publicationCount,
    total_tracked_outlets: item.totalTrackedOutlets,
    coverage_share_percent: item.coverageSharePercent,
    distribution: item.distribution,
    published_window: item.publishedWindow,
    timeline: item.timeline,
    related_articles: item.relatedArticles,
    primary_article_id: item.primaryArticleId || null,
    updated_at: new Date().toISOString(),
  };
  const query = isNew
    ? supabase.from('blindspots').insert(row).select('*').single()
    : supabase.from('blindspots').update(row).eq('id', item.id).select('*').single();
  const { data, error } = await query;
  assertNoSupabaseError(error, isNew ? 'blindspots.insert' : 'blindspots.update');
  return mapBlindspotRow(data as Record<string, unknown>);
}

export async function deleteBlindspotRecord(id: string): Promise<boolean> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const before = db.blindspots.length;
    db.blindspots = db.blindspots.filter((b) => b.id !== id);
    if (db.blindspots.length === before) return false;
    saveLocalDbState(db);
    return true;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('blindspots')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  assertNoSupabaseError(error, 'blindspots.delete');
  return Boolean(data);
}

export async function listDigestItems(): Promise<DailyDigestItem[]> {
  if (resolveBackend() === 'local-json') {
    return getLocalDbState().digestItems;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('digest_items')
    .select('*')
    .order('sort_order', { ascending: true });
  assertNoSupabaseError(error, 'digest_items.list');
  return ((data ?? []) as Record<string, unknown>[]).map(mapDigestItemRow);
}

export async function saveDigestItemRecord(
  item: DailyDigestItem,
  isNew: boolean
): Promise<DailyDigestItem> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const idx = db.digestItems.findIndex((d) => d.id === item.id);
    if (isNew && idx !== -1) throw new Error('Ижил ID-тай Өдрийн тоймын бичлэг байна.');
    if (!isNew && idx === -1) throw new Error('Өдрийн тоймын бичлэг олдсонгүй.');
    if (isNew) db.digestItems = [...db.digestItems, item].sort((a, b) => a.order - b.order);
    else db.digestItems[idx] = item;
    saveLocalDbState(db);
    return item;
  }

  const supabase = getSupabaseAdminClient();
  const row = {
    id: item.id,
    sort_order: item.order,
    section: item.section,
    title: item.title,
    summary: item.summary,
    key_takeaway: item.keyTakeaway,
    article_id: item.articleId,
    source_count: item.sourceCount,
    published_at: item.publishedAt,
    updated_at: new Date().toISOString(),
  };
  const query = isNew
    ? supabase.from('digest_items').insert(row).select('*').single()
    : supabase.from('digest_items').update(row).eq('id', item.id).select('*').single();
  const { data, error } = await query;
  assertNoSupabaseError(error, isNew ? 'digest_items.insert' : 'digest_items.update');
  return mapDigestItemRow(data as Record<string, unknown>);
}

export async function deleteDigestItemRecord(id: string): Promise<boolean> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const before = db.digestItems.length;
    db.digestItems = db.digestItems.filter((d) => d.id !== id);
    if (db.digestItems.length === before) return false;
    saveLocalDbState(db);
    return true;
  }
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('digest_items')
    .delete()
    .eq('id', id)
    .select('id')
    .maybeSingle();
  assertNoSupabaseError(error, 'digest_items.delete');
  return Boolean(data);
}

// ============================================================================
// ATOMIC BULK EDITORIAL IMPORT
// ============================================================================

export async function getExistingReferenceIds(): Promise<{
  sourceIds: Set<string>;
  topicSlugs: Set<string>;
  articleIds: Set<string>;
  eventIds: Set<string>;
}> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    return {
      sourceIds: new Set(db.sources.map((s) => s.id)),
      topicSlugs: new Set(db.topics.map((t) => t.slug)),
      articleIds: new Set(db.articles.map((a) => a.id)),
      eventIds: new Set(db.coverageEvents.map((e) => e.id)),
    };
  }

  const supabase = getSupabaseAdminClient();
  const [srcRes, topRes, artRes, evRes] = await Promise.all([
    supabase.from('sources').select('id'),
    supabase.from('trending_topics').select('slug'),
    supabase.from('articles').select('id'),
    supabase.from('coverage_events').select('id'),
  ]);

  assertNoSupabaseError(srcRes.error, 'refs.sources');
  assertNoSupabaseError(topRes.error, 'refs.topics');
  assertNoSupabaseError(artRes.error, 'refs.articles');
  assertNoSupabaseError(evRes.error, 'refs.events');

  return {
    sourceIds: new Set((srcRes.data ?? []).map((r) => String(r.id))),
    topicSlugs: new Set((topRes.data ?? []).map((r) => String(r.slug))),
    articleIds: new Set((artRes.data ?? []).map((r) => String(r.id))),
    eventIds: new Set((evRes.data ?? []).map((r) => String(r.id))),
  };
}

export async function importEditorialBundleAtomic(
  bundle: ImportBundleInput
): Promise<ImportBundleSummary> {
  if (resolveBackend() === 'local-json') {
    const db = getLocalDbState();
    const cloned = structuredClone(db);
    const summary: ImportBundleSummary = {
      sources: { created: 0, updated: 0, skipped: 0 },
      topics: { created: 0, updated: 0, skipped: 0 },
      articles: { created: 0, updated: 0, skipped: 0 },
      coverageEvents: { created: 0, updated: 0, skipped: 0 },
      blindspots: { created: 0, updated: 0, skipped: 0 },
      digestItems: { created: 0, updated: 0, skipped: 0 },
    };

    for (const src of bundle.sources ?? []) {
      const idx = cloned.sources.findIndex((s) => s.id === src.id);
      if (idx === -1) {
        cloned.sources.push(src);
        summary.sources.created += 1;
      } else {
        cloned.sources[idx] = src;
        summary.sources.updated += 1;
      }
    }

    for (const top of bundle.topics ?? []) {
      const idx = cloned.topics.findIndex((t) => t.slug === top.slug);
      if (idx === -1) {
        cloned.topics.push(top);
        summary.topics.created += 1;
      } else {
        cloned.topics[idx] = top;
        summary.topics.updated += 1;
      }
    }

    for (const art of bundle.articles ?? []) {
      const idx = cloned.articles.findIndex((a) => a.id === art.id);
      if (idx === -1) {
        cloned.articles.unshift({ ...art, views: 0, likes: 0 });
        summary.articles.created += 1;
      } else {
        cloned.articles[idx] = {
          ...art,
          views: cloned.articles[idx].views,
          likes: cloned.articles[idx].likes,
        };
        summary.articles.updated += 1;
      }
    }

    for (const ev of bundle.coverageEvents ?? []) {
      const idx = cloned.coverageEvents.findIndex((e) => e.id === ev.id);
      if (idx === -1) {
        cloned.coverageEvents.push(ev);
        summary.coverageEvents.created += 1;
      } else {
        cloned.coverageEvents[idx] = ev;
        summary.coverageEvents.updated += 1;
      }
    }

    for (const bl of bundle.blindspots ?? []) {
      const idx = cloned.blindspots.findIndex((b) => b.id === bl.id);
      if (idx === -1) {
        cloned.blindspots.push(bl);
        summary.blindspots.created += 1;
      } else {
        cloned.blindspots[idx] = bl;
        summary.blindspots.updated += 1;
      }
    }

    for (const dig of bundle.digestItems ?? []) {
      const idx = cloned.digestItems.findIndex((d) => d.id === dig.id);
      if (idx === -1) {
        cloned.digestItems.push(dig);
        summary.digestItems.created += 1;
      } else {
        cloned.digestItems[idx] = dig;
        summary.digestItems.updated += 1;
      }
    }

    cloned.digestItems.sort((a, b) => a.order - b.order);
    saveLocalDbState(cloned);
    return summary;
  }

  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase.rpc('import_editorial_bundle', { bundle });
  assertNoSupabaseError(error, 'rpc.import_editorial_bundle');
  return data as ImportBundleSummary;
}
