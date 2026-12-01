import type {
  Article,
  ArticleSection,
  BlindspotEvent,
  CategorySlug,
  CoverageEvent,
  DailyDigestItem,
  ImportBundlePayload,
  PoliticalLean,
  RelatedSourceCoverage,
  SourcePublication,
  TrendingTopic,
} from '../types';
import { getLeanPositionAndLabel } from './format';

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

export interface ExistingReferenceIds {
  sourceIds: Set<string>;
  topicSlugs: Set<string>;
  articleIds: Set<string>;
  eventIds: Set<string>;
}

/**
 * Browser-safe client validator matching server/app.ts validateImportBundle 1:1.
 */
export function validateImportBundleClient(
  raw: unknown,
  existingRefs: ExistingReferenceIds
): { ok: true; bundle: ImportBundlePayload } | { ok: false; errors: string[] } {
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

  // First pass: collect event IDs for cross-reference validation
  (rawEvents as unknown[]).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const id =
      typeof (item as Record<string, unknown>).id === 'string'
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
