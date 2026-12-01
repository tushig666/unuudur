import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import type {
  Article,
  ArticleSection,
  BlindspotEvent,
  CategorySlug,
  CommentItem,
  CoverageEvent,
  DailyDigestItem,
  PoliticalLean,
  RelatedSourceCoverage,
  SourcePublication,
  TrendingTopic,
} from '../src/types/index.ts';
import { getLeanPositionAndLabel } from '../src/utils/format.ts';
import {
  checkRateLimit,
  extractBearerToken,
  hashPasswordWithSalt,
  isSessionSecretConfigured,
  requireAdminAuth,
  revokeAdminToken,
  signAdminToken,
  verifyAdminTokenAsync,
  verifyPasswordScrypt,
  verifyTimingSafeString,
} from './auth.ts';
import {
  ConfigurationError,
  getSupabaseConfig,
  isProductionRuntime,
  isVercelRuntime,
} from './config.ts';
import {
  createArticleRecord,
  createPublicComment,
  createPublicCommentReply,
  deleteArticleRecord,
  deleteBlindspotRecord,
  deleteCommentRecord,
  deleteCoverageEventRecord,
  deleteDigestItemRecord,
  deleteSourceRecord,
  deleteTopicRecord,
  getAdminAuthRecord,
  getAdminDashboardData,
  getAllArticles,
  getArticleById,
  getExistingReferenceIds,
  getPublicBootstrapData,
  getSourceById,
  getAllSources,
  getSystemStatus,
  importEditorialBundleAtomic,
  listBlindspots,
  listCoverageEvents,
  listDigestItems,
  listTopics,
  moderateCommentRecord,
  recordArticleView,
  resetContentKeepingAuth,
  saveAdminAuthRecord,
  saveBlindspotRecord,
  saveCoverageEventRecord,
  saveDigestItemRecord,
  saveSourceRecord,
  saveTopicRecord,
  toggleArticleLike,
  toggleCommentOrReplyLike,
  updateArticleRecord,
  updateSiteSettingsRecord,
  type ImportBundleInput,
} from './store.ts';

export const VALID_CATEGORIES = new Set<CategorySlug>([
  'mongolia',
  'world',
  'politics',
  'economy',
  'business',
  'technology',
  'society',
  'science',
  'sports',
  'culture',
  'hov-jiv',
]);

export const VALID_LEANS = new Set<PoliticalLean>([
  'left',
  'center-left',
  'center',
  'center-right',
  'right',
]);

export const VALID_STATUSES = new Set<Article['status']>(['published', 'draft', 'unpublished']);
export const VALID_BLINDSPOT_TYPES = new Set<BlindspotEvent['blindspotType']>([
  'domestic-focus',
  'international-focus',
  'niche-focus',
]);
export const VALID_DIGEST_SECTIONS = new Set<DailyDigestItem['section']>([
  'Гол үйл явдал',
  'Дотоод мэдээ',
  'Дэлхий дахин',
  'Эдийн засаг',
  'Технологи',
]);

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{2,120}$/;

function parseOptionalNonNegInt(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.floor(num);
}

export function isSafeImageOrUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/uploads/articles/')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function isSafeHttpUrl(url: unknown): string | null {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
const LOCAL_ARTICLE_UPLOADS_DIR = path.resolve(APP_DIR, '..', 'data', 'uploads', 'articles');

type AllowedImageFormat = {
  ext: 'jpg' | 'png' | 'webp';
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
};

function detectImageFormatFromMagicBytes(buf: Buffer): AllowedImageFormat | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

const ensuredSupabaseBuckets = new Set<string>();

export async function ensureSupabaseStorageBucket(sb: {
  url: string;
  serviceRoleKey: string;
  storageBucket: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cacheKey = `${sb.url}::${sb.storageBucket}`;
  if (ensuredSupabaseBuckets.has(cacheKey)) {
    return { ok: true };
  }

  try {
    const checkRes = await fetch(`${sb.url}/storage/v1/bucket/${sb.storageBucket}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${sb.serviceRoleKey}`,
        apikey: sb.serviceRoleKey,
      },
    });

    if (checkRes.ok) {
      ensuredSupabaseBuckets.add(cacheKey);
      return { ok: true };
    }

    const checkBody = await checkRes.text().catch(() => '');
    const missingBucket =
      checkRes.status === 404 ||
      (checkRes.status === 400 && checkBody.toLowerCase().includes('not found'));

    if (!missingBucket) {
      console.error('Supabase Storage bucket lookup error:', checkRes.status, checkBody);
      return { ok: false, error: `Bucket шалгалтын алдаа (${checkRes.status}).` };
    }

    const createRes = await fetch(`${sb.url}/storage/v1/bucket`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sb.serviceRoleKey}`,
        apikey: sb.serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: sb.storageBucket,
        name: sb.storageBucket,
        public: true,
        file_size_limit: MAX_IMAGE_UPLOAD_BYTES,
        allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp'],
      }),
    });

    if (createRes.ok || createRes.status === 409) {
      ensuredSupabaseBuckets.add(cacheKey);
      return { ok: true };
    }

    const createErr = await createRes.text().catch(() => '');
    console.error('Supabase Storage auto-bucket creation failed:', createRes.status, createErr);
    return { ok: false, error: `Bucket үүсгэхэд алдаа гарлаа (${createRes.status}).` };
  } catch (err) {
    console.error('Supabase Storage bucket check network error:', err);
    return { ok: false, error: 'Supabase Storage сервертэй холбогдож чадсангүй.' };
  }
}

async function deleteUnreferencedArticleImage(
  imageUrl: string,
  remainingArticles: Article[]
): Promise<void> {
  if (!imageUrl) return;
  if (remainingArticles.some((a) => a.image === imageUrl)) {
    return;
  }

  if (imageUrl.startsWith('/uploads/articles/') && !isProductionRuntime()) {
    const fileName = path.basename(imageUrl);
    if (!fileName || fileName !== imageUrl.slice('/uploads/articles/'.length)) {
      return;
    }
    const targetPath = path.resolve(LOCAL_ARTICLE_UPLOADS_DIR, fileName);
    if (!targetPath.startsWith(LOCAL_ARTICLE_UPLOADS_DIR + path.sep)) {
      return;
    }
    try {
      if (fs.existsSync(targetPath)) {
        fs.unlinkSync(targetPath);
      }
    } catch {
      // Ignore non-fatal cleanup errors
    }
    return;
  }

  const sb = getSupabaseConfig();
  if (!sb) return;
  const publicPrefix = `${sb.url}/storage/v1/object/public/${sb.storageBucket}/`;
  if (!imageUrl.startsWith(publicPrefix)) return;
  const objectPath = imageUrl.slice(publicPrefix.length);
  if (!objectPath || objectPath.includes('..')) return;

  try {
    await fetch(`${sb.url}/storage/v1/object/${sb.storageBucket}/${objectPath}`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${sb.serviceRoleKey}`,
        apikey: sb.serviceRoleKey,
      },
    });
  } catch {
    // Ignore non-fatal cleanup errors
  }
}

