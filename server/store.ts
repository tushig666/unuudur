import fs from 'node:fs';
import path from 'node:path';
import type {
  Article,
  BlindspotEvent,
  CommentItem,
  CoverageEvent,
  DailyDigestItem,
  SiteSettings,
  SourcePublication,
  SystemStatus,
  TrendingTopic,
} from '../src/types/index.ts';
import type { AdminCredentialRecord } from './auth.ts';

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

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  breakingTickerEnabled: true,
  allowAnonymousComments: true,
};

// Preserved synthetic/demo traffic curves for Admin Analytics (/admin/analytics)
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

const DATA_DIR = path.resolve(import.meta.dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'unuudur-db.json');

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

let cachedState: DatabaseState | null = null;

export function getDbState(): DatabaseState {
  if (cachedState) return cachedState;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const content = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(content) as Partial<DatabaseState>;
      cachedState = normalizeLoadedState(parsed);
      return cachedState;
    }
  } catch (err) {
    console.error('Failed to load persistent DB file, initializing fallback state:', err);
  }

  cachedState = createEmptyInitialState();
  saveDbState(cachedState);
  return cachedState;
}

export function saveDbState(state: DatabaseState): void {
  cachedState = state;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to persist DB state:', err);
  }
}

export function resetContentKeepingAuth(): DatabaseState {
  const current = getDbState();
  // Preserve existing articles/sources rather than deleting user content; reset only volatile settings & real view counters if needed
  const refreshed: DatabaseState = {
    ...current,
    siteSettings: { ...DEFAULT_SITE_SETTINGS },
    analytics: structuredClone(DEFAULT_ANALYTICS),
  };
  saveDbState(refreshed);
  return refreshed;
}

export function getSystemStatus(): SystemStatus {
  const supabaseUrl = process.env.SUPABASE_URL?.trim() ?? '';
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  const supabaseConfigured = Boolean(supabaseUrl && supabaseServiceKey);

  return {
    storageMode: supabaseConfigured ? 'supabase-configured' : 'local-json',
    supabaseConfigured,
    supabaseUrlPresent: Boolean(supabaseUrl),
    supabaseServiceRolePresent: Boolean(supabaseServiceKey),
    databaseFile: 'data/unuudur-db.json',
  };
}
