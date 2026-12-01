import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Database,
  EyeOff,
  RotateCcw,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import {
  CATEGORIES,
  formatNumber,
  formatRelativeTimeMn,
  getCategoryLabel,
  getDisplayedViews,
} from '../utils/format';

export const AdminCategories: React.FC = () => {
  const { adminArticles } = useNewsStore();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {CATEGORIES.map((cat) => {
        const catArts = adminArticles.filter((a) => a.category === cat.slug);
        const realViews = catArts.reduce((s, a) => s + a.views, 0);
        const dispViews = catArts.reduce((s, a) => s + getDisplayedViews(a), 0);

        return (
          <div
            key={cat.slug}
            className="bg-[#111111] border border-[#242424] rounded-xl p-5 space-y-2"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#FFFFFF]">{cat.label}</h3>
              <span className="text-xs font-mono text-[#2878FF] tabular-nums">
                {catArts.length} нийтлэл
              </span>
            </div>
            <p className="text-xs text-[#A0A0A0] leading-relaxed">{cat.description}</p>
            <div className="pt-2 border-t border-[#242424] flex items-center justify-between text-[11px] font-mono text-[#707070] tabular-nums">
              <span>Бодит үзэлт: {formatNumber(realViews)}</span>
              <span className="text-[#A0A0A0]">Харагдах: {formatNumber(dispViews)}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const AdminComments: React.FC = () => {
  const { adminComments, adminArticles, moderateComment, deleteComment } = useNewsStore();
  const [filter, setFilter] = useState<'all' | 'approved' | 'hidden'>('all');

  const filtered = adminComments.filter((c) => (filter === 'all' ? true : c.status === filter));

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        {(
          [
            { key: 'all', label: 'Бүгд' },
            { key: 'approved', label: 'Зөвшөөрсөн' },
            { key: 'hidden', label: 'Нуусан' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              filter === tab.key
                ? 'bg-[#2878FF] border-[#2878FF] text-white'
                : 'bg-[#111111] border-[#242424] text-[#A0A0A0]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-[#111111] border border-[#242424] rounded-xl divide-y divide-[#242424]">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#A0A0A0]">Сэтгэгдэл алга.</div>
        ) : (
          filtered.map((cmt) => {
            const art = adminArticles.find((a) => a.id === cmt.articleId);
            return (
              <div
                key={cmt.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-[#FFFFFF]">{cmt.authorName}</span>
                    <span aria-hidden="true" className="text-[#707070]">·</span>
                    <span className="text-[#A0A0A0] tabular-nums">
                      {formatRelativeTimeMn(cmt.createdAt)}
                    </span>
                    <span aria-hidden="true" className="text-[#707070]">·</span>
                    <span
                      className={
                        cmt.status === 'approved' ? 'text-[#2878FF]' : 'text-[#EF4444]'
                      }
                    >
                      {cmt.status === 'approved' ? 'Идэвхтэй' : 'Нуугдсан'}
                    </span>
                  </div>
                  <p className="text-sm text-[#FFFFFF]/90">{cmt.content}</p>
                  <div className="text-[11px] text-[#707070] truncate">
                    Нийтлэл: {art?.title ?? cmt.articleId}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {cmt.status === 'hidden' ? (
                    <button
                      type="button"
                      onClick={() => void moderateComment(cmt.id, 'approved')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-[#0A0A0A] border border-[#242424] hover:border-[#2878FF] text-[#FFFFFF] rounded-md"
                    >
                      <Check className="w-3.5 h-3.5 text-[#2878FF]" />
                      Зөвшөөрөх
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void moderateComment(cmt.id, 'hidden')}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-[#0A0A0A] border border-[#242424] hover:border-[#A0A0A0] text-[#A0A0A0] hover:text-[#FFFFFF] rounded-md"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      Нуух
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteComment(cmt.id)}
                    className="p-1.5 rounded-md bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#EF4444]"
                    aria-label="Устгах"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export const AdminBreaking: React.FC = () => {
  const { adminArticles, siteSettings, toggleArticleBreaking, updateSiteSettings } =
    useNewsStore();

  return (
    <div className="space-y-5">
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="text-sm font-bold text-[#FFFFFF]">
            Шуурхай мэдээний гүйлгэх мөр (Ticker)
          </h3>
          <p className="text-xs text-[#A0A0A0] mt-0.5">
            Нүүр хуудас болон бүх нийтийн хуудасны дээд хэсэгт LIVE шуурхай мэдээ харуулах эсэх
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            void updateSiteSettings({ breakingTickerEnabled: !siteSettings.breakingTickerEnabled })
          }
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            siteSettings.breakingTickerEnabled
              ? 'bg-[#EF4444] text-white'
              : 'bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0]'
          }`}
        >
          {siteSettings.breakingTickerEnabled ? 'Идэвхтэй байна' : 'Идэвхгүй байна'}
        </button>
      </div>

      <div className="bg-[#111111] border border-[#242424] rounded-xl divide-y divide-[#242424]">
        {adminArticles.slice(0, 14).map((art) => (
          <div key={art.id} className="p-4 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs text-[#A0A0A0]">
                {getCategoryLabel(art.category)} · {art.sourceName}
              </div>
              <div className="text-sm font-semibold text-[#FFFFFF] truncate">{art.title}</div>
            </div>
            <button
              type="button"
              onClick={() => void toggleArticleBreaking(art.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                art.isBreaking
                  ? 'bg-[#EF4444]/15 border-[#EF4444] text-[#EF4444]'
                  : 'bg-[#0A0A0A] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
              }`}
            >
              {art.isBreaking ? 'ШУУРХАЙ (LIVE)' : 'Шуурхай болгох'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminSettings: React.FC = () => {
  const {
    siteSettings,
    updateSiteSettings,
    resetDemoDatabase,
    adminSystemStatus,
    adminAuthStatus,
  } = useNewsStore();
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-5">
        <h3 className="text-base font-bold text-[#FFFFFF]">Платформын тохиргоо</h3>

        <div className="flex items-center justify-between gap-4 py-2 border-b border-[#242424]">
          <div>
            <div className="text-sm font-medium text-[#FFFFFF]">
              Бүртгэлгүй нэргүй сэтгэгдэл зөвшөөрөх
            </div>
            <div className="text-xs text-[#A0A0A0]">
              Уншигчид нэвтрэхгүйгээр сэтгэгдэл бичих боломжийг нээнэ
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              void updateSiteSettings({
                allowAnonymousComments: !siteSettings.allowAnonymousComments,
              })
            }
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg ${
              siteSettings.allowAnonymousComments
                ? 'bg-[#2878FF] text-white'
                : 'bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0]'
            }`}
          >
            {siteSettings.allowAnonymousComments ? 'Нээлттэй' : 'Хаалттай'}
          </button>
        </div>

        <div className="pt-2 space-y-3">
          <div className="text-sm font-medium text-[#FFFFFF]">Анхны агуулгыг сэргээх</div>
          <p className="text-xs text-[#A0A0A0]">
            Нийтлэл, эх сурвалж, сэтгэгдэл зэрэг жишээ өгөгдлийг анхны төлөвт буцаана (Админ нэвтрэх нууц үг хэвээр хадгалагдана).
          </p>
          {confirmReset ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmReset(false);
                  void resetDemoDatabase();
                }}
                className="px-4 py-2 text-xs font-semibold bg-[#EF4444] text-white rounded-lg"
              >
                Тийм, сэргээх
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-4 py-2 text-xs bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] rounded-lg"
              >
                Цуцлах
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#161616] hover:bg-[#242424] border border-[#242424] text-[#FFFFFF] rounded-lg transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-[#2878FF]" />
              Анхны жишээ өгөгдөл сэргээх
            </button>
          )}
        </div>
      </div>

      {/* Backend & Supabase Integration Checklist */}
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#2878FF]" />
            <h3 className="text-base font-bold text-[#FFFFFF]">
              Өгөгдлийн сан ба Supabase холболтын төлөв
            </h3>
          </div>
          {adminSystemStatus?.supabaseConfigured ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#2878FF] px-2.5 py-1 bg-[#161616] rounded">
              <CheckCircle2 className="w-3.5 h-3.5" /> SUPABASE POSTGRESQL ACTIVE
            </span>
          ) : adminSystemStatus?.storageMode === 'unconfigured-production' ? (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#EF4444] px-2.5 py-1 bg-[#0A0A0A] border border-[#EF4444]/40 rounded">
              <AlertCircle className="w-3.5 h-3.5 text-[#EF4444]" /> SUPABASE NOT CONFIGURED
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[#A0A0A0] px-2.5 py-1 bg-[#0A0A0A] border border-[#242424] rounded">
              <AlertCircle className="w-3.5 h-3.5 text-[#2878FF]" /> DEV LOCAL JSON STORE
            </span>
          )}
        </div>

        <div className="text-xs text-[#A0A0A0] space-y-1.5 leading-relaxed">
          <p>
            Одоогийн идэвхтэй хадгалалт:{' '}
            <span className="text-[#FFFFFF] font-mono">
              {adminSystemStatus?.storageMode ?? 'local-json'}
            </span>{' '}
            ({adminSystemStatus?.databaseFile ?? 'data/unuudur-db.json'}) · Админ баталгаажуулалт:{' '}
            <span className="text-[#FFFFFF] font-mono">
              {adminAuthStatus?.authSource === 'env' ? 'ADMIN_PASSWORD env' : 'scrypt DB hash'}
            </span>
            .
          </p>
          {!adminSystemStatus?.supabaseConfigured && (
            <p>
              Supabase PostgreSQL холболт тохируулагдаагүй байна. Production (Vercel) орчинд ажиллуулахын тулд доорх алхмуудыг гүйцэтгэнэ үү:
            </p>
          )}
        </div>

        <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#A0A0A0] bg-[#0A0A0A] border border-[#242424] rounded-lg p-4">
          <li>
            Supabase төслийн SQL Editor дээр{' '}
            <span className="font-mono text-[#FFFFFF]">
              supabase/migrations/001_production_schema.sql
            </span>{' '}
            (эсвэл <span className="font-mono text-[#FFFFFF]">supabase/schema.sql</span>) файлыг ажиллуулж бүх хүснэгт, индекс, RPC ба RLS бодлогуудыг үүсгэх.
          </li>
          <li>
            Серверийн орчны хувьсагчид <span className="font-mono text-[#FFFFFF]">SUPABASE_URL</span>,{' '}
            <span className="font-mono text-[#FFFFFF]">SUPABASE_SERVICE_ROLE_KEY</span>,{' '}
            <span className="font-mono text-[#FFFFFF]">SUPABASE_STORAGE_BUCKET</span> утгуудыг тохируулах (зөвхөн сервер талд хадгална).
          </li>
          <li>
            Админ нэвтрэлтийн <span className="font-mono text-[#FFFFFF]">ADMIN_EMAIL</span>,{' '}
            <span className="font-mono text-[#FFFFFF]">ADMIN_PASSWORD</span>,{' '}
            <span className="font-mono text-[#FFFFFF]">SESSION_SECRET</span> хувьсагчдыг тохируулж баталгаажуулах.
          </li>
        </ol>
      </div>
    </div>
  );
};