function sanitizeStructuredBody(raw: unknown): ArticleSection[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const cleaned: ArticleSection[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const type = obj.type;
    if (type !== 'paragraph' && type !== 'heading' && type !== 'quote' && type !== 'image') {
      continue;
    }
    const content = typeof obj.content === 'string' ? obj.content.trim() : '';
    if (!content) continue;
    if (type === 'image') {
      const safeImg = isSafeImageOrUrl(content);
      if (!safeImg) continue;
      cleaned.push({
        type: 'image',
        content: safeImg,
        caption: typeof obj.caption === 'string' ? obj.caption.trim().slice(0, 300) : undefined,
      });
      continue;
    }
    cleaned.push({
      type,
      content: content.slice(0, 6000),
      caption: typeof obj.caption === 'string' ? obj.caption.trim().slice(0, 300) : undefined,
      author: typeof obj.author === 'string' ? obj.author.trim().slice(0, 120) : undefined,
    });
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function sanitizeRelatedSources(raw: unknown): RelatedSourceCoverage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: RelatedSourceCoverage[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const sourceId = typeof obj.sourceId === 'string' ? obj.sourceId.trim() : '';
    const headline = typeof obj.headline === 'string' ? obj.headline.trim() : '';
    const summary = typeof obj.summary === 'string' ? obj.summary.trim() : '';
    const publishedAt =
      typeof obj.publishedAt === 'string' && !Number.isNaN(Date.parse(obj.publishedAt))
        ? new Date(obj.publishedAt).toISOString()
        : new Date().toISOString();
    const url = isSafeHttpUrl(obj.url) ?? 'https://unuudur.mn';
    if (!sourceId || !headline) continue;
    cleaned.push({
      sourceId: sourceId.slice(0, 120),
      headline: headline.slice(0, 300),
      summary: summary.slice(0, 600),
      publishedAt,
      url,
    });
  }
  return cleaned;
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

function handleApiError(res: express.Response, err: unknown, fallbackMsg: string): void {
  if (err instanceof ConfigurationError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }
  console.error(fallbackMsg, err);
  res.status(500).json({ error: fallbackMsg });
}

type AsyncRouteHandler = (
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
) => Promise<void> | void;

function asyncRoute(handler: AsyncRouteHandler, errorMessage: string): express.RequestHandler {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch((err) => handleApiError(res, err, errorMessage));
  };
}

// ============================================================================
// BULK EDITORIAL IMPORT VALIDATION
// ============================================================================

export function validateImportBundle(
  raw: unknown,
  existingRefs: {
    sourceIds: Set<string>;
    topicSlugs: Set<string>;
    articleIds: Set<string>;
    eventIds: Set<string>;
  }
): { ok: true; bundle: ImportBundleInput } | { ok: false; errors: string[] } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Импортын өгөгдөл JSON объект байх ёстой.'] };
  }

  const input = raw as Record<string, unknown>;
  const errors: string[] = [];

  const rawSources = input.sources === undefined ? [] : input.sources;
  const rawTopics = input.topics === undefined ? [] : input.topics;
  const rawArticles = input.articles === undefined ? [] : input.articles;
  const rawEvents = input.coverageEvents === undefined ? [] : input.coverageEvents;
  const rawBlindspots = input.blindspots === undefined ? [] : input.blindspots;
  const rawDigest = input.digestItems === undefined ? [] : input.digestItems;

  if (!Array.isArray(rawSources)) errors.push('sources талбар массив байх ёстой.');
  if (!Array.isArray(rawTopics)) errors.push('topics талбар массив байх ёстой.');
  if (!Array.isArray(rawArticles)) errors.push('articles талбар массив байх ёстой.');
  if (!Array.isArray(rawEvents)) errors.push('coverageEvents талбар массив байх ёстой.');
  if (!Array.isArray(rawBlindspots)) errors.push('blindspots талбар массив байх ёстой.');
  if (!Array.isArray(rawDigest)) errors.push('digestItems талбар массив байх ёстой.');

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const totalItems =
    (rawSources as unknown[]).length +
    (rawTopics as unknown[]).length +
    (rawArticles as unknown[]).length +
    (rawEvents as unknown[]).length +
    (rawBlindspots as unknown[]).length +
    (rawDigest as unknown[]).length;

  if (totalItems === 0) {
    return { ok: false, errors: ['Импортын багц хоосон байна. Дор хаяж 1 бичлэг оруулна уу.'] };
  }

  const seenSourceIds = new Set<string>();
  const seenTopicSlugs = new Set<string>();
  const seenArticleIds = new Set<string>();
  const seenEventIds = new Set<string>();
  const seenBlindspotIds = new Set<string>();
  const seenDigestIds = new Set<string>();

  const validSources: SourcePublication[] = [];
  const validTopics: TrendingTopic[] = [];
  const validArticles: Article[] = [];
  const validEvents: CoverageEvent[] = [];
  const validBlindspots: BlindspotEvent[] = [];
  const validDigest: DailyDigestItem[] = [];

  // 1. Validate Sources
  (rawSources as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`sources[${idx}]: объект биш байна.`);
      return;
    }
    const s = item as Record<string, unknown>;
    const id = typeof s.id === 'string' ? s.id.trim() : '';
    const name = typeof s.name === 'string' ? s.name.trim() : '';
    if (!SAFE_ID_REGEX.test(id)) {
      errors.push(`sources[${idx}]: id буруу байна ("${id}").`);
      return;
    }
    if (seenSourceIds.has(id)) {
      errors.push(`sources[${idx}]: давхардсан id "${id}".`);
      return;
    }
    seenSourceIds.add(id);
    if (!name) {
      errors.push(`sources[${idx}] (${id}): name хоосон байна.`);
      return;
    }
    const lean = VALID_LEANS.has(s.lean as PoliticalLean) ? (s.lean as PoliticalLean) : null;
    if (!lean) {
      errors.push(`sources[${idx}] (${id}): lean буруу байна.`);
      return;
    }
    const categories = Array.isArray(s.categories) ? s.categories : [];
    const invalidCats = categories.filter((c) => !VALID_CATEGORIES.has(c as CategorySlug));
    if (invalidCats.length > 0) {
      errors.push(`sources[${idx}] (${id}): буруу ангилал ${invalidCats.join(', ')}.`);
      return;
    }
    const website = isSafeHttpUrl(s.website);
    if (!website) {
      errors.push(`sources[${idx}] (${id}): website хүчинтэй http(s) URL биш байна.`);
      return;
    }

    const { leanPosition, leanLabel } = getLeanPositionAndLabel(lean);
    validSources.push({
      id,
      name: name.slice(0, 120),
      shortCode:
        typeof s.shortCode === 'string' && s.shortCode.trim()
          ? s.shortCode.trim().toUpperCase().slice(0, 4)
          : 'ЭХ',
      country: s.country === 'Олон улс' ? 'Олон улс' : 'Монгол',
      countryDetail:
        typeof s.countryDetail === 'string' ? s.countryDetail.trim().slice(0, 120) : '',
      description:
        typeof s.description === 'string' ? s.description.trim().slice(0, 500) : '',
      ownershipDemo:
        typeof s.ownershipDemo === 'string'
          ? s.ownershipDemo.trim().slice(0, 200)
          : 'Бие даасан редакци',
      factualityDemoScore: Math.min(100, Math.max(0, Math.floor(Number(s.factualityDemoScore) || 85))),
      lean,
      leanPosition:
        typeof s.leanPosition === 'number'
          ? Math.max(-100, Math.min(100, Math.floor(s.leanPosition)))
          : leanPosition,
      leanLabel:
        typeof s.leanLabel === 'string' && s.leanLabel.trim()
          ? s.leanLabel.trim().slice(0, 60)
          : leanLabel,
      articleCount: Math.max(0, Math.floor(Number(s.articleCount) || 0)),
      categories: categories as CategorySlug[],
      website,
      status: s.status === 'inactive' ? 'inactive' : 'active',
      foundedYear:
        typeof s.foundedYear === 'string' ? s.foundedYear.trim().slice(0, 10) : '2026',
      methodologyNote:
        typeof s.methodologyNote === 'string'
          ? s.methodologyNote.trim().slice(0, 300)
          : 'Редакцийн шинжилгээний үзүүлэлт.',
    });
  });

  // 2. Validate Topics
  (rawTopics as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`topics[${idx}]: объект биш байна.`);
      return;
    }
    const t = item as Record<string, unknown>;
    const slug = typeof t.slug === 'string' ? t.slug.trim() : '';
    const title = typeof t.title === 'string' ? t.title.trim() : '';
    if (!SAFE_ID_REGEX.test(slug)) {
      errors.push(`topics[${idx}]: slug буруу байна ("${slug}").`);
      return;
    }
    if (seenTopicSlugs.has(slug)) {
      errors.push(`topics[${idx}]: давхардсан slug "${slug}".`);
      return;
    }
    seenTopicSlugs.add(slug);
    if (!title) {
      errors.push(`topics[${idx}] (${slug}): title хоосон байна.`);
      return;
    }
    if (!VALID_CATEGORIES.has(t.category as CategorySlug)) {
      errors.push(`topics[${idx}] (${slug}): буруу ангилал "${String(t.category)}".`);
      return;
    }
    const trendSeries = Array.isArray(t.trendSeries)
      ? t.trendSeries
          .filter((p): p is { day: string; mentions: number } => Boolean(p && typeof p === 'object'))
          .map((p) => ({
            day: String((p as Record<string, unknown>).day ?? '').slice(0, 30),
            mentions: Math.max(0, Math.floor(Number((p as Record<string, unknown>).mentions) || 0)),
          }))
      : [];

    validTopics.push({
      slug,
      title: title.slice(0, 180),
      description: typeof t.description === 'string' ? t.description.trim().slice(0, 600) : '',
      category: t.category as CategorySlug,
      articleCount: Math.max(0, Math.floor(Number(t.articleCount) || 0)),
      growthPercent: Math.floor(Number(t.growthPercent) || 0),
      trendSeries,
    });
  });

  const allKnownSourceIds = new Set([...existingRefs.sourceIds, ...seenSourceIds]);
  const allKnownTopicSlugs = new Set([...existingRefs.topicSlugs, ...seenTopicSlugs]);

  // First pass: collect event IDs and article IDs for cross-reference validation
  (rawEvents as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const id = typeof (item as Record<string, unknown>).id === 'string'
      ? ((item as Record<string, unknown>).id as string).trim()
      : '';
    if (!SAFE_ID_REGEX.test(id)) {
      errors.push(`coverageEvents[${idx}]: id буруу байна ("${id}").`);
      return;
    }
    if (seenEventIds.has(id)) {
      errors.push(`coverageEvents[${idx}]: давхардсан id "${id}".`);
      return;
    }
    seenEventIds.add(id);
  });

  const allKnownEventIds = new Set([...existingRefs.eventIds, ...seenEventIds]);

  // 3. Validate Articles
  (rawArticles as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`articles[${idx}]: объект биш байна.`);
      return;
    }
    const a = item as Record<string, unknown>;
    const id = typeof a.id === 'string' ? a.id.trim() : '';
    const title = typeof a.title === 'string' ? a.title.trim() : '';
    if (!SAFE_ID_REGEX.test(id)) {
      errors.push(`articles[${idx}]: id буруу байна ("${id}").`);
      return;
    }
    if (seenArticleIds.has(id)) {
      errors.push(`articles[${idx}]: давхардсан id "${id}".`);
      return;
    }
    seenArticleIds.add(id);
    if (!title) {
      errors.push(`articles[${idx}] (${id}): title хоосон байна.`);
      return;
    }
    if (!VALID_CATEGORIES.has(a.category as CategorySlug)) {
      errors.push(`articles[${idx}] (${id}): буруу ангилал "${String(a.category)}".`);
      return;
    }
    const sourceId = typeof a.sourceId === 'string' ? a.sourceId.trim() : '';
    if (!sourceId || !allKnownSourceIds.has(sourceId)) {
      errors.push(`articles[${idx}] (${id}): sourceId "${sourceId}" бүртгэлгүй байна.`);
      return;
    }
    const safeImage = isSafeImageOrUrl(a.image);
    if (!safeImage) {
      errors.push(`articles[${idx}] (${id}): image URL буруу эсвэл хоосон байна.`);
      return;
    }
    const status = VALID_STATUSES.has(a.status as Article['status'])
      ? (a.status as Article['status'])
      : 'published';

    const topicSlugs = Array.isArray(a.topicSlugs)
      ? a.topicSlugs.map((s) => String(s).trim()).filter(Boolean)
      : [];
    const unknownTopics = topicSlugs.filter((slug) => !allKnownTopicSlugs.has(slug));
    if (unknownTopics.length > 0) {
      errors.push(
        `articles[${idx}] (${id}): topicSlugs бүртгэлгүй сэдэв агуулж байна (${unknownTopics.join(', ')}).`
      );
      return;
    }

    const eventId = typeof a.eventId === 'string' && a.eventId.trim() ? a.eventId.trim() : undefined;
    if (eventId && !allKnownEventIds.has(eventId)) {
      errors.push(`articles[${idx}] (${id}): eventId "${eventId}" бүртгэлгүй байна.`);
      return;
    }

    const relatedSourcesRaw = Array.isArray(a.relatedSources) ? a.relatedSources : [];
    for (let rIdx = 0; rIdx < relatedSourcesRaw.length; rIdx++) {
      const rel = relatedSourcesRaw[rIdx] as Record<string, unknown>;
      const relSrcId = typeof rel?.sourceId === 'string' ? rel.sourceId.trim() : '';
      if (!relSrcId || !allKnownSourceIds.has(relSrcId)) {
        errors.push(`articles[${idx}] (${id}).relatedSources[${rIdx}]: sourceId "${relSrcId}" бүртгэлгүй.`);
        return;
      }
      if (!isSafeHttpUrl(rel?.url)) {
        errors.push(`articles[${idx}] (${id}).relatedSources[${rIdx}]: url буруу байна.`);
        return;
      }
    }

    const paragraphs = Array.isArray(a.content)
      ? a.content.map((p) => String(p).trim()).filter(Boolean)
      : [];
    const subtitle = typeof a.subtitle === 'string' ? a.subtitle.trim() : '';
    const content = paragraphs.length > 0 ? paragraphs : [subtitle || title];
    const summary =
      typeof a.summary === 'string' && a.summary.trim()
        ? a.summary.trim()
        : subtitle || content[0].slice(0, 160);

    const publishedAt =
      typeof a.publishedAt === 'string' && !Number.isNaN(Date.parse(a.publishedAt))
        ? new Date(a.publishedAt).toISOString()
        : new Date().toISOString();
    const updatedAt =
      typeof a.updatedAt === 'string' && !Number.isNaN(Date.parse(a.updatedAt))
        ? new Date(a.updatedAt).toISOString()
        : publishedAt;

    const matchedSrcName =
      validSources.find((s) => s.id === sourceId)?.name ??
      (typeof a.sourceName === 'string' && a.sourceName.trim() ? a.sourceName.trim() : 'ӨНӨӨДӨР.');

    validArticles.push({
      id,
      title: title.slice(0, 260),
      subtitle: subtitle.slice(0, 500),
      summary: summary.slice(0, 600),
      content,
      structuredBody: sanitizeStructuredBody(a.structuredBody),
      category: a.category as CategorySlug,
      author:
        typeof a.author === 'string' && a.author.trim()
          ? a.author.trim().slice(0, 100)
          : 'Редакцийн баг',
      sourceId,
      sourceName: matchedSrcName,
      image: safeImage,
      imageCaption:
        typeof a.imageCaption === 'string' && a.imageCaption.trim()
          ? a.imageCaption.trim().slice(0, 300)
          : undefined,
      publishedAt,
      updatedAt,
      readTimeMinutes: Math.max(1, Math.min(60, Math.floor(Number(a.readTimeMinutes) || 4))),
      tags: Array.isArray(a.tags)
        ? a.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
        : ['Монгол'],
      topicSlugs,
      eventId,
      views: 0,
      likes: 0,
      displayViewsOverride: parseOptionalNonNegInt(a.displayViewsOverride),
      displayLikesOverride: parseOptionalNonNegInt(a.displayLikesOverride),
      displayCommentsOverride: parseOptionalNonNegInt(a.displayCommentsOverride),
      isBreaking: Boolean(a.isBreaking),
      isTrending: Boolean(a.isTrending),
      isHeroFeatured: Boolean(a.isHeroFeatured),
      status,
      relatedSources: sanitizeRelatedSources(a.relatedSources),
    });
  });

  const allKnownArticleIds = new Set([...existingRefs.articleIds, ...seenArticleIds]);

  // 4. Validate Coverage Events
  (rawEvents as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`coverageEvents[${idx}]: объект биш байна.`);
      return;
    }
    const ev = item as Record<string, unknown>;
    const id = typeof ev.id === 'string' ? ev.id.trim() : '';
    const title = typeof ev.title === 'string' ? ev.title.trim() : '';
    if (!id || !title) {
      errors.push(`coverageEvents[${idx}]: id болон title шаардлагатай.`);
      return;
    }
    if (!VALID_CATEGORIES.has(ev.category as CategorySlug)) {
      errors.push(`coverageEvents[${idx}] (${id}): буруу ангилал.`);
      return;
    }
    const primaryArticleId =
      typeof ev.primaryArticleId === 'string' ? ev.primaryArticleId.trim() : '';
    if (!primaryArticleId || !allKnownArticleIds.has(primaryArticleId)) {
      errors.push(
        `coverageEvents[${idx}] (${id}): primaryArticleId "${primaryArticleId}" бүртгэлгүй байна.`
      );
      return;
    }

    const rawCovs = Array.isArray(ev.coverages) ? ev.coverages : [];
    for (let cIdx = 0; cIdx < rawCovs.length; cIdx++) {
      const cov = rawCovs[cIdx] as Record<string, unknown>;
      const covSrc = typeof cov?.sourceId === 'string' ? cov.sourceId.trim() : '';
      if (!covSrc || !allKnownSourceIds.has(covSrc)) {
        errors.push(`coverageEvents[${idx}] (${id}).coverages[${cIdx}]: sourceId "${covSrc}" бүртгэлгүй.`);
        return;
      }
      if (!isSafeHttpUrl(cov?.url)) {
        errors.push(`coverageEvents[${idx}] (${id}).coverages[${cIdx}]: url буруу байна.`);
        return;
      }
    }

    const distObj = (ev.distribution && typeof ev.distribution === 'object'
      ? ev.distribution
      : {}) as Record<string, unknown>;
    const timeline = Array.isArray(ev.timeline)
      ? ev.timeline
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
          .map((p) => ({
            time: String(p.time ?? ''),
            mongolianOutlets: Math.max(0, Math.floor(Number(p.mongolianOutlets) || 0)),
            internationalOutlets: Math.max(0, Math.floor(Number(p.internationalOutlets) || 0)),
          }))
      : [];

    validEvents.push({
      id,
      title: title.slice(0, 260),
      summary: typeof ev.summary === 'string' ? ev.summary.trim().slice(0, 800) : '',
      category: ev.category as CategorySlug,
      updatedAt:
        typeof ev.updatedAt === 'string' && !Number.isNaN(Date.parse(ev.updatedAt))
          ? new Date(ev.updatedAt).toISOString()
          : new Date().toISOString(),
      totalArticles: Math.max(0, Math.floor(Number(ev.totalArticles) || 0)),
      publicationCount: Math.max(0, Math.floor(Number(ev.publicationCount) || 0)),
      distribution: {
        left: Math.max(0, Math.min(100, Math.floor(Number(distObj.left) || 0))),
        center: Math.max(0, Math.min(100, Math.floor(Number(distObj.center) || 0))),
        right: Math.max(0, Math.min(100, Math.floor(Number(distObj.right) || 0))),
      },
      timeline,
      coverages: sanitizeRelatedSources(rawCovs),
      primaryArticleId,
    });
  });

  // 5. Validate Blindspots
  (rawBlindspots as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`blindspots[${idx}]: объект биш байна.`);
      return;
    }
    const bl = item as Record<string, unknown>;
    const id = typeof bl.id === 'string' ? bl.id.trim() : '';
    const title = typeof bl.title === 'string' ? bl.title.trim() : '';
    if (!SAFE_ID_REGEX.test(id)) {
      errors.push(`blindspots[${idx}]: id буруу байна ("${id}").`);
      return;
    }
    if (seenBlindspotIds.has(id)) {
      errors.push(`blindspots[${idx}]: давхардсан id "${id}".`);
      return;
    }
    seenBlindspotIds.add(id);
    if (!title) {
      errors.push(`blindspots[${idx}] (${id}): title хоосон байна.`);
      return;
    }
    if (!VALID_CATEGORIES.has(bl.category as CategorySlug)) {
      errors.push(`blindspots[${idx}] (${id}): буруу ангилал.`);
      return;
    }
    if (!VALID_BLINDSPOT_TYPES.has(bl.blindspotType as BlindspotEvent['blindspotType'])) {
      errors.push(`blindspots[${idx}] (${id}): blindspotType буруу байна.`);
      return;
    }
    const primaryArticleId =
      typeof bl.primaryArticleId === 'string' ? bl.primaryArticleId.trim() : '';
    if (!primaryArticleId || !allKnownArticleIds.has(primaryArticleId)) {
      errors.push(
        `blindspots[${idx}] (${id}): primaryArticleId "${primaryArticleId}" бүртгэлгүй байна.`
      );
      return;
    }

    const relArticlesRaw = Array.isArray(bl.relatedArticles) ? bl.relatedArticles : [];
    const relArticles: BlindspotEvent['relatedArticles'] = [];
    for (let rIdx = 0; rIdx < relArticlesRaw.length; rIdx++) {
      const rel = relArticlesRaw[rIdx] as Record<string, unknown>;
      const relSrcId = typeof rel?.sourceId === 'string' ? rel.sourceId.trim() : '';
      if (!relSrcId || !allKnownSourceIds.has(relSrcId)) {
        errors.push(`blindspots[${idx}] (${id}).relatedArticles[${rIdx}]: sourceId "${relSrcId}" бүртгэлгүй.`);
        return;
      }
      const relArtId =
        typeof rel.articleId === 'string' && rel.articleId.trim()
          ? rel.articleId.trim()
          : undefined;
      if (relArtId && !allKnownArticleIds.has(relArtId)) {
        errors.push(`blindspots[${idx}] (${id}).relatedArticles[${rIdx}]: articleId "${relArtId}" бүртгэлгүй.`);
        return;
      }
      relArticles.push({
        sourceId: relSrcId,
        sourceName: String(rel.sourceName ?? relSrcId),
        headline: String(rel.headline ?? ''),
        publishedAt:
          typeof rel.publishedAt === 'string' && !Number.isNaN(Date.parse(rel.publishedAt))
            ? new Date(rel.publishedAt).toISOString()
            : new Date().toISOString(),
        articleId: relArtId,
      });
    }

    const distObj = (bl.distribution && typeof bl.distribution === 'object'
      ? bl.distribution
      : {}) as Record<string, unknown>;
    const timeline = Array.isArray(bl.timeline)
      ? bl.timeline
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === 'object'))
          .map((p) => ({
            time: String(p.time ?? ''),
            count: Math.max(0, Math.floor(Number(p.count) || 0)),
          }))
      : [];

    validBlindspots.push({
      id,
      title: title.slice(0, 260),
      summary: typeof bl.summary === 'string' ? bl.summary.trim().slice(0, 800) : '',
      category: bl.category as CategorySlug,
      blindspotType: bl.blindspotType as BlindspotEvent['blindspotType'],
      blindspotLabel: typeof bl.blindspotLabel === 'string' ? bl.blindspotLabel.trim().slice(0, 120) : '',
      publicationCount: Math.max(0, Math.floor(Number(bl.publicationCount) || 0)),
      totalTrackedOutlets: Math.max(1, Math.floor(Number(bl.totalTrackedOutlets) || 1)),
      coverageSharePercent: Math.max(0, Math.min(100, Math.floor(Number(bl.coverageSharePercent) || 0))),
      distribution: {
        mongolian: Math.max(0, Math.min(100, Math.floor(Number(distObj.mongolian) || 0))),
        international: Math.max(0, Math.min(100, Math.floor(Number(distObj.international) || 0))),
        independent: Math.max(0, Math.min(100, Math.floor(Number(distObj.independent) || 0))),
      },
      publishedWindow: typeof bl.publishedWindow === 'string' ? bl.publishedWindow.trim().slice(0, 80) : '',
      timeline,
      relatedArticles: relArticles,
      primaryArticleId,
    });
  });

  // 6. Validate Daily Digest Items
  (rawDigest as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') {
      errors.push(`digestItems[${idx}]: объект биш байна.`);
      return;
    }
    const d = item as Record<string, unknown>;
    const id = typeof d.id === 'string' ? d.id.trim() : '';
    const title = typeof d.title === 'string' ? d.title.trim() : '';
    if (!SAFE_ID_REGEX.test(id)) {
      errors.push(`digestItems[${idx}]: id буруу байна ("${id}").`);
      return;
    }
    if (seenDigestIds.has(id)) {
      errors.push(`digestItems[${idx}]: давхардсан id "${id}".`);
      return;
    }
    seenDigestIds.add(id);
    if (!title) {
      errors.push(`digestItems[${idx}] (${id}): title хоосон байна.`);
      return;
    }
    if (!VALID_DIGEST_SECTIONS.has(d.section as DailyDigestItem['section'])) {
      errors.push(`digestItems[${idx}] (${id}): буруу section "${String(d.section)}".`);
      return;
    }
    const articleId = typeof d.articleId === 'string' ? d.articleId.trim() : '';
    if (!articleId || !allKnownArticleIds.has(articleId)) {
      errors.push(`digestItems[${idx}] (${id}): articleId "${articleId}" бүртгэлгүй байна.`);
      return;
    }

    validDigest.push({
      id,
      order: Math.max(1, Math.floor(Number(d.order) || idx + 1)),
      section: d.section as DailyDigestItem['section'],
      title: title.slice(0, 260),
      summary: typeof d.summary === 'string' ? d.summary.trim().slice(0, 600) : '',
      keyTakeaway: typeof d.keyTakeaway === 'string' ? d.keyTakeaway.trim().slice(0, 500) : '',
      articleId,
      sourceCount: Math.max(1, Math.floor(Number(d.sourceCount) || 1)),
      publishedAt:
        typeof d.publishedAt === 'string' && !Number.isNaN(Date.parse(d.publishedAt))
          ? new Date(d.publishedAt).toISOString()
          : new Date().toISOString(),
    });
  });

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    bundle: {
      sources: validSources,
      topics: validTopics,
      articles: validArticles,
      coverageEvents: validEvents,
      blindspots: validBlindspots,
      digestItems: validDigest,
    },
  };
}

