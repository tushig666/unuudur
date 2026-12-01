import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Database,
  FileJson,
  FileUp,
  Layers,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Upload,
  X,
} from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import type { ImportBundlePayload, ImportEditorialBundleResponse } from '../types';
import { formatDateMn, formatNumber, getCategoryLabel } from '../utils/format';
import { validateImportBundleClient } from '../utils/importBundleValidator';

const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // Matches express.json({ limit: '5mb' })
const IMPORT_HISTORY_STORAGE_KEY = 'unuudur_imported_bundle_history_v1';

interface ImportedBundleRecord {
  hash: string;
  fileName: string;
  importedAt: string;
  articleCount: number;
}

function readImportHistory(): ImportedBundleRecord[] {
  try {
    const raw = localStorage.getItem(IMPORT_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ImportedBundleRecord[]) : [];
  } catch {
    return [];
  }
}

function saveImportHistoryRecord(record: ImportedBundleRecord): ImportedBundleRecord[] {
  const existing = readImportHistory().filter((r) => r.hash !== record.hash);
  const updated = [record, ...existing].slice(0, 20);
  try {
    localStorage.setItem(IMPORT_HISTORY_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage quota errors
  }
  return updated;
}

async function computeContentFingerprint(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(text);
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below when subtle crypto is unavailable
  }
  let h1 = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    h1 ^= text.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fnv-${(h1 >>> 0).toString(16)}-${text.length}`;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

interface ParsedFileState {
  fileName: string;
  fileSize: number;
  fingerprint: string;
  rawPayload: unknown | null;
  validatedBundle: ImportBundlePayload | null;
  validationErrors: string[];
  parseError: string | null;
}

export const AdminJsonImport: React.FC = () => {
  const {
    adminArticles,
    adminSources,
    adminTopics,
    adminCoverageEvents,
    adminBlindspots,
    adminDigestItems,
    adminSystemStatus,
    importEditorialBundle,
  } = useNewsStore();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [readingFile, setReadingFile] = useState(false);
  const [parsedState, setParsedState] = useState<ParsedFileState | null>(null);
  const [duplicateAcknowledged, setDuplicateAcknowledged] = useState(false);
  const [confirmStepOpen, setConfirmStepOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submittedInView, setSubmittedInView] = useState(false);
  const [serverResponse, setServerResponse] = useState<ImportEditorialBundleResponse | null>(null);
  const [importHistory, setImportHistory] = useState<ImportedBundleRecord[]>(() =>
    readImportHistory()
  );

  const existingRefs = useMemo(
    () => ({
      sourceIds: new Set(adminSources.map((s) => s.id)),
      topicSlugs: new Set(adminTopics.map((t) => t.slug)),
      articleIds: new Set(adminArticles.map((a) => a.id)),
      eventIds: new Set(adminCoverageEvents.map((e) => e.id)),
    }),
    [adminArticles, adminCoverageEvents, adminSources, adminTopics]
  );

  const duplicateCheck = useMemo(() => {
    const bundle = parsedState?.validatedBundle;
    if (!bundle) {
      return {
        hasDuplicates: false,
        priorHistory: null as ImportedBundleRecord | null,
        existingCounts: {
          articles: 0,
          sources: 0,
          topics: 0,
          coverageEvents: 0,
          blindspots: 0,
          digestItems: 0,
        },
        totalExistingMatches: 0,
      };
    }

    const existingBlindspotIds = new Set(adminBlindspots.map((b) => b.id));
    const existingDigestIds = new Set(adminDigestItems.map((d) => d.id));

    const existingCounts = {
      articles: bundle.articles.filter((a) => existingRefs.articleIds.has(a.id)).length,
      sources: bundle.sources.filter((s) => existingRefs.sourceIds.has(s.id)).length,
      topics: bundle.topics.filter((t) => existingRefs.topicSlugs.has(t.slug)).length,
      coverageEvents: bundle.coverageEvents.filter((e) => existingRefs.eventIds.has(e.id)).length,
      blindspots: bundle.blindspots.filter((b) => existingBlindspotIds.has(b.id)).length,
      digestItems: bundle.digestItems.filter((d) => existingDigestIds.has(d.id)).length,
    };

    const totalExistingMatches =
      existingCounts.articles +
      existingCounts.sources +
      existingCounts.topics +
      existingCounts.coverageEvents +
      existingCounts.blindspots +
      existingCounts.digestItems;

    const priorHistory =
      importHistory.find((entry) => entry.hash === parsedState.fingerprint) ?? null;

    return {
      hasDuplicates: totalExistingMatches > 0 || Boolean(priorHistory),
      priorHistory,
      existingCounts,
      totalExistingMatches,
    };
  }, [
    adminBlindspots,
    adminDigestItems,
    existingRefs,
    importHistory,
    parsedState,
  ]);

  const categoryBreakdown = useMemo(() => {
    if (!parsedState?.validatedBundle) return [];
    const map = new Map<string, number>();
    for (const art of parsedState.validatedBundle.articles) {
      map.set(art.category, (map.get(art.category) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([slug, count]) => ({
      slug,
      label: getCategoryLabel(slug),
      count,
    }));
  }, [parsedState]);

  const resetSelection = () => {
    setParsedState(null);
    setDuplicateAcknowledged(false);
    setConfirmStepOpen(false);
    setSubmittedInView(false);
    setServerResponse(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const processSelectedFile = async (file: File) => {
    setReadingFile(true);
    setDuplicateAcknowledged(false);
    setConfirmStepOpen(false);
    setSubmittedInView(false);
    setServerResponse(null);

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (ext !== 'json' && file.type !== 'application/json') {
      setParsedState({
        fileName: file.name,
        fileSize: file.size,
        fingerprint: '',
        rawPayload: null,
        validatedBundle: null,
        validationErrors: [],
        parseError: 'Зөвхөн .json өргөтгөлтэй файл сонгоно уу.',
      });
      setReadingFile(false);
      return;
    }

    if (file.size <= 0) {
      setParsedState({
        fileName: file.name,
        fileSize: file.size,
        fingerprint: '',
        rawPayload: null,
        validatedBundle: null,
        validationErrors: [],
        parseError: 'Сонгосон файл хоосон байна.',
      });
      setReadingFile(false);
      return;
    }

    if (file.size > MAX_IMPORT_BYTES) {
      setParsedState({
        fileName: file.name,
        fileSize: file.size,
        fingerprint: '',
        rawPayload: null,
        validatedBundle: null,
        validationErrors: [],
        parseError: `Файлын хэмжээ ${formatBytes(file.size)} байна. Серверийн дээд хязгаар 5 MB тул жижиг багцаар оруулна уу.`,
      });
      setReadingFile(false);
      return;
    }

    try {
      const text = await file.text();
      const fingerprint = await computeContentFingerprint(text);
      let rawPayload: unknown;
      try {
        rawPayload = JSON.parse(text);
      } catch (err) {
        setParsedState({
          fileName: file.name,
          fileSize: file.size,
          fingerprint,
          rawPayload: null,
          validatedBundle: null,
          validationErrors: [],
          parseError: `JSON бүтцийн алдаа: ${err instanceof Error ? err.message : 'Унших боломжгүй байна.'}`,
        });
        setReadingFile(false);
        return;
      }

      const validation = validateImportBundleClient(rawPayload, existingRefs);
      if (!validation.ok) {
        setParsedState({
          fileName: file.name,
          fileSize: file.size,
          fingerprint,
          rawPayload,
          validatedBundle: null,
          validationErrors: validation.errors,
          parseError: null,
        });
      } else {
        setParsedState({
          fileName: file.name,
          fileSize: file.size,
          fingerprint,
          rawPayload,
          validatedBundle: validation.bundle,
          validationErrors: [],
          parseError: null,
        });
      }
    } catch {
      setParsedState({
        fileName: file.name,
        fileSize: file.size,
        fingerprint: '',
        rawPayload: null,
        validatedBundle: null,
        validationErrors: [],
        parseError: 'Файлыг унших үед алдаа гарлаа.',
      });
    } finally {
      setReadingFile(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void processSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (submitting || readingFile) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    void processSelectedFile(file);
  };

  const handleConfirmImport = async () => {
    if (
      !parsedState?.validatedBundle ||
      !parsedState.rawPayload ||
      submitting ||
      submittedInView
    ) {
      return;
    }
    if (duplicateCheck.hasDuplicates && !duplicateAcknowledged) {
      return;
    }

    setSubmitting(true);
    const result = await importEditorialBundle(parsedState.rawPayload);
    setSubmitting(false);
    setConfirmStepOpen(false);
    setServerResponse(result);

    if (result.ok) {
      setSubmittedInView(true);
      const updated = saveImportHistoryRecord({
        hash: parsedState.fingerprint,
        fileName: parsedState.fileName,
        importedAt: new Date().toISOString(),
        articleCount: parsedState.validatedBundle.articles.length,
      });
      setImportHistory(updated);
    }
  };

  const isValidBundle = Boolean(parsedState?.validatedBundle && !parsedState.parseError);
  const canOpenConfirmation =
    isValidBundle &&
    !submitting &&
    !submittedInView &&
    (!duplicateCheck.hasDuplicates || duplicateAcknowledged);

  const summaryRows = serverResponse?.summary
    ? [
        { key: 'articles', label: 'Нийтлэлүүд', counts: serverResponse.summary.articles },
        { key: 'sources', label: 'Эх сурвалжууд', counts: serverResponse.summary.sources },
        { key: 'topics', label: 'Трэнд сэдвүүд', counts: serverResponse.summary.topics },
        {
          key: 'coverageEvents',
          label: 'Харьцуулалтын үйл явдал',
          counts: serverResponse.summary.coverageEvents,
        },
        { key: 'blindspots', label: 'Blindspot', counts: serverResponse.summary.blindspots },
        { key: 'digestItems', label: 'Өдрийн тойм', counts: serverResponse.summary.digestItems },
      ]
    : [];

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Intro & Backend Status Header */}
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-[#FFFFFF] flex items-center gap-2">
            <FileJson className="w-5 h-5 text-[#2878FF]" />
            Редакцийн JSON багц импортлох
          </h2>
          <p className="text-xs text-[#A0A0A0] leading-relaxed">
            Бэлтгэсэн <span className="font-mono text-[#FFFFFF]">.json</span> редакцийн багцыг
            сонгож бүтцийг нь урьдчилан шалгасны дараа{' '}
            <span className="font-mono text-[#FFFFFF]">POST /api/admin/import</span> хаяг руу
            аюулгүйгээр оруулна уу.
          </p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 bg-[#0A0A0A] border border-[#242424] rounded-lg text-[11px] font-mono shrink-0 self-start sm:self-auto">
          <Database className="w-3.5 h-3.5 text-[#2878FF]" />
          <span className="text-[#A0A0A0]">Хадгалалт:</span>
          <span className="text-[#FFFFFF]">
            {adminSystemStatus?.storageMode ?? 'server'}
          </span>
        </div>
      </div>

      {/* Step 1: File Picker / Dropzone */}
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#A0A0A0]">
            1. JSON файл сонгох
          </div>
          {parsedState && (
            <button
              type="button"
              disabled={submitting}
              onClick={resetSelection}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs bg-[#0A0A0A] border border-[#242424] hover:border-[#A0A0A0] text-[#A0A0A0] hover:text-[#FFFFFF] rounded-lg transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Өөр файл сонгох
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileInputChange}
          disabled={submitting || readingFile}
          className="hidden"
          aria-label="JSON файл сонгох"
        />

        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (!submitting && !readingFile) setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-xl p-6 sm:p-8 text-center transition-colors ${
            isDragging
              ? 'border-[#2878FF] bg-[#2878FF]/10'
              : 'border-[#242424] bg-[#0A0A0A] hover:border-[#3A3A3A]'
          }`}
        >
          <div className="mx-auto w-11 h-11 rounded-full bg-[#161616] border border-[#242424] flex items-center justify-center mb-3">
            {readingFile ? (
              <Loader2 className="w-5 h-5 text-[#2878FF] animate-spin" />
            ) : (
              <Upload className="w-5 h-5 text-[#2878FF]" />
            )}
          </div>
          <p className="text-sm font-semibold text-[#FFFFFF]">
            {parsedState
              ? parsedState.fileName
              : 'Компьютероос .json файл сонгох эсвэл энд чирж тавина уу'}
          </p>
          <p className="text-xs text-[#707070] mt-1">
            Зөвхөн JSON багц (дээд хэмжээ 5 MB). Файл сонгоход автоматаар сервер рүү илгээгдэхгүй.
          </p>
          <div className="mt-4">
            <button
              type="button"
              disabled={submitting || readingFile}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg transition-colors"
            >
              <FileUp className="w-4 h-4" />
              {parsedState ? 'Файл солих' : 'JSON файл сонгох'}
            </button>
          </div>
        </div>

        {parsedState && (
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3 bg-[#0A0A0A] border border-[#242424] rounded-lg text-xs text-[#A0A0A0]">
            <div>
              Файл: <span className="font-mono text-[#FFFFFF]">{parsedState.fileName}</span>
            </div>
            <div>
              Хэмжээ:{' '}
              <span className="font-mono text-[#FFFFFF]">{formatBytes(parsedState.fileSize)}</span>
            </div>
            {parsedState.fingerprint && (
              <div className="truncate max-w-xs">
                SHA-256:{' '}
                <span className="font-mono text-[#FFFFFF]">
                  {parsedState.fingerprint.slice(0, 16)}…
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Parse / Client Validation Errors */}
      {parsedState && (parsedState.parseError || parsedState.validationErrors.length > 0) && (
        <div className="bg-[#111111] border border-[#EF4444]/60 rounded-xl p-5 sm:p-6 space-y-3">
          <div className="flex items-start gap-2.5 text-[#EF4444]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold">
                Баталгаажуулалтын алдаа илэрлээ — Импорт хийх боломжгүй
              </h3>
              <p className="text-xs text-[#A0A0A0] mt-0.5">
                Доорх бүтцийн алдааг зассаны дараа файлаа дахин сонгоно уу.
              </p>
            </div>
          </div>

          {parsedState.parseError && (
            <div className="px-3.5 py-2.5 bg-[#0A0A0A] border border-[#EF4444]/40 rounded-lg text-xs font-mono text-[#EF4444]">
              {parsedState.parseError}
            </div>
          )}

          {parsedState.validationErrors.length > 0 && (
            <ul className="space-y-1.5 max-h-60 overflow-y-auto bg-[#0A0A0A] border border-[#242424] rounded-lg p-3.5 text-xs font-mono text-[#EF4444]">
              {parsedState.validationErrors.map((err, i) => (
                <li key={i}>
                  {i + 1}. {err}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Step 2: Preview & Duplicate Check */}
      {isValidBundle && parsedState?.validatedBundle && (
        <div className="space-y-6">
          <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#242424] pb-4">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#A0A0A0]">
                  2. Урьдчилсан шалгалт ба Агуулгын тойм
                </div>
                <h3 className="text-sm font-bold text-[#FFFFFF] mt-1 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2878FF]" />
                  Бүх бүтэц болон харилцан холбоосууд хүчинтэй байна
                </h3>
              </div>

              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#2878FF] px-2.5 py-1 bg-[#161616] border border-[#2878FF]/40 rounded self-start sm:self-auto">
                VALIDATED BUNDLE
              </span>
            </div>

            {/* 6 Entity Count Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { label: 'Нийтлэл', count: parsedState.validatedBundle.articles.length },
                { label: 'Эх сурвалж', count: parsedState.validatedBundle.sources.length },
                { label: 'Трэнд сэдэв', count: parsedState.validatedBundle.topics.length },
                {
                  label: 'Харьцуулалт',
                  count: parsedState.validatedBundle.coverageEvents.length,
                },
                { label: 'Blindspot', count: parsedState.validatedBundle.blindspots.length },
                { label: 'Өдрийн тойм', count: parsedState.validatedBundle.digestItems.length },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="bg-[#0A0A0A] border border-[#242424] rounded-lg p-3.5 space-y-1"
                >
                  <div className="text-[11px] text-[#A0A0A0]">{stat.label}</div>
                  <div className="text-xl font-mono font-bold text-[#FFFFFF] tabular-nums">
                    {formatNumber(stat.count)}
                  </div>
                </div>
              ))}
            </div>

            {/* Category Breakdown */}
            {categoryBreakdown.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#A0A0A0] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#2878FF]" />
                  Ангиллаар ангилсан нийтлэлийн тоо
                </div>
                <div className="flex flex-wrap gap-2">
                  {categoryBreakdown.map((cat) => (
                    <span
                      key={cat.slug}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#0A0A0A] border border-[#242424] rounded-md text-xs text-[#FFFFFF]"
                    >
                      <span className="text-[#A0A0A0]">{cat.label}:</span>
                      <span className="font-mono font-semibold text-[#2878FF]">{cat.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Sample Article Titles Preview */}
            {parsedState.validatedBundle.articles.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#A0A0A0]">
                  Багц дахь нийтлэлүүдийн жагсаалт (эхний 8)
                </div>
                <div className="bg-[#0A0A0A] border border-[#242424] rounded-lg divide-y divide-[#242424] max-h-56 overflow-y-auto">
                  {parsedState.validatedBundle.articles.slice(0, 8).map((art) => (
                    <div
                      key={art.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-medium text-[#FFFFFF] truncate">{art.title}</div>
                        <div className="text-[11px] text-[#707070] font-mono">
                          {art.id} · {art.sourceName}
                        </div>
                      </div>
                      <span className="text-[11px] text-[#A0A0A0] shrink-0">
                        {getCategoryLabel(art.category)}
                      </span>
                    </div>
                  ))}
                  {parsedState.validatedBundle.articles.length > 8 && (
                    <div className="px-3.5 py-2 text-[11px] text-[#707070] text-center">
                      + бусад {parsedState.validatedBundle.articles.length - 8} нийтлэл багтсан
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Duplicate Warning Banner */}
          {duplicateCheck.hasDuplicates && !submittedInView && (
            <div className="bg-[#111111] border border-[#F59E0B]/60 rounded-xl p-5 sm:p-6 space-y-3">
              <div className="flex items-start gap-2.5 text-[#F59E0B]">
                <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="text-sm font-bold">
                    Анхааруулга: Давхардсан буюу өмнө нь импортолсон өгөгдөл илэрлээ
                  </h3>
                  <p className="text-xs text-[#A0A0A0] leading-relaxed">
                    Серверийн импорт нь ижил ID-тай бичлэгүүдийг шинэчилдэг (upsert) тул санамсаргүй
                    давхар импорт хийхээс сэргийлж дараах давхардлыг шалгана уу:
                  </p>
                </div>
              </div>

              <ul className="text-xs text-[#FFFFFF]/90 space-y-1 bg-[#0A0A0A] border border-[#242424] rounded-lg p-3.5">
                {duplicateCheck.priorHistory && (
                  <li className="text-[#F59E0B]">
                    • Яг энэ файл ({duplicateCheck.priorHistory.fileName}) өмнө нь{' '}
                    <span className="font-mono">
                      {formatDateMn(duplicateCheck.priorHistory.importedAt)}
                    </span>{' '}
                    цагт импортлогдсон байна.
                  </li>
                )}
                {duplicateCheck.existingCounts.articles > 0 && (
                  <li>
                    • Нийтлэл:{' '}
                    <span className="font-mono text-[#F59E0B]">
                      {duplicateCheck.existingCounts.articles}
                    </span>{' '}
                    ширхэг ижил ID өгөгдлийн санд аль хэдийн байна.
                  </li>
                )}
                {duplicateCheck.existingCounts.sources > 0 && (
                  <li>
                    • Эх сурвалж:{' '}
                    <span className="font-mono text-[#F59E0B]">
                      {duplicateCheck.existingCounts.sources}
                    </span>{' '}
                    ширхэг ижил ID өгөгдлийн санд аль хэдийн байна.
                  </li>
                )}
                {duplicateCheck.existingCounts.topics > 0 && (
                  <li>
                    • Сэдэв:{' '}
                    <span className="font-mono text-[#F59E0B]">
                      {duplicateCheck.existingCounts.topics}
                    </span>{' '}
                    ширхэг ижил slug өгөгдлийн санд аль хэдийн байна.
                  </li>
                )}
                {duplicateCheck.existingCounts.coverageEvents > 0 && (
                  <li>
                    • Харьцуулалтын үйл явдал:{' '}
                    <span className="font-mono text-[#F59E0B]">
                      {duplicateCheck.existingCounts.coverageEvents}
                    </span>{' '}
                    ширхэг ижил ID өгөгдлийн санд аль хэдийн байна.
                  </li>
                )}
                {duplicateCheck.existingCounts.blindspots > 0 && (
                  <li>
                    • Blindspot:{' '}
                    <span className="font-mono text-[#F59E0B]">
                      {duplicateCheck.existingCounts.blindspots}
                    </span>{' '}
                    ширхэг ижил ID өгөгдлийн санд аль хэдийн байна.
                  </li>
                )}
                {duplicateCheck.existingCounts.digestItems > 0 && (
                  <li>
                    • Өдрийн тойм:{' '}
                    <span className="font-mono text-[#F59E0B]">
                      {duplicateCheck.existingCounts.digestItems}
                    </span>{' '}
                    ширхэг ижил ID өгөгдлийн санд аль хэдийн байна.
                  </li>
                )}
              </ul>

              <label className="flex items-start gap-2.5 text-xs text-[#FFFFFF] cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={duplicateAcknowledged}
                  onChange={(e) => {
                    setDuplicateAcknowledged(e.target.checked);
                    if (!e.target.checked) setConfirmStepOpen(false);
                  }}
                  className="mt-0.5 rounded border-[#242424] bg-[#0A0A0A] text-[#2878FF]"
                />
                <span>
                  Одоо байгаа ижил ID-тай бичлэгүүдийг энэ багцаар шинэчилж дахин импортлохыг
                  зөвшөөрч байна.
                </span>
              </label>
            </div>
          )}

          {/* Step 3: Explicit Two-Step Confirmation & Submission */}
          <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#A0A0A0]">
              3. Баталгаажуулалт ба Сервер рүү илгээх
            </div>

            {submittedInView ? (
              <div className="flex items-center justify-between gap-4 px-4 py-3 bg-[#0A0A0A] border border-[#2878FF]/40 rounded-lg text-xs text-[#A0A0A0]">
                <span>
                  Энэ файл амжилттай импортлогдсон тул давхар илгээхээс сэргийлж товчийг түгжлээ.
                </span>
                <button
                  type="button"
                  onClick={resetSelection}
                  className="px-3 py-1.5 bg-[#161616] hover:bg-[#242424] text-[#FFFFFF] rounded-md whitespace-nowrap"
                >
                  Шинэ файл оруулах
                </button>
              </div>
            ) : confirmStepOpen ? (
              <div className="bg-[#0A0A0A] border border-[#2878FF]/60 rounded-xl p-4 sm:p-5 space-y-4">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-[#2878FF] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      Импортыг эцэслэн баталгаажуулах уу?
                    </div>
                    <p className="text-xs text-[#A0A0A0] leading-relaxed">
                      <span className="font-mono text-[#FFFFFF]">{parsedState.fileName}</span>{' '}
                      файлын {formatNumber(parsedState.validatedBundle.articles.length)} нийтлэл,{' '}
                      {formatNumber(parsedState.validatedBundle.sources.length)} эх сурвалж,{' '}
                      {formatNumber(parsedState.validatedBundle.topics.length)} сэдэв,{' '}
                      {formatNumber(parsedState.validatedBundle.coverageEvents.length)}{' '}
                      харьцуулалт, {formatNumber(parsedState.validatedBundle.blindspots.length)}{' '}
                      Blindspot, {formatNumber(parsedState.validatedBundle.digestItems.length)}{' '}
                      тоймыг нэг гүйлгээгээр (atomic) өгөгдлийн санд бичнэ.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setConfirmStepOpen(false)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs bg-[#111111] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] rounded-lg disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                    Цуцлах
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleConfirmImport()}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg transition-colors"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Сервер рүү илгээж байна...
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        Тийм, импортыг баталгаажуулж илгээх
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#A0A0A0]">
                  Шалгагдсан өгөгдлийг оруулахын тулд баталгаажуулах алхмыг нээнэ үү.
                </p>
                <button
                  type="button"
                  disabled={!canOpenConfirmation}
                  onClick={() => setConfirmStepOpen(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap"
                >
                  <FileUp className="w-4 h-4" />
                  Импортлох баталгаажуулалт
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Server Response Summary / Errors */}
      {serverResponse && (
        <div
          className={`bg-[#111111] border rounded-xl p-5 sm:p-6 space-y-4 ${
            serverResponse.ok ? 'border-[#2878FF]/60' : 'border-[#EF4444]/60'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2.5">
              {serverResponse.ok ? (
                <CheckCircle2 className="w-5 h-5 text-[#2878FF] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-5 h-5 text-[#EF4444] shrink-0 mt-0.5" />
              )}
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF]">
                  {serverResponse.ok
                    ? 'Серверийн импорт амжилттай дууслаа'
                    : 'Сервер импортоос татгалзлаа'}
                </h3>
                <p className="text-xs text-[#A0A0A0] mt-0.5">
                  {serverResponse.ok
                    ? `Хадгалалтын горим: ${serverResponse.storageMode ?? 'server'}`
                    : serverResponse.error}
                </p>
              </div>
            </div>
            <span
              className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                serverResponse.ok
                  ? 'bg-[#2878FF]/15 text-[#2878FF]'
                  : 'bg-[#EF4444]/15 text-[#EF4444]'
              }`}
            >
              {serverResponse.ok ? 'HTTP 200 OK' : 'FAILED'}
            </span>
          </div>

          {serverResponse.details && serverResponse.details.length > 0 && (
            <ul className="space-y-1 bg-[#0A0A0A] border border-[#EF4444]/40 rounded-lg p-3.5 text-xs font-mono text-[#EF4444]">
              {serverResponse.details.map((d, idx) => (
                <li key={idx}>• {d}</li>
              ))}
            </ul>
          )}

          {serverResponse.ok && summaryRows.length > 0 && (
            <div className="overflow-x-auto bg-[#0A0A0A] border border-[#242424] rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#242424] text-[#A0A0A0]">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Төрөл</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Шинээр үүссэн</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Шинэчлэгдсэн</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Алгассан</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242424] font-mono tabular-nums">
                  {summaryRows.map((row) => (
                    <tr key={row.key}>
                      <td className="py-2.5 px-4 font-sans text-[#FFFFFF]">{row.label}</td>
                      <td className="py-2.5 px-4 text-right text-[#2878FF] font-semibold">
                        {formatNumber(row.counts.created)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#FFFFFF]">
                        {formatNumber(row.counts.updated)}
                      </td>
                      <td className="py-2.5 px-4 text-right text-[#A0A0A0]">
                        {formatNumber(row.counts.skipped)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
