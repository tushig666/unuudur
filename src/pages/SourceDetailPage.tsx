import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Info, ShieldCheck } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { ArticleCard } from '../components/news/ArticleCard';
import { getCategoryLabel, getLeanDisplay } from '../utils/format';

export const SourceDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { sources, publishedArticles } = useNewsStore();

  const source = sources.find((s) => s.id === id);

  const sourceArticles = useMemo(() => {
    if (!source) return [];
    return publishedArticles.filter(
      (a) =>
        a.sourceId === source.id ||
        a.relatedSources.some((rel) => rel.sourceId === source.id)
    );
  }, [source, publishedArticles]);

  if (!source) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#FFFFFF]">Эх сурвалж олдсонгүй</h1>
        <Link
          to="/sources"
          className="inline-flex items-center gap-2 text-xs text-[#2878FF] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Эх сурвалжууд руу буцах
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-10">
      <div className="flex items-center gap-2 text-xs text-[#A0A0A0]">
        <Link to="/sources" className="hover:text-[#FFFFFF]">
          Эх сурвалжууд
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#FFFFFF]">{source.name}</span>
      </div>

      {/* Header Profile */}
      <div className="bg-[#111111] border border-[#242424] rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-[#161616] border border-[#242424] flex items-center justify-center font-mono text-lg font-bold text-[#FFFFFF] shrink-0">
              {source.shortCode}
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#FFFFFF] tracking-tight">
                {source.name}
              </h1>
              <div className="text-xs sm:text-sm text-[#A0A0A0] mt-0.5">
                {source.countryDetail} · Үүсгэн байгуулагдсан: {source.foundedYear}
              </div>
            </div>
          </div>

          <p className="text-sm sm:text-base text-[#A0A0A0] leading-relaxed">
            {source.description}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-[#0A0A0A] border border-[#242424] rounded-xl p-4 space-y-1">
              <div className="text-xs text-[#707070]">Өмчлөлийн мэдээлэл (Жишээ)</div>
              <div className="text-sm font-medium text-[#FFFFFF]">{source.ownershipDemo}</div>
            </div>
            <div className="bg-[#0A0A0A] border border-[#242424] rounded-xl p-4 space-y-1">
              <div className="text-xs text-[#707070]">Редакцийн хандлага (Жишээ)</div>
              <div className="text-sm font-medium text-[#4690FF]">{getLeanDisplay(source.lean)}</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-[#A0A0A0]">
            <span>
              Гол сэдэв: {source.categories.map((c) => getCategoryLabel(c)).join(' · ')}
            </span>
            <a
              href={source.website}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[#2878FF] hover:text-[#4690FF] font-semibold"
            >
              Албан ёсны сайт <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>

        {/* Factuality Demo Score Panel */}
        <div className="lg:col-span-4 bg-[#0A0A0A] border border-[#242424] rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#A0A0A0] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2878FF]" />
              Баримтын оноо (ЖИШЭЭ)
            </span>
            <span className="text-[11px] font-mono text-[#707070]">DEMO</span>
          </div>

          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-4xl font-mono font-extrabold text-[#FFFFFF]">
              {source.factualityDemoScore}
            </span>
            <span className="text-lg font-mono text-[#707070]">/ 100</span>
          </div>

          <div className="h-2 bg-[#161616] rounded-full overflow-hidden">
            <div
              style={{ width: `${source.factualityDemoScore}%` }}
              className="h-full bg-[#2878FF]"
            />
          </div>

          <p className="text-xs text-[#A0A0A0] leading-relaxed">{source.methodologyNote}</p>

          <div className="pt-3 border-t border-[#242424] flex items-start gap-2 text-[11px] text-[#707070]">
            <Info className="w-3.5 h-3.5 text-[#2878FF] shrink-0 mt-0.5" />
            <span>
              Бодит платформд үнэлгээг анхдагч эх сурвалжийн ишлэл, залруулгын бодлого, редакци ба сурталчилгааны зааглалтаар олон шинжээч хөндлөнгөөс дүгнэнэ.
            </span>
          </div>
        </div>
      </div>

      {/* Recent Coverage */}
      <section className="space-y-6">
        <div className="border-b border-[#242424] pb-3.5">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#FFFFFF]">
            ХОЛБООТОЙ СҮҮЛИЙН МЭДЭЭЛЭЛ ({sourceArticles.length})
          </h2>
        </div>

        {sourceArticles.length === 0 ? (
          <div className="py-12 text-center bg-[#111111] border border-[#242424] rounded-xl text-sm text-[#A0A0A0]">
            Энэ эх сурвалжтай шууд холбоотой нийтлэл одоогоор бүртгэгдээгүй байна.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {sourceArticles.map((art) => (
              <ArticleCard key={art.id} article={art} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