// ============================================================================
// EXPRESS APP FACTORY (Shared by local server.ts and Vercel api/index.ts)
// ============================================================================

export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '5mb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Serve local article image uploads ONLY in non-production local dev
  if (!isProductionRuntime() && !isVercelRuntime()) {
    if (!fs.existsSync(LOCAL_ARTICLE_UPLOADS_DIR)) {
      fs.mkdirSync(LOCAL_ARTICLE_UPLOADS_DIR, { recursive: true });
    }
    app.use(
      '/uploads/articles',
      express.static(LOCAL_ARTICLE_UPLOADS_DIR, {
        maxAge: '7d',
        fallthrough: true,
      }),
      (_req, res) => {
        res.status(404).json({ error: 'Зураг олдсонгүй.' });
      }
    );
  }

  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  // =========================================================================
  // HEALTH CHECK
  // =========================================================================

  app.get('/api/health', (_req, res) => {
    const status = getSystemStatus();
    const sessionSecretReady = isSessionSecretConfigured();
    const ready = !isProductionRuntime() || (status.supabaseConfigured && sessionSecretReady);
    res.status(ready ? 200 : 503).json({
      ok: ready,
      runtime: isVercelRuntime() ? 'vercel-serverless' : 'node-server',
      environment: isProductionRuntime() ? 'production' : 'development',
      systemStatus: status,
      sessionSecretConfigured: sessionSecretReady,
    });
  });

  // =========================================================================
  // PUBLIC API ROUTES (No authentication required; sanitized outputs only)
  // =========================================================================

  app.get(
    '/api/public/bootstrap',
    asyncRoute(async (_req, res) => {
      const data = await getPublicBootstrapData();
      res.json(data);
    }, 'Нийтийн мэдээлэл татах үед алдаа гарлаа.')
  );

  app.post(
    '/api/public/articles/:id/view',
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const displayedViews = await recordArticleView(id);
      if (displayedViews === null) {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }
      res.json({ articleId: id, views: displayedViews });
    }, 'Үзэлт бүртгэх үед алдаа гарлаа.')
  );

  app.post(
    '/api/public/articles/:id/like',
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const action = req.body?.action === 'unlike' ? 'unlike' : 'like';
      const displayedLikes = await toggleArticleLike(id, action);
      if (displayedLikes === null) {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }
      res.json({ articleId: id, likes: displayedLikes });
    }, 'Таалагдлаа бүртгэх үед алдаа гарлаа.')
  );

  app.post(
    '/api/public/articles/:id/comments',
    asyncRoute(async (req, res) => {
      const ip = getClientIp(req);
      const limit = checkRateLimit(`pub-comment:${ip}`, 15, 60_000);
      if (!limit.allowed) {
        res.status(429).json({ error: 'Түр хүлээгээд дахин оролдоно уу.' });
        return;
      }

      const id = String(req.params.id ?? '');
      const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      const rawAuthor = typeof req.body?.authorName === 'string' ? req.body.authorName.trim() : '';

      if (rawContent.length < 3 || rawContent.length > 800) {
        res.status(400).json({ error: 'Сэтгэгдэл 3–800 тэмдэгтийн хооронд байх ёстой.' });
        return;
      }

      const cleanName = rawAuthor.slice(0, 40);
      const newComment: CommentItem = {
        id: `cmt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        articleId: id,
        authorName: cleanName || 'Зочин уншигч',
        isAnonymous: !cleanName,
        content: rawContent,
        createdAt: new Date().toISOString(),
        likes: 0,
        status: 'approved',
        replies: [],
      };

      const result = await createPublicComment(id, newComment);
      if (result.status === 'forbidden') {
        res.status(403).json({ error: 'Сэтгэгдэл бичих функц түр хаалттай байна.' });
        return;
      }
      if (result.status !== 'ok') {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }
      res.status(201).json({ comment: result.comment, commentCount: result.commentCount });
    }, 'Сэтгэгдэл хадгалах үед алдаа гарлаа.')
  );

  app.post(
    '/api/public/comments/:commentId/replies',
    asyncRoute(async (req, res) => {
      const ip = getClientIp(req);
      const limit = checkRateLimit(`pub-reply:${ip}`, 20, 60_000);
      if (!limit.allowed) {
        res.status(429).json({ error: 'Түр хүлээгээд дахин оролдоно уу.' });
        return;
      }

      const commentId = String(req.params.commentId ?? '');
      const rawContent = typeof req.body?.content === 'string' ? req.body.content.trim() : '';
      const rawAuthor = typeof req.body?.authorName === 'string' ? req.body.authorName.trim() : '';

      if (rawContent.length < 2 || rawContent.length > 600) {
        res.status(400).json({ error: 'Хариу сэтгэгдэл 2–600 тэмдэгт байх ёстой.' });
        return;
      }

      const cleanName = rawAuthor.slice(0, 40);
      const reply = {
        id: `rep-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        authorName: cleanName || 'Зочин уншигч',
        isAnonymous: !cleanName,
        content: rawContent,
        createdAt: new Date().toISOString(),
        likes: 0,
      };

      const result = await createPublicCommentReply(commentId, reply);
      if (result.status === 'forbidden') {
        res.status(403).json({ error: 'Сэтгэгдэл бичих функц түр хаалттай байна.' });
        return;
      }
      if (result.status !== 'ok') {
        res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
        return;
      }
      res.status(201).json({ comment: result.comment, commentCount: result.commentCount });
    }, 'Хариу сэтгэгдэл хадгалах үед алдаа гарлаа.')
  );

  app.post(
    '/api/public/comments/:commentId/like',
    asyncRoute(async (req, res) => {
      const commentId = String(req.params.commentId ?? '');
      const action = req.body?.action === 'unlike' ? 'unlike' : 'like';
      const updatedLikes = await toggleCommentOrReplyLike(commentId, action);
      if (updatedLikes === null) {
        res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
        return;
      }
      res.json({ id: commentId, likes: updatedLikes });
    }, 'Сэтгэгдлийн лайк хадгалах үед алдаа гарлаа.')
  );

  // =========================================================================
  // ADMIN AUTH ROUTES
  // =========================================================================

  app.get(
    '/api/admin/auth/status',
    asyncRoute(async (req, res) => {
      const envPassword = process.env.ADMIN_PASSWORD?.trim();
      const envEmail = process.env.ADMIN_EMAIL?.trim() || 'admin@unuudur.mn';
      const dbAuth = envPassword ? null : await getAdminAuthRecord();
      const configured = Boolean(envPassword || dbAuth);

      let verified = null;
      const token = extractBearerToken(req);
      if (token) {
        try {
          verified = await verifyAdminTokenAsync(token);
        } catch (err) {
          if (!(err instanceof ConfigurationError)) throw err;
        }
      }

      res.json({
        configured,
        mode: configured ? 'login' : 'setup_required',
        authenticated: Boolean(verified),
        adminEmail: verified
          ? verified.sub
          : envPassword
            ? envEmail
            : dbAuth?.adminEmail,
        authSource: envPassword ? 'env' : 'database',
      });
    }, 'Админ баталгаажуулалтын төлөв шалгахад алдаа гарлаа.')
  );

  app.post(
    '/api/admin/auth/setup',
    asyncRoute(async (req, res) => {
      const ip = getClientIp(req);
      const limit = checkRateLimit(`admin-setup:${ip}`, 10, 15 * 60_000);
      if (!limit.allowed) {
        res.status(429).json({ error: 'Хэт олон оролдлого хийлээ. Түр хүлээнэ үү.' });
        return;
      }

      const existingDbAuth = await getAdminAuthRecord();
      if (process.env.ADMIN_PASSWORD?.trim() || existingDbAuth) {
        res.status(403).json({
          error: 'Админ бүртгэл аль хэдийн тохируулагдсан байна. Нэвтрэх хэсгийг ашиглана уу.',
        });
        return;
      }

      const email =
        typeof req.body?.email === 'string' && req.body.email.trim()
          ? req.body.email.trim().toLowerCase()
          : 'admin@unuudur.mn';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        res.status(400).json({ error: 'Хүчинтэй имэйл хаяг оруулна уу.' });
        return;
      }
      if (password.length < 8 || password.length > 128) {
        res.status(400).json({ error: 'Нууц үг дор хаяж 8 тэмдэгт байх ёстой.' });
        return;
      }

      const { salt, hash } = hashPasswordWithSalt(password);
      await saveAdminAuthRecord({
        adminEmail: email,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
      });

      const token = signAdminToken(email);
      res.status(201).json({ token, adminEmail: email });
    }, 'Анхны админ эрх үүсгэх үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/auth/login',
    asyncRoute(async (req, res) => {
      const ip = getClientIp(req);
      const limit = checkRateLimit(`admin-login:${ip}`, 12, 15 * 60_000);
      if (!limit.allowed) {
        res.status(429).json({
          error: `Олон удаа буруу оролдсон тул ${limit.retryAfterSec} секундийн дараа дахин оролдоно уу.`,
        });
        return;
      }

      const envPassword = process.env.ADMIN_PASSWORD?.trim();
      const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@unuudur.mn').toLowerCase();
      const dbAuth = envPassword ? null : await getAdminAuthRecord();

      if (!envPassword && !dbAuth) {
        res.status(409).json({ error: 'Админ нууц үг хараахан тохируулагдаагүй байна.' });
        return;
      }

      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!email || !password) {
        res.status(400).json({ error: 'Имэйл болон нууц үгээ оруулна уу.' });
        return;
      }

      let valid = false;
      if (envPassword) {
        const emailOk = verifyTimingSafeString(email, envEmail);
        const passOk = verifyTimingSafeString(password, envPassword);
        valid = emailOk && passOk;
      } else if (dbAuth) {
        const emailOk = verifyTimingSafeString(email, dbAuth.adminEmail.toLowerCase());
        const passOk = verifyPasswordScrypt(password, dbAuth.passwordSalt, dbAuth.passwordHash);
        valid = emailOk && passOk;
      }

      if (!valid) {
        res.status(401).json({ error: 'Имэйл эсвэл нууц үг буруу байна.' });
        return;
      }

      const token = signAdminToken(email);
      res.json({ token, adminEmail: email });
    }, 'Админ нэвтрэх үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/auth/logout',
    asyncRoute(async (req, res) => {
      const token = extractBearerToken(req);
      if (token) {
        await revokeAdminToken(token);
      }
      res.json({ ok: true });
    }, 'Системээс гарах үед алдаа гарлаа.')
  );

  // =========================================================================
  // PROTECTED ADMIN DASHBOARD & ARTICLES CRUD
  // =========================================================================

  app.get(
    '/api/admin/dashboard',
    requireAdminAuth,
    asyncRoute(async (_req, res) => {
      const data = await getAdminDashboardData();
      res.json(data);
    }, 'Админ самбарын өгөгдөл татах үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/articles',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const payload = req.body as Partial<Article>;
      const title = typeof payload.title === 'string' ? payload.title.trim() : '';
      if (!title) {
        res.status(400).json({ error: 'Нийтлэлийн гарчиг хоосон байж болохгүй.' });
        return;
      }

      const category = VALID_CATEGORIES.has(payload.category as CategorySlug)
        ? (payload.category as CategorySlug)
        : 'mongolia';
      const status = VALID_STATUSES.has(payload.status as Article['status'])
        ? (payload.status as Article['status'])
        : 'draft';

      const sourceId = typeof payload.sourceId === 'string' ? payload.sourceId : 'unuudur';
      const matchedSource = await getSourceById(sourceId);

      const paragraphs = Array.isArray(payload.content)
        ? payload.content.map((p) => String(p).trim()).filter(Boolean)
        : [];
      const subtitle = typeof payload.subtitle === 'string' ? payload.subtitle.trim() : '';
      const content = paragraphs.length > 0 ? paragraphs : [subtitle || title];
      const summary =
        typeof payload.summary === 'string' && payload.summary.trim()
          ? payload.summary.trim()
          : subtitle || content[0].slice(0, 160);

      const now = new Date().toISOString();
      const newArticle: Article = {
        id:
          typeof payload.id === 'string' && /^art-[a-zA-Z0-9_-]+$/.test(payload.id)
            ? payload.id
            : `art-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        title: title.slice(0, 260),
        subtitle: subtitle.slice(0, 500),
        summary: summary.slice(0, 600),
        content,
        structuredBody: sanitizeStructuredBody(payload.structuredBody),
        category,
        author:
          typeof payload.author === 'string' && payload.author.trim()
            ? payload.author.trim().slice(0, 100)
            : 'Редакцийн баг',
        sourceId: matchedSource?.id ?? sourceId,
        sourceName:
          matchedSource?.name ??
          (typeof payload.sourceName === 'string' && payload.sourceName.trim()
            ? payload.sourceName.trim()
            : 'ӨНӨӨДӨР.'),
        image:
          isSafeImageOrUrl(payload.image) ??
          '/src/assets/images/hero_ulaanbaatar_skyline_1796001828320.jpg',
        imageCaption:
          typeof payload.imageCaption === 'string' && payload.imageCaption.trim()
            ? payload.imageCaption.trim().slice(0, 300)
            : undefined,
        publishedAt:
          typeof payload.publishedAt === 'string' && !Number.isNaN(Date.parse(payload.publishedAt))
            ? new Date(payload.publishedAt).toISOString()
            : now,
        updatedAt: now,
        readTimeMinutes: Math.max(1, Math.min(60, Math.floor(Number(payload.readTimeMinutes) || 4))),
        tags: Array.isArray(payload.tags)
          ? payload.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
          : ['Монгол'],
        topicSlugs: Array.isArray(payload.topicSlugs)
          ? payload.topicSlugs.map((t) => String(t).trim()).filter(Boolean)
          : [],
        eventId:
          typeof payload.eventId === 'string' && payload.eventId.trim()
            ? payload.eventId.trim()
            : undefined,
        views: 0,
        likes: 0,
        displayViewsOverride: parseOptionalNonNegInt(payload.displayViewsOverride),
        displayLikesOverride: parseOptionalNonNegInt(payload.displayLikesOverride),
        displayCommentsOverride: parseOptionalNonNegInt(payload.displayCommentsOverride),
        isBreaking: Boolean(payload.isBreaking),
        isTrending: Boolean(payload.isTrending),
        isHeroFeatured: Boolean(payload.isHeroFeatured),
        status,
        relatedSources: sanitizeRelatedSources(payload.relatedSources),
      };

      const saved = await createArticleRecord(newArticle);
      res.status(201).json({ article: saved });
    }, 'Нийтлэл үүсгэх үед алдаа гарлаа.')
  );

  app.put(
    '/api/admin/articles/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const existing = await getArticleById(id);
      if (!existing) {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }

      const payload = req.body as Partial<Article>;
      const title = typeof payload.title === 'string' ? payload.title.trim() : existing.title;
      if (!title) {
        res.status(400).json({ error: 'Нийтлэлийн гарчиг хоосон байж болохгүй.' });
        return;
      }

      const category = VALID_CATEGORIES.has(payload.category as CategorySlug)
        ? (payload.category as CategorySlug)
        : existing.category;
      const status = VALID_STATUSES.has(payload.status as Article['status'])
        ? (payload.status as Article['status'])
        : existing.status;
      const sourceId = typeof payload.sourceId === 'string' ? payload.sourceId : existing.sourceId;
      const matchedSource = await getSourceById(sourceId);

      const paragraphs = Array.isArray(payload.content)
        ? payload.content.map((p) => String(p).trim()).filter(Boolean)
        : existing.content;
      const subtitle =
        typeof payload.subtitle === 'string' ? payload.subtitle.trim() : existing.subtitle;
      const content = paragraphs.length > 0 ? paragraphs : [subtitle || title];
      const summary =
        typeof payload.summary === 'string' && payload.summary.trim()
          ? payload.summary.trim()
          : subtitle || content[0].slice(0, 160);

      const nextStructuredBody =
        payload.structuredBody !== undefined
          ? sanitizeStructuredBody(payload.structuredBody)
          : existing.structuredBody;

      const nextEventId =
        'eventId' in payload
          ? typeof payload.eventId === 'string' && payload.eventId.trim()
            ? payload.eventId.trim()
            : undefined
          : existing.eventId;

      const nextPublishedAt =
        typeof payload.publishedAt === 'string' && !Number.isNaN(Date.parse(payload.publishedAt))
          ? new Date(payload.publishedAt).toISOString()
          : existing.publishedAt;

      const nextRelatedSources =
        'relatedSources' in payload && Array.isArray(payload.relatedSources)
          ? sanitizeRelatedSources(payload.relatedSources)
          : existing.relatedSources;

      const updated: Article = {
        ...existing,
        title: title.slice(0, 260),
        subtitle: subtitle.slice(0, 500),
        summary: summary.slice(0, 600),
        content,
        structuredBody: nextStructuredBody,
        category,
        author:
          typeof payload.author === 'string' && payload.author.trim()
            ? payload.author.trim().slice(0, 100)
            : existing.author,
        sourceId: matchedSource?.id ?? sourceId,
        sourceName: matchedSource?.name ?? existing.sourceName,
        image: isSafeImageOrUrl(payload.image) ?? existing.image,
        imageCaption:
          'imageCaption' in payload
            ? typeof payload.imageCaption === 'string' && payload.imageCaption.trim()
              ? payload.imageCaption.trim().slice(0, 300)
              : undefined
            : existing.imageCaption,
        publishedAt: nextPublishedAt,
        readTimeMinutes:
          typeof payload.readTimeMinutes === 'number'
            ? Math.max(1, Math.min(60, Math.floor(payload.readTimeMinutes)))
            : existing.readTimeMinutes,
        tags: Array.isArray(payload.tags)
          ? payload.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
          : existing.tags,
        topicSlugs: Array.isArray(payload.topicSlugs)
          ? payload.topicSlugs.map((t) => String(t).trim()).filter(Boolean)
          : existing.topicSlugs,
        eventId: nextEventId,
        relatedSources: nextRelatedSources,
        isBreaking:
          typeof payload.isBreaking === 'boolean' ? payload.isBreaking : existing.isBreaking,
        isTrending:
          typeof payload.isTrending === 'boolean' ? payload.isTrending : existing.isTrending,
        isHeroFeatured:
          typeof payload.isHeroFeatured === 'boolean'
            ? payload.isHeroFeatured
            : existing.isHeroFeatured,
        status,
        views: existing.views,
        likes: existing.likes,
        displayViewsOverride:
          'displayViewsOverride' in payload
            ? parseOptionalNonNegInt(payload.displayViewsOverride)
            : existing.displayViewsOverride ?? null,
        displayLikesOverride:
          'displayLikesOverride' in payload
            ? parseOptionalNonNegInt(payload.displayLikesOverride)
            : existing.displayLikesOverride ?? null,
        displayCommentsOverride:
          'displayCommentsOverride' in payload
            ? parseOptionalNonNegInt(payload.displayCommentsOverride)
            : existing.displayCommentsOverride ?? null,
        updatedAt: new Date().toISOString(),
      };

      const saved = await updateArticleRecord(updated);
      if (existing.image && existing.image !== saved.image) {
        const remaining = await getAllArticles();
        void deleteUnreferencedArticleImage(existing.image, remaining);
      }
      res.json({ article: saved });
    }, 'Нийтлэл шинэчлэх үед алдаа гарлаа.')
  );

  // Admin custom article image upload (Supabase Storage required in production; local dev fallback only in dev)
  app.post(
    '/api/admin/uploads/article-image',
    requireAdminAuth,
    (req, res, next) => {
      express.raw({
        type: ['image/jpeg', 'image/png', 'image/webp'],
        limit: MAX_IMAGE_UPLOAD_BYTES,
      })(req, res, (err: unknown) => {
        if (err) {
          const status = (err as { status?: number })?.status;
          if (status === 413) {
            res.status(413).json({ error: 'Зургийн хэмжээ 10 MB-аас хэтрэхгүй байх ёстой.' });
            return;
          }
          res.status(400).json({ error: 'Зөвхөн JPG, JPEG, PNG, WEBP зураг оруулна уу.' });
          return;
        }
        next();
      });
    },
    asyncRoute(async (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({
          error:
            'Хоосон эсвэл дэмжигдээгүй файл байна. Зөвхөн JPG, JPEG, PNG, WEBP (дээд тал нь 10 MB) зөвшөөрөгдөнө.',
        });
        return;
      }

      if (req.body.length > MAX_IMAGE_UPLOAD_BYTES) {
        res.status(413).json({ error: 'Зургийн хэмжээ 10 MB-аас хэтрэхгүй байх ёстой.' });
        return;
      }

      const detected = detectImageFormatFromMagicBytes(req.body);
      if (!detected) {
        res.status(400).json({
          error: 'Файлын төрөл хүчингүй байна. Зөвхөн бодит JPG, JPEG, PNG, WEBP зураг байршуулна уу.',
        });
        return;
      }

      const filename = `article-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${detected.ext}`;
      const sb = getSupabaseConfig();

      if (sb) {
        const objectPath = `articles/${filename}`;
        try {
          const bucketReady = await ensureSupabaseStorageBucket(sb);
          if (!bucketReady.ok) {
            res.status(502).json({
              error:
                'Supabase Storage bucket бэлтгэхэд алдаа гарлаа. SUPABASE_URL болон SUPABASE_SERVICE_ROLE_KEY тохиргоог шалгана уу.',
            });
            return;
          }

          const uploadToSupabase = () =>
            fetch(`${sb.url}/storage/v1/object/${sb.storageBucket}/${objectPath}`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${sb.serviceRoleKey}`,
                apikey: sb.serviceRoleKey,
                'Content-Type': detected.mime,
                'x-upsert': 'false',
              },
              body: new Uint8Array(req.body),
            });

          let uploadRes = await uploadToSupabase();
          if (uploadRes.status === 404) {
            ensuredSupabaseBuckets.delete(`${sb.url}::${sb.storageBucket}`);
            const reEnsured = await ensureSupabaseStorageBucket(sb);
            if (reEnsured.ok) {
              uploadRes = await uploadToSupabase();
            }
          }

          if (!uploadRes.ok) {
            const errText = await uploadRes.text().catch(() => '');
            console.error('Supabase Storage upload error:', uploadRes.status, errText);
            res.status(502).json({
              error:
                'Supabase Storage руу зураг байршуулахад алдаа гарлаа. Bucket болон эрхийн тохиргоог шалгана уу.',
            });
            return;
          }

          const publicUrl = `${sb.url}/storage/v1/object/public/${sb.storageBucket}/${objectPath}`;
          res.status(201).json({
            url: publicUrl,
            storagePath: objectPath,
            storageProvider: 'supabase-storage',
            size: req.body.length,
            mimeType: detected.mime,
          });
          return;
        } catch (err) {
          console.error('Supabase Storage network error:', err);
          res.status(502).json({
            error: 'Supabase Storage сервертэй холбогдож чадсангүй. Дахин оролдоно уу.',
          });
          return;
        }
      }

      if (isProductionRuntime()) {
        res.status(503).json({
          error:
            'Production орчинд зураг хадгалах Supabase Storage тохируулагдаагүй байна. SUPABASE_URL болон SUPABASE_SERVICE_ROLE_KEY хувьсагчийг шалгана уу.',
          code: 'SUPABASE_NOT_CONFIGURED',
        });
        return;
      }

      if (!fs.existsSync(LOCAL_ARTICLE_UPLOADS_DIR)) {
        fs.mkdirSync(LOCAL_ARTICLE_UPLOADS_DIR, { recursive: true });
      }
      const targetFile = path.join(LOCAL_ARTICLE_UPLOADS_DIR, filename);
      const tmpFile = `${targetFile}.tmp`;
      fs.writeFileSync(tmpFile, req.body);
      fs.renameSync(tmpFile, targetFile);

      res.status(201).json({
        url: `/uploads/articles/${filename}`,
        storagePath: `articles/${filename}`,
        storageProvider: 'local-uploads',
        size: req.body.length,
        mimeType: detected.mime,
      });
    }, 'Зураг байршуулах үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/uploads/article-image',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const targetUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!targetUrl) {
        res.status(400).json({ error: 'Устгах зургийн хаяг хоосон байна.' });
        return;
      }
      const articles = await getAllArticles();
      await deleteUnreferencedArticleImage(targetUrl, articles);
      res.json({ ok: true });
    }, 'Зураг устгах үед алдаа гарлаа.')
  );

  app.patch(
    '/api/admin/articles/:id/metrics',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const existing = await getArticleById(id);
      if (!existing) {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }

      const body = req.body as Record<string, unknown>;
      const updated: Article = {
        ...existing,
        displayViewsOverride:
          'displayViewsOverride' in body
            ? parseOptionalNonNegInt(body.displayViewsOverride)
            : existing.displayViewsOverride ?? null,
        displayLikesOverride:
          'displayLikesOverride' in body
            ? parseOptionalNonNegInt(body.displayLikesOverride)
            : existing.displayLikesOverride ?? null,
        displayCommentsOverride:
          'displayCommentsOverride' in body
            ? parseOptionalNonNegInt(body.displayCommentsOverride)
            : existing.displayCommentsOverride ?? null,
        updatedAt: new Date().toISOString(),
      };

      const saved = await updateArticleRecord(updated);
      res.json({ article: saved });
    }, 'Статистик шинэчлэх үед алдаа гарлаа.')
  );

  app.patch(
    '/api/admin/articles/:id/status',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const status = req.body?.status;
      if (!VALID_STATUSES.has(status)) {
        res.status(400).json({ error: 'Буруу төлөв байна.' });
        return;
      }
      const existing = await getArticleById(id);
      if (!existing) {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }
      const saved = await updateArticleRecord({
        ...existing,
        status,
        updatedAt: new Date().toISOString(),
      });
      res.json({ article: saved });
    }, 'Нийтлэлийн төлөв шинэчлэх үед алдаа гарлаа.')
  );

  app.patch(
    '/api/admin/articles/:id/breaking',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const existing = await getArticleById(id);
      if (!existing) {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }
      const saved = await updateArticleRecord({
        ...existing,
        isBreaking: !existing.isBreaking,
        updatedAt: new Date().toISOString(),
      });
      res.json({ article: saved });
    }, 'Шуурхай мэдээний төлөв шинэчлэх үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/articles/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const deleted = await deleteArticleRecord(id);
      if (!deleted) {
        res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
        return;
      }
      if (deleted.image) {
        const remaining = await getAllArticles();
        void deleteUnreferencedArticleImage(deleted.image, remaining);
      }
      res.json({ ok: true, id });
    }, 'Нийтлэл устгах үед алдаа гарлаа.')
  );

  // =========================================================================
  // ADMIN SOURCES CRUD
  // =========================================================================

  app.get(
    '/api/admin/sources',
    requireAdminAuth,
    asyncRoute(async (_req, res) => {
      const sources = await getAllSources();
      res.json({ sources });
    }, 'Эх сурвалжууд татах үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/sources',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const payload = req.body as Partial<SourcePublication>;
      const name = typeof payload.name === 'string' ? payload.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Эх сурвалжийн нэр хоосон байж болохгүй.' });
        return;
      }

      const lean = VALID_LEANS.has(payload.lean as PoliticalLean)
        ? (payload.lean as PoliticalLean)
        : 'center';
      const { leanPosition, leanLabel } = getLeanPositionAndLabel(lean);

      const source: SourcePublication = {
        id:
          typeof payload.id === 'string' && /^src-[a-zA-Z0-9_-]+$/.test(payload.id)
            ? payload.id
            : `src-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        name: name.slice(0, 120),
        shortCode:
          typeof payload.shortCode === 'string' && payload.shortCode.trim()
            ? payload.shortCode.trim().toUpperCase().slice(0, 4)
            : 'ЭХ',
        country: payload.country === 'Олон улс' ? 'Олон улс' : 'Монгол',
        countryDetail:
          typeof payload.countryDetail === 'string'
            ? payload.countryDetail.trim().slice(0, 120)
            : 'Монгол Улс · Улаанбаатар',
        description:
          typeof payload.description === 'string' ? payload.description.trim().slice(0, 500) : '',
        ownershipDemo:
          typeof payload.ownershipDemo === 'string'
            ? payload.ownershipDemo.trim().slice(0, 200)
            : 'Бие даасан редакци',
        factualityDemoScore: Math.min(100, Math.max(0, Number(payload.factualityDemoScore) || 85)),
        lean,
        leanPosition,
        leanLabel,
        articleCount: Math.max(0, Number(payload.articleCount) || 0),
        categories: Array.isArray(payload.categories)
          ? (payload.categories.filter((c) => VALID_CATEGORIES.has(c as CategorySlug)) as CategorySlug[])
          : ['mongolia'],
        website: isSafeHttpUrl(payload.website) ?? 'https://example.mn',
        status: payload.status === 'inactive' ? 'inactive' : 'active',
        foundedYear:
          typeof payload.foundedYear === 'string' ? payload.foundedYear.trim().slice(0, 10) : '2026',
        methodologyNote:
          typeof payload.methodologyNote === 'string'
            ? payload.methodologyNote.trim().slice(0, 300)
            : 'Редакцийн шинжилгээний үзүүлэлт.',
      };

      const saved = await saveSourceRecord(source, true);
      res.status(201).json({ source: saved });
    }, 'Эх сурвалж үүсгэх үед алдаа гарлаа.')
  );

  app.put(
    '/api/admin/sources/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const existing = await getSourceById(id);
      if (!existing) {
        res.status(404).json({ error: 'Эх сурвалж олдсонгүй.' });
        return;
      }

      const payload = req.body as Partial<SourcePublication>;
      const name = typeof payload.name === 'string' ? payload.name.trim() : existing.name;
      if (!name) {
        res.status(400).json({ error: 'Эх сурвалжийн нэр хоосон байж болохгүй.' });
        return;
      }

      const lean = VALID_LEANS.has(payload.lean as PoliticalLean)
        ? (payload.lean as PoliticalLean)
        : existing.lean;
      const { leanPosition, leanLabel } = getLeanPositionAndLabel(lean);

      const updated: SourcePublication = {
        ...existing,
        name: name.slice(0, 120),
        shortCode:
          typeof payload.shortCode === 'string' && payload.shortCode.trim()
            ? payload.shortCode.trim().toUpperCase().slice(0, 4)
            : existing.shortCode,
        country:
          payload.country === 'Олон улс' || payload.country === 'Монгол'
            ? payload.country
            : existing.country,
        countryDetail:
          typeof payload.countryDetail === 'string'
            ? payload.countryDetail.trim().slice(0, 120)
            : existing.countryDetail,
        description:
          typeof payload.description === 'string'
            ? payload.description.trim().slice(0, 500)
            : existing.description,
        ownershipDemo:
          typeof payload.ownershipDemo === 'string'
            ? payload.ownershipDemo.trim().slice(0, 200)
            : existing.ownershipDemo,
        factualityDemoScore:
          typeof payload.factualityDemoScore === 'number'
            ? Math.min(100, Math.max(0, Math.floor(payload.factualityDemoScore)))
            : existing.factualityDemoScore,
        lean,
        leanPosition,
        leanLabel,
        categories: Array.isArray(payload.categories)
          ? (payload.categories.filter((c) => VALID_CATEGORIES.has(c as CategorySlug)) as CategorySlug[])
          : existing.categories,
        status:
          payload.status === 'active' || payload.status === 'inactive'
            ? payload.status
            : existing.status,
        website: isSafeHttpUrl(payload.website) ?? existing.website,
      };

      const saved = await saveSourceRecord(updated, false);
      res.json({ source: saved });
    }, 'Эх сурвалж шинэчлэх үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/sources/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const ok = await deleteSourceRecord(id);
      if (!ok) {
        res.status(404).json({ error: 'Эх сурвалж олдсонгүй.' });
        return;
      }
      res.json({ ok: true, id });
    }, 'Эх сурвалж устгах үед алдаа гарлаа.')
  );

  // =========================================================================
  // ADMIN EDITORIAL INTELLIGENCE CRUD (Topics, Coverage Events, Blindspots, Digest)
  // =========================================================================

  app.get(
    '/api/admin/topics',
    requireAdminAuth,
    asyncRoute(async (_req, res) => {
      const topics = await listTopics();
      res.json({ topics });
    }, 'Сэдвүүдийг татах үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/topics',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as Partial<TrendingTopic>;
      const slug = typeof body.slug === 'string' ? body.slug.trim() : '';
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!SAFE_ID_REGEX.test(slug) || !title) {
        res.status(400).json({ error: 'Хүчинтэй slug болон сэдвийн гарчиг шаардлагатай.' });
        return;
      }
      if (!VALID_CATEGORIES.has(body.category as CategorySlug)) {
        res.status(400).json({ error: 'Ангиллын код буруу байна.' });
        return;
      }
      const topic: TrendingTopic = {
        slug,
        title: title.slice(0, 180),
        description: typeof body.description === 'string' ? body.description.trim().slice(0, 600) : '',
        category: body.category as CategorySlug,
        articleCount: Math.max(0, Math.floor(Number(body.articleCount) || 0)),
        growthPercent: Math.floor(Number(body.growthPercent) || 0),
        trendSeries: Array.isArray(body.trendSeries) ? body.trendSeries : [],
      };
      const saved = await saveTopicRecord(topic, true);
      res.status(201).json({ topic: saved });
    }, 'Сэдэв үүсгэх үед алдаа гарлаа.')
  );

  app.put(
    '/api/admin/topics/:slug',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const slug = String(req.params.slug ?? '');
      const topics = await listTopics();
      const existing = topics.find((t) => t.slug === slug);
      if (!existing) {
        res.status(404).json({ error: 'Сэдэв олдсонгүй.' });
        return;
      }
      const body = req.body as Partial<TrendingTopic>;
      const updated: TrendingTopic = {
        slug,
        title:
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim().slice(0, 180)
            : existing.title,
        description:
          typeof body.description === 'string'
            ? body.description.trim().slice(0, 600)
            : existing.description,
        category: VALID_CATEGORIES.has(body.category as CategorySlug)
          ? (body.category as CategorySlug)
          : existing.category,
        articleCount:
          typeof body.articleCount === 'number'
            ? Math.max(0, Math.floor(body.articleCount))
            : existing.articleCount,
        growthPercent:
          typeof body.growthPercent === 'number'
            ? Math.floor(body.growthPercent)
            : existing.growthPercent,
        trendSeries: Array.isArray(body.trendSeries) ? body.trendSeries : existing.trendSeries,
      };
      const saved = await saveTopicRecord(updated, false);
      res.json({ topic: saved });
    }, 'Сэдэв шинэчлэх үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/topics/:slug',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const slug = String(req.params.slug ?? '');
      const ok = await deleteTopicRecord(slug);
      if (!ok) {
        res.status(404).json({ error: 'Сэдэв олдсонгүй.' });
        return;
      }
      res.json({ ok: true, slug });
    }, 'Сэдэв устгах үед алдаа гарлаа.')
  );

  app.get(
    '/api/admin/coverage-events',
    requireAdminAuth,
    asyncRoute(async (_req, res) => {
      const coverageEvents = await listCoverageEvents();
      res.json({ coverageEvents });
    }, 'Харьцуулалтын үйл явдлуудыг татах үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/coverage-events',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as Partial<CoverageEvent>;
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        res.status(400).json({ error: 'Үйл явдлын гарчиг хоосон байж болохгүй.' });
        return;
      }
      if (!VALID_CATEGORIES.has(body.category as CategorySlug)) {
        res.status(400).json({ error: 'Ангиллын код буруу байна.' });
        return;
      }
      const event: CoverageEvent = {
        id:
          typeof body.id === 'string' && SAFE_ID_REGEX.test(body.id)
            ? body.id
            : `evt-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        title: title.slice(0, 260),
        summary: typeof body.summary === 'string' ? body.summary.trim().slice(0, 800) : '',
        category: body.category as CategorySlug,
        updatedAt:
          typeof body.updatedAt === 'string' && !Number.isNaN(Date.parse(body.updatedAt))
            ? new Date(body.updatedAt).toISOString()
            : new Date().toISOString(),
        totalArticles: Math.max(0, Math.floor(Number(body.totalArticles) || 0)),
        publicationCount: Math.max(0, Math.floor(Number(body.publicationCount) || 0)),
        distribution: body.distribution ?? { left: 33, center: 34, right: 33 },
        timeline: Array.isArray(body.timeline) ? body.timeline : [],
        coverages: sanitizeRelatedSources(body.coverages),
        primaryArticleId: typeof body.primaryArticleId === 'string' ? body.primaryArticleId.trim() : '',
      };
      const saved = await saveCoverageEventRecord(event, true);
      res.status(201).json({ coverageEvent: saved });
    }, 'Харьцуулалтын үйл явдал үүсгэх үед алдаа гарлаа.')
  );

  app.put(
    '/api/admin/coverage-events/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const events = await listCoverageEvents();
      const existing = events.find((e) => e.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Харьцуулалтын үйл явдал олдсонгүй.' });
        return;
      }
      const body = req.body as Partial<CoverageEvent>;
      const updated: CoverageEvent = {
        ...existing,
        title:
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim().slice(0, 260)
            : existing.title,
        summary:
          typeof body.summary === 'string' ? body.summary.trim().slice(0, 800) : existing.summary,
        category: VALID_CATEGORIES.has(body.category as CategorySlug)
          ? (body.category as CategorySlug)
          : existing.category,
        updatedAt: new Date().toISOString(),
        totalArticles:
          typeof body.totalArticles === 'number'
            ? Math.max(0, Math.floor(body.totalArticles))
            : existing.totalArticles,
        publicationCount:
          typeof body.publicationCount === 'number'
            ? Math.max(0, Math.floor(body.publicationCount))
            : existing.publicationCount,
        distribution: body.distribution ?? existing.distribution,
        timeline: Array.isArray(body.timeline) ? body.timeline : existing.timeline,
        coverages: Array.isArray(body.coverages)
          ? sanitizeRelatedSources(body.coverages)
          : existing.coverages,
        primaryArticleId:
          typeof body.primaryArticleId === 'string'
            ? body.primaryArticleId.trim()
            : existing.primaryArticleId,
      };
      const saved = await saveCoverageEventRecord(updated, false);
      res.json({ coverageEvent: saved });
    }, 'Харьцуулалтын үйл явдал шинэчлэх үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/coverage-events/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const ok = await deleteCoverageEventRecord(id);
      if (!ok) {
        res.status(404).json({ error: 'Харьцуулалтын үйл явдал олдсонгүй.' });
        return;
      }
      res.json({ ok: true, id });
    }, 'Харьцуулалтын үйл явдал устгах үед алдаа гарлаа.')
  );

  app.get(
    '/api/admin/blindspots',
    requireAdminAuth,
    asyncRoute(async (_req, res) => {
      const blindspots = await listBlindspots();
      res.json({ blindspots });
    }, 'Blindspot мэдээлэл татах үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/blindspots',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as Partial<BlindspotEvent>;
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      if (!title) {
        res.status(400).json({ error: 'Blindspot гарчиг хоосон байж болохгүй.' });
        return;
      }
      if (!VALID_CATEGORIES.has(body.category as CategorySlug)) {
        res.status(400).json({ error: 'Ангиллын код буруу байна.' });
        return;
      }
      const blindspotType = VALID_BLINDSPOT_TYPES.has(
        body.blindspotType as BlindspotEvent['blindspotType']
      )
        ? (body.blindspotType as BlindspotEvent['blindspotType'])
        : 'niche-focus';

      const item: BlindspotEvent = {
        id:
          typeof body.id === 'string' && SAFE_ID_REGEX.test(body.id)
            ? body.id
            : `bls-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        title: title.slice(0, 260),
        summary: typeof body.summary === 'string' ? body.summary.trim().slice(0, 800) : '',
        category: body.category as CategorySlug,
        blindspotType,
        blindspotLabel:
          typeof body.blindspotLabel === 'string' ? body.blindspotLabel.trim().slice(0, 120) : '',
        publicationCount: Math.max(0, Math.floor(Number(body.publicationCount) || 0)),
        totalTrackedOutlets: Math.max(1, Math.floor(Number(body.totalTrackedOutlets) || 1)),
        coverageSharePercent: Math.max(
          0,
          Math.min(100, Math.floor(Number(body.coverageSharePercent) || 0))
        ),
        distribution: body.distribution ?? { mongolian: 0, international: 0, independent: 0 },
        publishedWindow:
          typeof body.publishedWindow === 'string' ? body.publishedWindow.trim().slice(0, 80) : '',
        timeline: Array.isArray(body.timeline) ? body.timeline : [],
        relatedArticles: Array.isArray(body.relatedArticles) ? body.relatedArticles : [],
        primaryArticleId: typeof body.primaryArticleId === 'string' ? body.primaryArticleId.trim() : '',
      };
      const saved = await saveBlindspotRecord(item, true);
      res.status(201).json({ blindspot: saved });
    }, 'Blindspot үүсгэх үед алдаа гарлаа.')
  );

  app.put(
    '/api/admin/blindspots/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const list = await listBlindspots();
      const existing = list.find((b) => b.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Blindspot бичлэг олдсонгүй.' });
        return;
      }
      const body = req.body as Partial<BlindspotEvent>;
      const updated: BlindspotEvent = {
        ...existing,
        title:
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim().slice(0, 260)
            : existing.title,
        summary:
          typeof body.summary === 'string' ? body.summary.trim().slice(0, 800) : existing.summary,
        category: VALID_CATEGORIES.has(body.category as CategorySlug)
          ? (body.category as CategorySlug)
          : existing.category,
        blindspotType: VALID_BLINDSPOT_TYPES.has(
          body.blindspotType as BlindspotEvent['blindspotType']
        )
          ? (body.blindspotType as BlindspotEvent['blindspotType'])
          : existing.blindspotType,
        blindspotLabel:
          typeof body.blindspotLabel === 'string'
            ? body.blindspotLabel.trim().slice(0, 120)
            : existing.blindspotLabel,
        publicationCount:
          typeof body.publicationCount === 'number'
            ? Math.max(0, Math.floor(body.publicationCount))
            : existing.publicationCount,
        totalTrackedOutlets:
          typeof body.totalTrackedOutlets === 'number'
            ? Math.max(1, Math.floor(body.totalTrackedOutlets))
            : existing.totalTrackedOutlets,
        coverageSharePercent:
          typeof body.coverageSharePercent === 'number'
            ? Math.max(0, Math.min(100, Math.floor(body.coverageSharePercent)))
            : existing.coverageSharePercent,
        distribution: body.distribution ?? existing.distribution,
        publishedWindow:
          typeof body.publishedWindow === 'string'
            ? body.publishedWindow.trim().slice(0, 80)
            : existing.publishedWindow,
        timeline: Array.isArray(body.timeline) ? body.timeline : existing.timeline,
        relatedArticles: Array.isArray(body.relatedArticles)
          ? body.relatedArticles
          : existing.relatedArticles,
        primaryArticleId:
          typeof body.primaryArticleId === 'string'
            ? body.primaryArticleId.trim()
            : existing.primaryArticleId,
      };
      const saved = await saveBlindspotRecord(updated, false);
      res.json({ blindspot: saved });
    }, 'Blindspot шинэчлэх үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/blindspots/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const ok = await deleteBlindspotRecord(id);
      if (!ok) {
        res.status(404).json({ error: 'Blindspot бичлэг олдсонгүй.' });
        return;
      }
      res.json({ ok: true, id });
    }, 'Blindspot устгах үед алдаа гарлаа.')
  );

  app.get(
    '/api/admin/digest',
    requireAdminAuth,
    asyncRoute(async (_req, res) => {
      const digestItems = await listDigestItems();
      res.json({ digestItems });
    }, 'Өдрийн тойм татах үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/digest',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const body = req.body as Partial<DailyDigestItem>;
      const title = typeof body.title === 'string' ? body.title.trim() : '';
      const articleId = typeof body.articleId === 'string' ? body.articleId.trim() : '';
      if (!title || !articleId) {
        res.status(400).json({ error: 'Гарчиг болон articleId шаардлагатай.' });
        return;
      }
      if (!VALID_DIGEST_SECTIONS.has(body.section as DailyDigestItem['section'])) {
        res.status(400).json({ error: 'Өдрийн тоймын булангийн нэр буруу байна.' });
        return;
      }
      const item: DailyDigestItem = {
        id:
          typeof body.id === 'string' && SAFE_ID_REGEX.test(body.id)
            ? body.id
            : `dig-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        order: Math.max(1, Math.floor(Number(body.order) || 1)),
        section: body.section as DailyDigestItem['section'],
        title: title.slice(0, 260),
        summary: typeof body.summary === 'string' ? body.summary.trim().slice(0, 600) : '',
        keyTakeaway:
          typeof body.keyTakeaway === 'string' ? body.keyTakeaway.trim().slice(0, 500) : '',
        articleId,
        sourceCount: Math.max(1, Math.floor(Number(body.sourceCount) || 1)),
        publishedAt:
          typeof body.publishedAt === 'string' && !Number.isNaN(Date.parse(body.publishedAt))
            ? new Date(body.publishedAt).toISOString()
            : new Date().toISOString(),
      };
      const saved = await saveDigestItemRecord(item, true);
      res.status(201).json({ digestItem: saved });
    }, 'Өдрийн тойм үүсгэх үед алдаа гарлаа.')
  );

  app.put(
    '/api/admin/digest/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const list = await listDigestItems();
      const existing = list.find((d) => d.id === id);
      if (!existing) {
        res.status(404).json({ error: 'Өдрийн тоймын бичлэг олдсонгүй.' });
        return;
      }
      const body = req.body as Partial<DailyDigestItem>;
      const updated: DailyDigestItem = {
        ...existing,
        order:
          typeof body.order === 'number' ? Math.max(1, Math.floor(body.order)) : existing.order,
        section: VALID_DIGEST_SECTIONS.has(body.section as DailyDigestItem['section'])
          ? (body.section as DailyDigestItem['section'])
          : existing.section,
        title:
          typeof body.title === 'string' && body.title.trim()
            ? body.title.trim().slice(0, 260)
            : existing.title,
        summary:
          typeof body.summary === 'string' ? body.summary.trim().slice(0, 600) : existing.summary,
        keyTakeaway:
          typeof body.keyTakeaway === 'string'
            ? body.keyTakeaway.trim().slice(0, 500)
            : existing.keyTakeaway,
        articleId:
          typeof body.articleId === 'string' && body.articleId.trim()
            ? body.articleId.trim()
            : existing.articleId,
        sourceCount:
          typeof body.sourceCount === 'number'
            ? Math.max(1, Math.floor(body.sourceCount))
            : existing.sourceCount,
        publishedAt:
          typeof body.publishedAt === 'string' && !Number.isNaN(Date.parse(body.publishedAt))
            ? new Date(body.publishedAt).toISOString()
            : existing.publishedAt,
      };
      const saved = await saveDigestItemRecord(updated, false);
      res.json({ digestItem: saved });
    }, 'Өдрийн тойм шинэчлэх үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/digest/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const ok = await deleteDigestItemRecord(id);
      if (!ok) {
        res.status(404).json({ error: 'Өдрийн тоймын бичлэг олдсонгүй.' });
        return;
      }
      res.json({ ok: true, id });
    }, 'Өдрийн тойм устгах үед алдаа гарлаа.')
  );

  // =========================================================================
  // ATOMIC BULK EDITORIAL IMPORT
  // =========================================================================

  app.post(
    '/api/admin/import',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const existingRefs = await getExistingReferenceIds();
      const validation = validateImportBundle(req.body, existingRefs);
      if (!validation.ok) {
        res.status(400).json({
          error: 'Импортын багцын баталгаажуулалт амжилтгүй боллоо.',
          details: validation.errors,
        });
        return;
      }

      const summary = await importEditorialBundleAtomic(validation.bundle);
      res.status(200).json({
        ok: true,
        storageMode: getSystemStatus().storageMode,
        summary,
      });
    }, 'Бөөнөөр импорт хийх үед алдаа гарлаа (бүх өөрчлөлт буцаагдлаа).')
  );

  // =========================================================================
  // ADMIN COMMENTS, SETTINGS & RESET
  // =========================================================================

  app.patch(
    '/api/admin/comments/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const status = req.body?.status;
      if (status !== 'approved' && status !== 'hidden') {
        res.status(400).json({ error: 'Буруу төлөв байна.' });
        return;
      }
      const updated = await moderateCommentRecord(id, status);
      if (!updated) {
        res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
        return;
      }
      res.json({ comment: updated });
    }, 'Сэтгэгдлийн төлөв өөрчлөх үед алдаа гарлаа.')
  );

  app.delete(
    '/api/admin/comments/:id',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const id = String(req.params.id ?? '');
      const ok = await deleteCommentRecord(id);
      if (!ok) {
        res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
        return;
      }
      res.json({ ok: true, id });
    }, 'Сэтгэгдэл устгах үед алдаа гарлаа.')
  );

  app.patch(
    '/api/admin/settings',
    requireAdminAuth,
    asyncRoute(async (req, res) => {
      const next = await updateSiteSettingsRecord({
        breakingTickerEnabled:
          typeof req.body?.breakingTickerEnabled === 'boolean'
            ? req.body.breakingTickerEnabled
            : undefined,
        allowAnonymousComments:
          typeof req.body?.allowAnonymousComments === 'boolean'
            ? req.body.allowAnonymousComments
            : undefined,
      });
      res.json({ siteSettings: next });
    }, 'Тохиргоо хадгалах үед алдаа гарлаа.')
  );

  app.post(
    '/api/admin/reset-demo',
    requireAdminAuth,
    asyncRoute(async (_req, res) => {
      const reset = await resetContentKeepingAuth();
      res.json(reset);
    }, 'Тохиргоо сэргээх үед алдаа гарлаа.')
  );

  // Catch unmatched /api routes with JSON 404 before Vite/SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API зам олдсонгүй.' });
  });

  return app;
}
