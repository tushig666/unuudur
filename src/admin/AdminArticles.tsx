import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Eye,
  ImagePlus,
  Loader2,
  Pencil,
  Plus,
  Radio,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { Article, ArticleSection, CategorySlug } from '../types';
import {
  CATEGORIES,
  formatDateMn,
  formatNumber,
  getCategoryLabel,
  getDisplayedCommentsCount,
  getDisplayedLikes,
  getDisplayedViews,
  getRealCommentsCount,
} from '../utils/format';
import { IMAGE_PRESETS } from '../utils/images';
import { EditorialImage } from '../components/ui/EditorialImage';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_IMAGE_EXTENSIONS = new Set(['jpg', 'jpeg', 'png', 'webp']);

function validateImageFile(file: File): string | null {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const mime = file.type.toLowerCase();
  const validMime = mime ? ALLOWED_IMAGE_MIME_TYPES.has(mime) : false;
  const validExt = ALLOWED_IMAGE_EXTENSIONS.has(ext);
  if (!validMime && !validExt) {
    return 'Зөвхөн JPG, JPEG, PNG, WEBP зураг оруулна уу.';
  }
  if (mime && !ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    return 'Файлын төрөл буруу байна. Зөвхөн JPG, JPEG, PNG, WEBP зөвшөөрөгдөнө.';
  }
  if (file.size <= 0) {
    return 'Хоосон файл байна. Хүчинтэй зураг сонгоно уу.';
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return 'Зургийн хэмжээ 10 MB-аас хэтрэхгүй байх ёстой.';
  }
  return null;
}

function blocksToText(article: Article): string {
  if (article.structuredBody && article.structuredBody.length > 0) {
    return article.structuredBody
      .map((b) => {
        if (b.type === 'heading') return `## ${b.content}`;
        if (b.type === 'quote') return `> ${b.content}${b.author ? ` — ${b.author}` : ''}`;
        if (b.type === 'image') return `![${b.caption ?? ''}](${b.content})`;
        return b.content;
      })
      .join('\n\n');
  }
  return article.content.join('\n\n');
}

function textToBlocks(raw: string): { content: string[]; structuredBody: ArticleSection[] } {
  const chunks = raw
    .split(/\n\n+/)
    .map((c) => c.trim())
    .filter(Boolean);

  const content: string[] = [];
  const structuredBody: ArticleSection[] = [];

  for (const chunk of chunks) {
    if (chunk.startsWith('## ')) {
      const text = chunk.slice(3).trim();
      if (text) {
        structuredBody.push({ type: 'heading', content: text });
      }
    } else if (chunk.startsWith('> ')) {
      const inner = chunk.slice(2).trim();
      const dashIdx = inner.lastIndexOf(' — ');
      if (dashIdx > 0) {
        const quoteText = inner.slice(0, dashIdx).trim();
        const author = inner.slice(dashIdx + 3).trim();
        structuredBody.push({ type: 'quote', content: quoteText, author });
        content.push(quoteText);
      } else if (inner) {
        structuredBody.push({ type: 'quote', content: inner });
        content.push(inner);
      }
    } else {
      const imgMatch = chunk.match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/);
      if (imgMatch) {
        const caption = imgMatch[1].trim();
        const imgUrl = imgMatch[2].trim();
        structuredBody.push({
          type: 'image',
          content: imgUrl,
          caption: caption || undefined,
        });
      } else {
        structuredBody.push({ type: 'paragraph', content: chunk });
        content.push(chunk);
      }
    }
  }

  return { content, structuredBody };
}

