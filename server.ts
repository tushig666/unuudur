import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import type {
  Article,
  ArticleSection,
  CategorySlug,
  CommentItem,
  PoliticalLean,
  SourcePublication,
} from './src/types/index.ts';
import { getLeanPositionAndLabel, getRealCommentsCount } from './src/utils/format.ts';
import {
  checkRateLimit,
  extractBearerToken,
  hashPasswordWithSalt,
  requireAdminAuth,
  revokeAdminToken,
  signAdminToken,
  verifyAdminToken,
  verifyPasswordScrypt,
  verifyTimingSafeString,
} from './server/auth.ts';
import {
  getDbState,
  getSystemStatus,
  resetContentKeepingAuth,
  saveDbState,
} from './server/store.ts';

const VALID_CATEGORIES = new Set<CategorySlug>([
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
]);

const VALID_LEANS = new Set<PoliticalLean>([
  'left',
  'center-left',
  'center',
  'center-right',
  'right',
]);

const VALID_STATUSES = new Set<Article['status']>(['published', 'draft', 'unpublished']);

function parseOptionalNonNegInt(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const num = Number(val);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.floor(num);
}

function isSafeImageOrUrl(url: unknown): string | null {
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

const MAX_IMAGE_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const LOCAL_ARTICLE_UPLOADS_DIR = path.resolve(import.meta.dirname, 'data', 'uploads', 'articles');

type AllowedImageFormat = {
  ext: 'jpg' | 'png' | 'webp';
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
};

function detectImageFormatFromMagicBytes(buf: Buffer): AllowedImageFormat | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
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
  // WEBP: "RIFF" .... "WEBP"
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function getSupabaseStorageConfig(): {
  url: string;
  serviceRoleKey: string;
  bucket: string;
} | null {
  const url = process.env.SUPABASE_URL?.trim().replace(/\/+$/, '') ?? '';
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? '';
  const bucket = (process.env.SUPABASE_STORAGE_BUCKET?.trim() || 'article-images').replace(
    /[^a-zA-Z0-9_-]/g,
    ''
  );
  if (!url || !serviceRoleKey || !bucket) return null;
  return { url, serviceRoleKey, bucket };
}

const ensuredSupabaseBuckets = new Set<string>();

async function ensureSupabaseStorageBucket(sb: {
  url: string;
  serviceRoleKey: string;
  bucket: string;
}): Promise<{ ok: boolean; error?: string }> {
  const cacheKey = `${sb.url}::${sb.bucket}`;
  if (ensuredSupabaseBuckets.has(cacheKey)) {
    return { ok: true };
  }

  try {
    const checkRes = await fetch(`${sb.url}/storage/v1/bucket/${sb.bucket}`, {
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

    // Automatically create the bucket (public CDN reads for image URLs; writes locked to service_role/admin RLS)
    const createRes = await fetch(`${sb.url}/storage/v1/bucket`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${sb.serviceRoleKey}`,
        apikey: sb.serviceRoleKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        id: sb.bucket,
        name: sb.bucket,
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
  // Never delete an image if any other article still references it
  if (remainingArticles.some((a) => a.image === imageUrl)) {
    return;
  }

  // Local uploaded file cleanup
  if (imageUrl.startsWith('/uploads/articles/')) {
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

  // Supabase Storage cleanup (only if configured and URL matches our bucket)
  const sb = getSupabaseStorageConfig();
  if (!sb) return;
  const publicPrefix = `${sb.url}/storage/v1/object/public/${sb.bucket}/`;
  if (!imageUrl.startsWith(publicPrefix)) return;
  const objectPath = imageUrl.slice(publicPrefix.length);
  if (!objectPath || objectPath.includes('..')) return;

  try {
    await fetch(`${sb.url}/storage/v1/object/${sb.bucket}/${objectPath}`, {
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

function sanitizePublicArticle(article: Article, approvedComments: CommentItem[]): Article {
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
    cleaned.push({
      type,
      content: content.slice(0, 6000),
      caption: typeof obj.caption === 'string' ? obj.caption.trim().slice(0, 300) : undefined,
      author: typeof obj.author === 'string' ? obj.author.trim().slice(0, 120) : undefined,
    });
  }
  return cleaned.length > 0 ? cleaned : undefined;
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || 'unknown';
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Baseline security headers
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Serve persistent uploaded article images statically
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

  // Never cache admin responses
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    next();
  });

  // =========================================================================
  // PUBLIC API ROUTES (No authentication required; sanitized outputs only)
  // =========================================================================

  app.get('/api/public/bootstrap', (_req, res) => {
    const db = getDbState();
    const approvedComments = db.comments.filter((c) => c.status === 'approved');
    const publishedArticles = db.articles
      .filter((a) => a.status === 'published')
      .map((a) => sanitizePublicArticle(a, approvedComments));
    const activeSources = db.sources.filter((s) => s.status === 'active');

    res.json({
      articles: publishedArticles,
      sources: activeSources,
      comments: approvedComments,
      topics: db.topics,
      coverageEvents: db.coverageEvents,
      blindspots: db.blindspots,
      digestItems: db.digestItems,
      siteSettings: db.siteSettings,
    });
  });

  app.post('/api/public/articles/:id/view', (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const idx = db.articles.findIndex((a) => a.id === id && a.status === 'published');
    if (idx === -1) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }

    const updated = { ...db.articles[idx], views: db.articles[idx].views + 1 };
    db.articles[idx] = updated;
    db.totalSiteViews += 1;
    saveDbState(db);

    const displayedViews =
      typeof updated.displayViewsOverride === 'number'
        ? updated.displayViewsOverride
        : updated.views;

    res.json({ articleId: id, views: displayedViews });
  });

  app.post('/api/public/articles/:id/like', (req, res) => {
    const { id } = req.params;
    const action = req.body?.action === 'unlike' ? 'unlike' : 'like';
    const db = getDbState();
    const idx = db.articles.findIndex((a) => a.id === id && a.status === 'published');
    if (idx === -1) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }

    const current = db.articles[idx];
    const nextLikes = Math.max(0, current.likes + (action === 'unlike' ? -1 : 1));
    const updated = { ...current, likes: nextLikes };
    db.articles[idx] = updated;
    saveDbState(db);

    const displayedLikes =
      typeof updated.displayLikesOverride === 'number'
        ? updated.displayLikesOverride
        : updated.likes;

    res.json({ articleId: id, likes: displayedLikes });
  });

  app.post('/api/public/articles/:id/comments', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`pub-comment:${ip}`, 15, 60_000);
    if (!limit.allowed) {
      res.status(429).json({ error: 'Түр хүлээгээд дахин оролдоно уу.' });
      return;
    }

    const { id } = req.params;
    const db = getDbState();
    if (!db.siteSettings.allowAnonymousComments) {
      res.status(403).json({ error: 'Сэтгэгдэл бичих функц түр хаалттай байна.' });
      return;
    }

    const article = db.articles.find((a) => a.id === id && a.status === 'published');
    if (!article) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }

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

    db.comments = [newComment, ...db.comments];
    saveDbState(db);

    const approvedComments = db.comments.filter((c) => c.status === 'approved');
    const realCount = getRealCommentsCount(id, approvedComments);
    const displayedCommentCount =
      typeof article.displayCommentsOverride === 'number'
        ? article.displayCommentsOverride
        : realCount;

    res.status(201).json({ comment: newComment, commentCount: displayedCommentCount });
  });

  app.post('/api/public/comments/:commentId/replies', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`pub-reply:${ip}`, 20, 60_000);
    if (!limit.allowed) {
      res.status(429).json({ error: 'Түр хүлээгээд дахин оролдоно уу.' });
      return;
    }

    const { commentId } = req.params;
    const db = getDbState();
    if (!db.siteSettings.allowAnonymousComments) {
      res.status(403).json({ error: 'Сэтгэгдэл бичих функц түр хаалттай байна.' });
      return;
    }

    const cIdx = db.comments.findIndex((c) => c.id === commentId && c.status === 'approved');
    if (cIdx === -1) {
      res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
      return;
    }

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

    const updatedComment: CommentItem = {
      ...db.comments[cIdx],
      replies: [...db.comments[cIdx].replies, reply],
    };
    db.comments[cIdx] = updatedComment;
    saveDbState(db);

    const article = db.articles.find((a) => a.id === updatedComment.articleId);
    const approvedComments = db.comments.filter((c) => c.status === 'approved');
    const realCount = getRealCommentsCount(updatedComment.articleId, approvedComments);
    const displayedCommentCount =
      article && typeof article.displayCommentsOverride === 'number'
        ? article.displayCommentsOverride
        : realCount;

    res.status(201).json({ comment: updatedComment, commentCount: displayedCommentCount });
  });

  app.post('/api/public/comments/:commentId/like', (req, res) => {
    const { commentId } = req.params;
    const action = req.body?.action === 'unlike' ? 'unlike' : 'like';
    const delta = action === 'unlike' ? -1 : 1;
    const db = getDbState();

    let updatedLikes: number | null = null;
    db.comments = db.comments.map((c) => {
      if (c.id === commentId && c.status === 'approved') {
        updatedLikes = Math.max(0, c.likes + delta);
        return { ...c, likes: updatedLikes };
      }
      if (c.status === 'approved') {
        const hasReply = c.replies.some((r) => r.id === commentId);
        if (hasReply) {
          return {
            ...c,
            replies: c.replies.map((r) => {
              if (r.id === commentId) {
                updatedLikes = Math.max(0, r.likes + delta);
                return { ...r, likes: updatedLikes };
              }
              return r;
            }),
          };
        }
      }
      return c;
    });

    if (updatedLikes === null) {
      res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
      return;
    }

    saveDbState(db);
    res.json({ id: commentId, likes: updatedLikes });
  });

  // =========================================================================
  // ADMIN AUTH ROUTES
  // =========================================================================

  app.get('/api/admin/auth/status', (req, res) => {
    const db = getDbState();
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const envEmail = process.env.ADMIN_EMAIL?.trim() || 'admin@unuudur.mn';
    const configured = Boolean(envPassword || db.adminAuth);
    const token = extractBearerToken(req);
    const verified = token ? verifyAdminToken(token) : null;

    res.json({
      configured,
      mode: configured ? 'login' : 'setup_required',
      authenticated: Boolean(verified),
      adminEmail: verified
        ? verified.sub
        : envPassword
          ? envEmail
          : db.adminAuth?.adminEmail,
      authSource: envPassword ? 'env' : 'database',
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`admin-setup:${ip}`, 10, 15 * 60_000);
    if (!limit.allowed) {
      res.status(429).json({ error: 'Хэт олон оролдлого хийлээ. Түр хүлээнэ үү.' });
      return;
    }

    const db = getDbState();
    if (process.env.ADMIN_PASSWORD?.trim() || db.adminAuth) {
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
    db.adminAuth = {
      adminEmail: email,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: new Date().toISOString(),
    };
    saveDbState(db);

    const token = signAdminToken(email);
    res.status(201).json({ token, adminEmail: email });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`admin-login:${ip}`, 12, 15 * 60_000);
    if (!limit.allowed) {
      res.status(429).json({
        error: `Олон удаа буруу оролдсон тул ${limit.retryAfterSec} секундийн дараа дахин оролдоно уу.`,
      });
      return;
    }

    const db = getDbState();
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@unuudur.mn').toLowerCase();

    if (!envPassword && !db.adminAuth) {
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
    } else if (db.adminAuth) {
      const emailOk = verifyTimingSafeString(email, db.adminAuth.adminEmail.toLowerCase());
      const passOk = verifyPasswordScrypt(
        password,
        db.adminAuth.passwordSalt,
        db.adminAuth.passwordHash
      );
      valid = emailOk && passOk;
    }

    if (!valid) {
      res.status(401).json({ error: 'Имэйл эсвэл нууц үг буруу байна.' });
      return;
    }

    const token = signAdminToken(email);
    res.json({ token, adminEmail: email });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      revokeAdminToken(token);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // PROTECTED ADMIN API ROUTES (Every route requires verified Bearer token)
  // =========================================================================

  app.get('/api/admin/dashboard', requireAdminAuth, (_req, res) => {
    const db = getDbState();
    res.json({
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
    });
  });

  app.post('/api/admin/articles', requireAdminAuth, (req, res) => {
    const db = getDbState();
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
    const matchedSource = db.sources.find((s) => s.id === sourceId);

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
      image: isSafeImageOrUrl(payload.image) ?? '/src/assets/images/hero_ulaanbaatar_skyline_1796001828320.jpg',
      imageCaption:
        typeof payload.imageCaption === 'string' ? payload.imageCaption.trim().slice(0, 300) : undefined,
      publishedAt:
        typeof payload.publishedAt === 'string' && !Number.isNaN(Date.parse(payload.publishedAt))
          ? payload.publishedAt
          : now,
      updatedAt: now,
      readTimeMinutes: Math.max(1, Math.min(60, Number(payload.readTimeMinutes) || 4)),
      tags: Array.isArray(payload.tags)
        ? payload.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 12)
        : ['Монгол'],
      topicSlugs: Array.isArray(payload.topicSlugs)
        ? payload.topicSlugs.map((t) => String(t).trim()).filter(Boolean)
        : [],
      eventId: typeof payload.eventId === 'string' ? payload.eventId : undefined,
      views: 0, // Real views always start at 0 on server
      likes: 0, // Real likes always start at 0 on server
      displayViewsOverride: parseOptionalNonNegInt(payload.displayViewsOverride),
      displayLikesOverride: parseOptionalNonNegInt(payload.displayLikesOverride),
      displayCommentsOverride: parseOptionalNonNegInt(payload.displayCommentsOverride),
      isBreaking: Boolean(payload.isBreaking),
      isTrending: Boolean(payload.isTrending),
      isHeroFeatured: Boolean(payload.isHeroFeatured),
      status,
      relatedSources: Array.isArray(payload.relatedSources) ? payload.relatedSources : [],
    };

    db.articles = [newArticle, ...db.articles];
    saveDbState(db);
    res.status(201).json({ article: newArticle });
  });

  app.put('/api/admin/articles/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }

    const existing = db.articles[idx];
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
    const matchedSource = db.sources.find((s) => s.id === sourceId);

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

    // Preserve structuredBody if sent explicitly; otherwise keep existing if plain text wasn't explicitly changed
    const nextStructuredBody =
      payload.structuredBody !== undefined
        ? sanitizeStructuredBody(payload.structuredBody)
        : existing.structuredBody;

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
        typeof payload.imageCaption === 'string'
          ? payload.imageCaption.trim().slice(0, 300)
          : existing.imageCaption,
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
      isBreaking:
        typeof payload.isBreaking === 'boolean' ? payload.isBreaking : existing.isBreaking,
      isTrending:
        typeof payload.isTrending === 'boolean' ? payload.isTrending : existing.isTrending,
      isHeroFeatured:
        typeof payload.isHeroFeatured === 'boolean'
          ? payload.isHeroFeatured
          : existing.isHeroFeatured,
      status,
      // Real engagement counts NEVER get overwritten by editor or overrides!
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

    db.articles[idx] = updated;
    saveDbState(db);
    if (existing.image && existing.image !== updated.image) {
      void deleteUnreferencedArticleImage(existing.image, db.articles);
    }
    res.json({ article: updated });
  });

  // Admin custom article image upload (Supabase Storage when configured, persistent local fallback otherwise)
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
    async (req, res) => {
      if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
        res.status(400).json({
          error: 'Хоосон эсвэл дэмжигдээгүй файл байна. Зөвхөн JPG, JPEG, PNG, WEBP (дээд тал нь 10 MB) зөвшөөрөгдөнө.',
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
      const sb = getSupabaseStorageConfig();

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
            fetch(`${sb.url}/storage/v1/object/${sb.bucket}/${objectPath}`, {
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
            ensuredSupabaseBuckets.delete(`${sb.url}::${sb.bucket}`);
            const reEnsured = await ensureSupabaseStorageBucket(sb);
            if (reEnsured.ok) {
              uploadRes = await uploadToSupabase();
            }
          }

          if (!uploadRes.ok) {
            const errText = await uploadRes.text().catch(() => '');
            console.error('Supabase Storage upload error:', uploadRes.status, errText);
            res.status(502).json({
              error: 'Supabase Storage руу зураг байршуулахад алдаа гарлаа. Bucket болон эрхийн тохиргоог шалгана уу.',
            });
            return;
          }

          const publicUrl = `${sb.url}/storage/v1/object/public/${sb.bucket}/${objectPath}`;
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

      // Local persistent upload fallback when Supabase env vars are unset
      try {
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
      } catch (err) {
        console.error('Local image upload write failed:', err);
        res.status(500).json({ error: 'Зураг серверт хадгалах үед алдаа гарлаа.' });
      }
    }
  );

  app.delete('/api/admin/uploads/article-image', requireAdminAuth, async (req, res) => {
    const targetUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!targetUrl) {
      res.status(400).json({ error: 'Устгах зургийн хаяг хоосон байна.' });
      return;
    }
    const db = getDbState();
    await deleteUnreferencedArticleImage(targetUrl, db.articles);
    res.json({ ok: true });
  });

  app.patch('/api/admin/articles/:id/metrics', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }

    const existing = db.articles[idx];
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

    db.articles[idx] = updated;
    saveDbState(db);
    res.json({ article: updated });
  });

  app.patch('/api/admin/articles/:id/status', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const status = req.body?.status;
    if (!VALID_STATUSES.has(status)) {
      res.status(400).json({ error: 'Буруу төлөв байна.' });
      return;
    }
    const db = getDbState();
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }
    db.articles[idx] = {
      ...db.articles[idx],
      status,
      updatedAt: new Date().toISOString(),
    };
    saveDbState(db);
    res.json({ article: db.articles[idx] });
  });

  app.patch('/api/admin/articles/:id/breaking', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const idx = db.articles.findIndex((a) => a.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }
    db.articles[idx] = {
      ...db.articles[idx],
      isBreaking: !db.articles[idx].isBreaking,
      updatedAt: new Date().toISOString(),
    };
    saveDbState(db);
    res.json({ article: db.articles[idx] });
  });

  app.delete('/api/admin/articles/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const target = db.articles.find((a) => a.id === id);
    if (!target) {
      res.status(404).json({ error: 'Нийтлэл олдсонгүй.' });
      return;
    }
    db.articles = db.articles.filter((a) => a.id !== id);
    saveDbState(db);
    if (target.image) {
      void deleteUnreferencedArticleImage(target.image, db.articles);
    }
    res.json({ ok: true, id });
  });

  app.post('/api/admin/sources', requireAdminAuth, (req, res) => {
    const db = getDbState();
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
      website: isSafeImageOrUrl(payload.website) ?? 'https://example.mn',
      status: payload.status === 'inactive' ? 'inactive' : 'active',
      foundedYear:
        typeof payload.foundedYear === 'string' ? payload.foundedYear.trim().slice(0, 10) : '2026',
      methodologyNote:
        typeof payload.methodologyNote === 'string'
          ? payload.methodologyNote.trim().slice(0, 300)
          : 'Редакцийн шинжилгээний үзүүлэлт.',
    };

    db.sources = [source, ...db.sources];
    saveDbState(db);
    res.status(201).json({ source });
  });

  app.put('/api/admin/sources/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const idx = db.sources.findIndex((s) => s.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Эх сурвалж олдсонгүй.' });
      return;
    }

    const existing = db.sources[idx];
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
      description:
        typeof payload.description === 'string'
          ? payload.description.trim().slice(0, 500)
          : existing.description,
      factualityDemoScore:
        typeof payload.factualityDemoScore === 'number'
          ? Math.min(100, Math.max(0, Math.floor(payload.factualityDemoScore)))
          : existing.factualityDemoScore,
      lean,
      leanPosition,
      leanLabel,
      status:
        payload.status === 'active' || payload.status === 'inactive'
          ? payload.status
          : existing.status,
      website: isSafeImageOrUrl(payload.website) ?? existing.website,
    };

    db.sources[idx] = updated;
    saveDbState(db);
    res.json({ source: updated });
  });

  app.delete('/api/admin/sources/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const before = db.sources.length;
    db.sources = db.sources.filter((s) => s.id !== id);
    if (db.sources.length === before) {
      res.status(404).json({ error: 'Эх сурвалж олдсонгүй.' });
      return;
    }
    saveDbState(db);
    res.json({ ok: true, id });
  });

  app.patch('/api/admin/comments/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const status = req.body?.status;
    if (status !== 'approved' && status !== 'hidden') {
      res.status(400).json({ error: 'Буруу төлөв байна.' });
      return;
    }
    const db = getDbState();
    const idx = db.comments.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
      return;
    }
    db.comments[idx] = { ...db.comments[idx], status };
    saveDbState(db);
    res.json({ comment: db.comments[idx] });
  });

  app.delete('/api/admin/comments/:id', requireAdminAuth, (req, res) => {
    const { id } = req.params;
    const db = getDbState();
    const before = db.comments.length;
    db.comments = db.comments.filter((c) => c.id !== id);
    if (db.comments.length === before) {
      res.status(404).json({ error: 'Сэтгэгдэл олдсонгүй.' });
      return;
    }
    saveDbState(db);
    res.json({ ok: true, id });
  });

  app.patch('/api/admin/settings', requireAdminAuth, (req, res) => {
    const db = getDbState();
    const next = { ...db.siteSettings };
    if (typeof req.body?.breakingTickerEnabled === 'boolean') {
      next.breakingTickerEnabled = req.body.breakingTickerEnabled;
    }
    if (typeof req.body?.allowAnonymousComments === 'boolean') {
      next.allowAnonymousComments = req.body.allowAnonymousComments;
    }
    db.siteSettings = next;
    saveDbState(db);
    res.json({ siteSettings: next });
  });

  app.post('/api/admin/reset-demo', requireAdminAuth, (_req, res) => {
    const reset = resetContentKeepingAuth();
    res.json({
      articles: reset.articles,
      sources: reset.sources,
      comments: reset.comments,
      topics: reset.topics,
      coverageEvents: reset.coverageEvents,
      blindspots: reset.blindspots,
      digestItems: reset.digestItems,
      siteSettings: reset.siteSettings,
      totalSiteViews: reset.totalSiteViews,
      analytics: reset.analytics,
      systemStatus: getSystemStatus(),
    });
  });

  // Catch unmatched /api routes with JSON 404 before Vite SPA fallback
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API зам олдсонгүй.' });
  });

  // =========================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC DIST
  // =========================================================================

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(import.meta.dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const configuredSupabase = getSupabaseStorageConfig();
  if (configuredSupabase) {
    void ensureSupabaseStorageBucket(configuredSupabase);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ӨНӨӨДӨР. server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