export const AdminArticles: React.FC = () => {
  const {
    adminArticles,
    adminSources,
    adminComments,
    saveArticle,
    deleteArticle,
    updateArticleStatus,
    uploadArticleImage,
    deleteUploadedArticleImage,
    showToast,
  } = useNewsStore();

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Article['status']>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategorySlug>('all');
  const [editing, setEditing] = useState<Article | null>(null);
  const [isNewArticle, setIsNewArticle] = useState(false);
  const [bodyDraft, setBodyDraft] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [showPreview, setShowPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);
  const [originalSavedImage, setOriginalSavedImage] = useState<string>('');
  const [sessionUploadedUrls, setSessionUploadedUrls] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return adminArticles.filter((a) => {
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (q) {
        return (
          a.title.toLowerCase().includes(q) ||
          a.author.toLowerCase().includes(q) ||
          a.sourceName.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [adminArticles, query, statusFilter, categoryFilter]);

  const resetUploadState = () => {
    setUploadingImage(false);
    setUploadProgress(0);
    setUploadError(null);
    setUploadSuccess(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const cleanupTempUploads = async (urlsToKeep: string[]) => {
    const toRemove = sessionUploadedUrls.filter((u) => !urlsToKeep.includes(u));
    for (const url of toRemove) {
      await deleteUploadedArticleImage(url);
    }
    setSessionUploadedUrls([]);
  };

  const startNewArticle = () => {
    const now = new Date().toISOString();
    const fresh: Article = {
      id: `art-${Date.now()}`,
      title: '',
      subtitle: '',
      summary: '',
      content: [''],
      category: 'mongolia',
      author: 'Редакцийн баг',
      sourceId: 'unuudur',
      sourceName: 'ӨНӨӨДӨР.',
      image: IMAGE_PRESETS[0].url,
      publishedAt: now,
      updatedAt: now,
      readTimeMinutes: 4,
      tags: ['Монгол'],
      topicSlugs: [],
      views: 0,
      likes: 0,
      displayViewsOverride: null,
      displayLikesOverride: null,
      displayCommentsOverride: null,
      isBreaking: false,
      isTrending: false,
      isHeroFeatured: false,
      status: 'draft',
      relatedSources: [],
    };
    setIsNewArticle(true);
    setEditing(fresh);
    setOriginalSavedImage('');
    setSessionUploadedUrls([]);
    setBodyDraft('');
    setTagsInput('Монгол');
    setShowPreview(false);
    resetUploadState();
  };

  const openEditArticle = (art: Article) => {
    setIsNewArticle(false);
    setEditing({
      ...art,
      displayViewsOverride: art.displayViewsOverride ?? null,
      displayLikesOverride: art.displayLikesOverride ?? null,
      displayCommentsOverride: art.displayCommentsOverride ?? null,
    });
    setOriginalSavedImage(art.image);
    setSessionUploadedUrls([]);
    setBodyDraft(blocksToText(art));
    setTagsInput(art.tags.join(', '));
    setShowPreview(false);
    resetUploadState();
  };

  const handleCloseEditor = () => {
    if (uploadingImage) return;
    void cleanupTempUploads(originalSavedImage ? [originalSavedImage] : []);
    resetUploadState();
    setEditing(null);
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing || uploadingImage) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setUploadError(validationError);
      setUploadSuccess(null);
      showToast(validationError, 'error');
      return;
    }

    setUploadError(null);
    setUploadSuccess(null);
    setUploadingImage(true);
    setUploadProgress(5);

    const previousImage = editing.image;
    const result = await uploadArticleImage(file, (pct) => setUploadProgress(pct));

    setUploadingImage(false);

    if (!result.ok || !result.url) {
      setUploadProgress(0);
      setUploadError(result.error || 'Зураг байршуулах үед алдаа гарлаа.');
      return;
    }

    const uploadedUrl = result.url;
    setEditing((prev) => (prev ? { ...prev, image: uploadedUrl } : prev));
    setSessionUploadedUrls((prev) => [...prev, uploadedUrl]);
    setUploadSuccess('Зураг амжилттай байршуулагдлаа. Нийтлэлээ хадгална уу.');

    // If the user previously uploaded another temporary unsaved image in this session, clean it up
    if (
      previousImage &&
      previousImage !== originalSavedImage &&
      sessionUploadedUrls.includes(previousImage)
    ) {
      void deleteUploadedArticleImage(previousImage);
      setSessionUploadedUrls((prev) => prev.filter((u) => u !== previousImage).concat(uploadedUrl));
    }
  };

  const handleRemoveImage = () => {
    if (!editing || uploadingImage) return;
    const currentImage = editing.image;
    setEditing({ ...editing, image: '' });
    setUploadError(null);
    setUploadSuccess(null);
    if (
      currentImage &&
      currentImage !== originalSavedImage &&
      sessionUploadedUrls.includes(currentImage)
    ) {
      void deleteUploadedArticleImage(currentImage);
      setSessionUploadedUrls((prev) => prev.filter((u) => u !== currentImage));
    }
  };

  const handleSelectPresetImage = (nextUrl: string) => {
    if (!editing || uploadingImage) return;
    const currentImage = editing.image;
    setEditing({ ...editing, image: nextUrl });
    setUploadError(null);
    setUploadSuccess(null);
    if (
      currentImage &&
      currentImage !== nextUrl &&
      currentImage !== originalSavedImage &&
      sessionUploadedUrls.includes(currentImage)
    ) {
      void deleteUploadedArticleImage(currentImage);
      setSessionUploadedUrls((prev) => prev.filter((u) => u !== currentImage));
    }
  };

  const handleOverrideChange = (
    field: 'displayViewsOverride' | 'displayLikesOverride' | 'displayCommentsOverride',
    raw: string
  ) => {
    if (!editing) return;
    if (raw.trim() === '') {
      setEditing({ ...editing, [field]: null });
      return;
    }
    const parsed = Math.max(0, Math.floor(Number(raw)));
    if (!Number.isFinite(parsed)) return;
    setEditing({ ...editing, [field]: parsed });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim() || saving || uploadingImage) return;

    if (!editing.image.trim()) {
      const msg = 'Нийтлэлийн зураг оруулна уу эсвэл бэлэн сангаас сонгоно уу.';
      setUploadError(msg);
      showToast(msg, 'error');
      return;
    }

    setSaving(true);
    const matchedSource = adminSources.find((s) => s.id === editing.sourceId);
    const { content, structuredBody } = textToBlocks(bodyDraft);
    const finalContent =
      content.length > 0 ? content : [editing.subtitle.trim() || editing.title.trim()];

    const parsedTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const payload: Article = {
      ...editing,
      sourceName: matchedSource?.name ?? editing.sourceName,
      summary:
        editing.summary.trim() || editing.subtitle.trim() || finalContent[0].slice(0, 160),
      content: finalContent,
      structuredBody: structuredBody.length > 0 ? structuredBody : undefined,
      tags: parsedTags.length > 0 ? parsedTags : ['Монгол'],
    };

    const ok = await saveArticle(payload, isNewArticle);
    setSaving(false);
    if (ok) {
      void cleanupTempUploads([payload.image]);
      resetUploadState();
      setEditing(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteId) return;
    const id = confirmDeleteId;
    setConfirmDeleteId(null);
    await deleteArticle(id);
  };

  if (editing) {
    const realComments = getRealCommentsCount(editing.id, adminComments);
    const previewBlocks = textToBlocks(bodyDraft).structuredBody;
    const displayedViewsPreview = getDisplayedViews(editing);
    const displayedLikesPreview = getDisplayedLikes(editing);
    const displayedCommentsPreview = getDisplayedCommentsCount(editing, adminComments);
    const isPresetImage = IMAGE_PRESETS.some((img) => img.url === editing.image);

    return (
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#242424] pb-4">
          <h2 className="text-lg font-bold text-[#FFFFFF]">
            {isNewArticle ? 'Шинэ нийтлэл үүсгэх' : 'Нийтлэл засах'}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#161616] border border-[#242424] text-[#FFFFFF] rounded-lg"
            >
              <Eye className="w-3.5 h-3.5 text-[#2878FF]" />
              {showPreview ? 'Засах горим' : 'Урьдчилан харах'}
            </button>
            <button
              type="button"
              onClick={handleCloseEditor}
              disabled={uploadingImage}
              className="p-1.5 text-[#A0A0A0] hover:text-[#FFFFFF] disabled:opacity-50"
              aria-label="Хаах"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {showPreview ? (
          <div className="max-w-3xl space-y-5">
            <div className="text-xs text-[#2878FF] font-semibold">
              {getCategoryLabel(editing.category)} · {editing.author} · {editing.sourceName} ·{' '}
              {editing.readTimeMinutes} мин унших
            </div>
            <h3 className="text-2xl font-extrabold text-[#FFFFFF]">
              {editing.title || 'Гарчиггүй'}
            </h3>
            <p className="text-sm text-[#A0A0A0]">{editing.subtitle}</p>
            <div className="aspect-[16/9] rounded-xl overflow-hidden border border-[#242424]">
              <EditorialImage
                src={editing.image}
                alt={editing.title || 'Preview'}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-4 text-sm text-[#FFFFFF]/90 leading-relaxed">
              {previewBlocks.map((b, i) => {
                if (b.type === 'heading') {
                  return (
                    <h4 key={i} className="text-lg font-bold text-[#FFFFFF] pt-2">
                      {b.content}
                    </h4>
                  );
                }
                if (b.type === 'quote') {
                  return (
                    <blockquote
                      key={i}
                      className="py-3 px-4 border-l-2 border-[#2878FF] bg-[#0A0A0A] text-[#FFFFFF]"
                    >
                      “{b.content}”
                      {b.author && (
                        <div className="text-xs text-[#A0A0A0] mt-1">— {b.author}</div>
                      )}
                    </blockquote>
                  );
                }
                if (b.type === 'image') {
                  return (
                    <figure key={i} className="space-y-1.5">
                      <div className="aspect-[16/9] rounded-lg overflow-hidden border border-[#242424]">
                        <EditorialImage
                          src={b.content}
                          alt={b.caption || editing.title || 'Preview'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      {b.caption && (
                        <figcaption className="text-xs text-[#A0A0A0]">{b.caption}</figcaption>
                      )}
                    </figure>
                  );
                }
                return <p key={i}>{b.content}</p>;
              })}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs text-[#A0A0A0] mb-1.5">Гарчиг *</label>
                <input
                  type="text"
                  required
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="Нийтлэлийн үндсэн гарчиг"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-[#A0A0A0] mb-1.5">Дэд гарчиг</label>
                <input
                  type="text"
                  value={editing.subtitle}
                  onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })}
                  placeholder="Товч тайлбар өгүүлбэр"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-[#A0A0A0] mb-1.5">
                  Хураангуй (Нийтлэлийн карт дээр харагдах товч агуулга)
                </label>
                <textarea
                  rows={2}
                  value={editing.summary}
                  onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
                  placeholder="Хоосон орхивол дэд гарчгаас автоматаар авна"
                  className="w-full px-3.5 py-2 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A0A0A0] mb-1.5">Ангилал</label>
                <select
                  value={editing.category}
                  onChange={(e) =>
                    setEditing({ ...editing, category: e.target.value as CategorySlug })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#A0A0A0] mb-1.5">Эх сурвалж</label>
                <select
                  value={editing.sourceId}
                  onChange={(e) => {
                    const src = adminSources.find((s) => s.id === e.target.value);
                    setEditing({
                      ...editing,
                      sourceId: e.target.value,
                      sourceName: src?.name ?? editing.sourceName,
                    });
                  }}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none"
                >
                  {adminSources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#A0A0A0] mb-1.5">Зохиогч</label>
                <input
                  type="text"
                  value={editing.author}
                  onChange={(e) => setEditing({ ...editing, author: e.target.value })}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A0A0A0] mb-1.5">Унших хугацаа (мин)</label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={editing.readTimeMinutes}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      readTimeMinutes: Math.max(1, Number(e.target.value) || 4),
                    })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none"
                />
              </div>

              {/* Article Cover Image: Custom Upload + Predefined Collection */}
              <div className="md:col-span-2 bg-[#0A0A0A] border border-[#242424] rounded-xl p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-[#FFFFFF]">
                      Нийтлэлийн зураг
                    </label>
                    <p className="text-[11px] text-[#707070] mt-0.5">
                      Компьютероос зураг байршуулах (JPG, JPEG, PNG, WEBP · дээд тал нь 10 MB) эсвэл бэлэн сангаас сонгох боломжтой.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                  {/* Live Thumbnail Preview */}
                  <div className="lg:col-span-5">
                    {editing.image ? (
                      <div className="relative aspect-[16/9] rounded-lg overflow-hidden border border-[#242424] bg-[#111111]">
                        <EditorialImage
                          src={editing.image}
                          alt={editing.title || 'Нийтлэлийн зураг'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="aspect-[16/9] rounded-lg border border-dashed border-[#242424] bg-[#111111] flex flex-col items-center justify-center p-4 text-center">
                        <ImagePlus className="w-6 h-6 text-[#707070] mb-1.5" />
                        <span className="text-xs text-[#A0A0A0]">Зураг сонгоогүй байна</span>
                      </div>
                    )}
                  </div>

                  {/* Upload Controls & Predefined Preset Selector */}
                  <div className="lg:col-span-7 space-y-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      onChange={(e) => void handleFileSelected(e)}
                      className="hidden"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={uploadingImage}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg transition-colors"
                      >
                        {uploadingImage ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        {editing.image ? 'Зураг солих (Файл оруулах)' : 'Зураг байршуулах'}
                      </button>

                      {editing.image && (
                        <button
                          type="button"
                          disabled={uploadingImage}
                          onClick={handleRemoveImage}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#161616] hover:bg-[#111111] border border-[#242424] text-[#A0A0A0] hover:text-[#EF4444] disabled:opacity-50 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Зураг арилгах
                        </button>
                      )}
                    </div>

                    {/* Upload Progress Bar */}
                    {uploadingImage && (
                      <div className="space-y-1.5" aria-live="polite">
                        <div className="flex items-center justify-between text-[11px] text-[#A0A0A0] font-mono tabular-nums">
                          <span>Зураг байршуулж байна...</span>
                          <span>{uploadProgress}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-[#161616] border border-[#242424] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#2878FF] transition-all duration-150"
                            style={{ width: `${uploadProgress}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Validation / Upload Feedback */}
                    {uploadError && (
                      <div className="text-xs text-[#EF4444] bg-[#111111] border border-[#EF4444]/40 rounded-lg px-3 py-2">
                        {uploadError}
                      </div>
                    )}
                    {uploadSuccess && !uploadError && (
                      <div className="text-xs text-[#2878FF] bg-[#111111] border border-[#2878FF]/40 rounded-lg px-3 py-2">
                        {uploadSuccess}
                      </div>
                    )}

                    <div>
                      <label className="block text-[11px] text-[#A0A0A0] mb-1">
                        Эсвэл бэлэн зургийн сангаас сонгох
                      </label>
                      <select
                        value={editing.image}
                        disabled={uploadingImage}
                        onChange={(e) => handleSelectPresetImage(e.target.value)}
                        className="w-full px-3.5 py-2 text-xs bg-[#111111] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none disabled:opacity-60"
                      >
                        {!editing.image && <option value="">Зураг сонгоогүй</option>}
                        {editing.image && !isPresetImage && (
                          <option value={editing.image}>Байршуулсан зураг</option>
                        )}
                        {IMAGE_PRESETS.map((img) => (
                          <option key={img.label} value={img.url}>
                            {img.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] text-[#A0A0A0] mb-1">
                        Зургийн тайлбар (Заавал биш)
                      </label>
                      <input
                        type="text"
                        value={editing.imageCaption ?? ''}
                        onChange={(e) =>
                          setEditing({ ...editing, imageCaption: e.target.value })
                        }
                        placeholder="Зургийн доор харагдах тайлбар эсвэл эх сурвалж"
                        className="w-full px-3.5 py-2 text-xs bg-[#111111] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-[#A0A0A0] mb-1.5">Төлөв</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as Article['status'] })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none"
                >
                  <option value="published">Нийтэлсэн</option>
                  <option value="draft">Ноорог</option>
                  <option value="unpublished">Нийтлэл буцаасан</option>
                </select>
              </div>

              <div className="md:col-span-2 flex flex-wrap gap-4 py-2">
                <label className="inline-flex items-center gap-2 text-xs text-[#FFFFFF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.isBreaking}
                    onChange={(e) => setEditing({ ...editing, isBreaking: e.target.checked })}
                    className="accent-[#EF4444]"
                  />
                  Шуурхай мэдээ (LIVE Ticker)
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#FFFFFF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editing.isTrending}
                    onChange={(e) => setEditing({ ...editing, isTrending: e.target.checked })}
                    className="accent-[#2878FF]"
                  />
                  Тренд тэмдэглэгээ
                </label>
                <label className="inline-flex items-center gap-2 text-xs text-[#FFFFFF] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(editing.isHeroFeatured)}
                    onChange={(e) =>
                      setEditing({ ...editing, isHeroFeatured: e.target.checked })
                    }
                    className="accent-[#2878FF]"
                  />
                  Нүүр хуудасны гол онцлох
                </label>
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-[#A0A0A0] mb-1.5">
                  Шошго (таслалаар тусгаарлана)
                </label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs text-[#A0A0A0] mb-1.5">
                  Нийтлэлийн үндсэн бичвэр (Хоосон мөрөөр тусгаарлана. Дэд гарчиг: `## Гарчиг`, эшлэл: `&gt; Эшлэл — Зохиогч`, зураг: `![Тайлбар](URL)`)
                </label>
                <textarea
                  rows={9}
                  value={bodyDraft}
                  onChange={(e) => setBodyDraft(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none leading-relaxed"
                />
              </div>
            </div>

            {/* Real Data vs Display Override Side-by-Side Panel */}
            <div className="bg-[#0A0A0A] border border-[#242424] rounded-xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#242424] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#FFFFFF]">
                    Бодит ба Харагдах статистик (Real vs Display Override)
                  </h3>
                  <p className="text-[11px] text-[#A0A0A0]">
                    Display override оруулаагүй бол бодит өгөгдөл олон нийтэд харагдана. Override өөрчлөхөд бодит тоо хэзээ ч устахгүй.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Views */}
                <div className="bg-[#111111] border border-[#242424] rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#FFFFFF]">Үзэлт (Views)</span>
                    <span className="font-mono text-[#A0A0A0] tabular-nums">
                      Бодит: {formatNumber(editing.views)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      placeholder="Автомат (Бодит)"
                      value={editing.displayViewsOverride ?? ''}
                      onChange={(e) => handleOverrideChange('displayViewsOverride', e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded text-[#FFFFFF]"
                    />
                    {editing.displayViewsOverride !== null &&
                      editing.displayViewsOverride !== undefined && (
                        <button
                          type="button"
                          onClick={() => handleOverrideChange('displayViewsOverride', '')}
                          title="Цэвэрлэх"
                          className="p-1.5 text-xs bg-[#161616] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] rounded"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                  </div>
                  <div className="text-[11px] text-[#2878FF] font-mono tabular-nums">
                    Олон нийтэд харагдах: {formatNumber(displayedViewsPreview)}
                  </div>
                </div>

                {/* Likes */}
                <div className="bg-[#111111] border border-[#242424] rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#FFFFFF]">Лайк (Likes)</span>
                    <span className="font-mono text-[#A0A0A0] tabular-nums">
                      Бодит: {formatNumber(editing.likes)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      placeholder="Автомат (Бодит)"
                      value={editing.displayLikesOverride ?? ''}
                      onChange={(e) => handleOverrideChange('displayLikesOverride', e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded text-[#FFFFFF]"
                    />
                    {editing.displayLikesOverride !== null &&
                      editing.displayLikesOverride !== undefined && (
                        <button
                          type="button"
                          onClick={() => handleOverrideChange('displayLikesOverride', '')}
                          title="Цэвэрлэх"
                          className="p-1.5 text-xs bg-[#161616] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] rounded"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                  </div>
                  <div className="text-[11px] text-[#2878FF] font-mono tabular-nums">
                    Олон нийтэд харагдах: {formatNumber(displayedLikesPreview)}
                  </div>
                </div>

                {/* Comments */}
                <div className="bg-[#111111] border border-[#242424] rounded-lg p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#FFFFFF]">Сэтгэгдэл (Comments)</span>
                    <span className="font-mono text-[#A0A0A0] tabular-nums">
                      Бодит: {formatNumber(realComments)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      placeholder="Автомат (Бодит)"
                      value={editing.displayCommentsOverride ?? ''}
                      onChange={(e) =>
                        handleOverrideChange('displayCommentsOverride', e.target.value)
                      }
                      className="w-full px-3 py-1.5 text-xs font-mono bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded text-[#FFFFFF]"
                    />
                    {editing.displayCommentsOverride !== null &&
                      editing.displayCommentsOverride !== undefined && (
                        <button
                          type="button"
                          onClick={() => handleOverrideChange('displayCommentsOverride', '')}
                          title="Цэвэрлэх"
                          className="p-1.5 text-xs bg-[#161616] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] rounded"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      )}
                  </div>
                  <div className="text-[11px] text-[#2878FF] font-mono tabular-nums">
                    Олон нийтэд харагдах: {formatNumber(displayedCommentsPreview)}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#242424]">
              <button
                type="button"
                onClick={handleCloseEditor}
                disabled={uploadingImage}
                className="px-4 py-2 text-xs font-medium text-[#A0A0A0] hover:text-[#FFFFFF] disabled:opacity-50"
              >
                Цуцлах
              </button>
              <button
                type="submit"
                disabled={saving || uploadingImage}
                className="px-5 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg transition-colors"
              >
                {saving ? 'Хадгалж байна...' : 'Хадгалах'}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div
          className="fixed inset-0 z-50 bg-[#000000]/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-sm w-full bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-[#EF4444]">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-sm font-bold text-[#FFFFFF]">Нийтлэл устгах уу?</h3>
            </div>
            <p className="text-xs text-[#A0A0A0] leading-relaxed">
              Энэ үйлдэл нийтлэлийг серверээс бүрмөсөн устгана. Буцаах боломжгүй.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-2 text-xs bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] rounded-lg"
              >
                Болих
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-xs font-semibold bg-[#EF4444] hover:bg-[#dc2626] text-white rounded-lg"
              >
                Тийм, устгах
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-[#707070] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Гарчиг, зохиогч, эх сурвалжаар шүүх..."
              className="w-full pl-9 pr-3 py-2 text-xs bg-[#111111] border border-[#242424] rounded-lg text-[#FFFFFF] placeholder-[#707070] focus:outline-none focus:border-[#2878FF]"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | Article['status'])}
            className="px-3 py-2 text-xs bg-[#111111] border border-[#242424] rounded-lg text-[#FFFFFF]"
          >
            <option value="all">Бүх төлөв</option>
            <option value="published">Нийтэлсэн</option>
            <option value="draft">Ноорог</option>
            <option value="unpublished">Буцаасан</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CategorySlug)}
            className="px-3 py-2 text-xs bg-[#111111] border border-[#242424] rounded-lg text-[#FFFFFF]"
          >
            <option value="all">Бүх ангилал</option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={startNewArticle}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Шинэ нийтлэл
        </button>
      </div>

      <div className="bg-[#111111] border border-[#242424] rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#0A0A0A] border-b border-[#242424] text-[#A0A0A0]">
              <tr>
                <th className="py-3 px-4 font-semibold">Гарчиг</th>
                <th className="py-3 px-4 font-semibold">Ангилал</th>
                <th className="py-3 px-4 font-semibold">Төлөв</th>
                <th className="py-3 px-4 font-semibold text-right">Үзэлт (Бодит / Харагдах)</th>
                <th className="py-3 px-4 font-semibold text-right">Лайк (Бодит / Харагдах)</th>
                <th className="py-3 px-4 font-semibold">Огноо</th>
                <th className="py-3 px-4 font-semibold text-right">Үйлдэл</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242424]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#A0A0A0]">
                    Шүүлтүүрт тохирох нийтлэл олдсонгүй.
                  </td>
                </tr>
              ) : (
                filtered.map((art) => {
                  const dispViews = getDisplayedViews(art);
                  const dispLikes = getDisplayedLikes(art);
                  const hasViewOverride = typeof art.displayViewsOverride === 'number';
                  const hasLikeOverride = typeof art.displayLikesOverride === 'number';

                  return (
                    <tr key={art.id} className="hover:bg-[#161616]/60 transition-colors">
                      <td className="py-3 px-4 max-w-md">
                        <div className="flex items-center gap-2">
                          {art.isBreaking && (
                            <Radio className="w-3.5 h-3.5 text-[#EF4444] shrink-0" />
                          )}
                          <span className="font-semibold text-[#FFFFFF] line-clamp-1">
                            {art.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-[#707070]">
                          {art.author} · {art.sourceName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-[#A0A0A0] whitespace-nowrap">
                        {getCategoryLabel(art.category)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <select
                          value={art.status}
                          onChange={(e) =>
                            void updateArticleStatus(art.id, e.target.value as Article['status'])
                          }
                          className="px-2 py-1 text-[11px] bg-[#0A0A0A] border border-[#242424] rounded text-[#FFFFFF]"
                        >
                          <option value="published">Нийтэлсэн</option>
                          <option value="draft">Ноорог</option>
                          <option value="unpublished">Буцаасан</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-[#A0A0A0]">{formatNumber(art.views)}</span>
                        <span className="text-[#707070] mx-1">/</span>
                        <span className={hasViewOverride ? 'text-[#2878FF] font-semibold' : 'text-[#FFFFFF]'}>
                          {formatNumber(dispViews)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                        <span className="text-[#A0A0A0]">{formatNumber(art.likes)}</span>
                        <span className="text-[#707070] mx-1">/</span>
                        <span className={hasLikeOverride ? 'text-[#2878FF] font-semibold' : 'text-[#FFFFFF]'}>
                          {formatNumber(dispLikes)}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#A0A0A0] tabular-nums whitespace-nowrap">
                        {formatDateMn(art.publishedAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditArticle(art)}
                            aria-label="Засах"
                            className="p-1.5 rounded bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(art.id)}
                            aria-label="Устгах"
                            className="p-1.5 rounded bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#EF4444]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
