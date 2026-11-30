import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Info, Search } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { CategorySlug } from '../types';
import { CATEGORIES, getCategoryLabel, getLeanDisplay } from '../utils/format';

export const SourcesPage: React.FC = () => {
  const { activeSources } = useNewsStore();
  const [query, setQuery] = useState('');
  const [countryFilter, setCountryFilter] = useState<'all' | 'Монгол' | 'Олон улс'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategorySlug>('all');
  const [sortBy, setSortBy] = useState<'score' | 'alpha'>('score');

  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = activeSources.filter((src) => {
      if (countryFilter !== 'all' && src.country !== countryFilter) return false;
      if (categoryFilter !== 'all' && !src.categories.includes(categoryFilter)) return false;
      if (q) {
        return (
          src.name.toLowerCase().includes(q) ||
          src.description.toLowerCase().includes(q) ||
          src.countryDetail.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'alpha') {
        return a.name.localeCompare(b.name);
      }
      return b.factualityDemoScore - a.factualityDemoScore;
    });
  }, [activeSources, query, countryFilter, categoryFilter, sortBy]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
      <div className="border-b border-[#242424] pb-6 space-y-3">
        <div className="text-xs font-semibold text-[#2878FF]">
          Мэдээллийн эх сурвалжууд ба найдвартай байдал
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
          ЭХ СУРВАЛЖИЙН НАЙДВАРТАЙ БАЙДАЛ
        </h1>
        <p className="text-sm text-[#A0A0A0] max-w-3xl leading-relaxed">
          Дотоод болон олон улсын хэвлэл мэдээллийн байгууллагуудын лавлах. Доорх бүх оноо болон редакцийн хандлагын ангилал нь зөвхөн прототипийн жишээ үзүүлэлт бөгөөд албан ёсны баталгаажуулсан үнэлгээ биш болохыг анхаарна уу.
        </p>
      </div>

      {/* Disclaimer Banner */}
      <div className="bg-[#161616]/35 border border-[#2878FF]/40 rounded-xl p-4 flex items-start gap-3 text-xs text-[#FFFFFF]/90">
        <Info className="w-4 h-4 text-[#4690FF] shrink-0 mt-0.5" />
        <span>
          <strong>Прототипийн тайлбар:</strong> Энэхүү жагсаалт дахь хэвлэлүүд нь жишээ эх сурвалжууд бөгөөд бодит техникийн интеграци биш юм. Бодит системд эх сурвалжийн үнэлгээг бие даасан баримт шалгалтын зөвлөл, залруулгын түүх ба ил тод өмчлөлийн судалгаагаар тооцно.
        </span>
      </div>

      {/* Filters & Search */}
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative">
            <Search className="w-4 h-4 text-[#707070] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Эх сурвалжийн нэр, улсаар хайх..."
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] placeholder-[#707070] focus:outline-none"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-1 p-1 bg-[#0A0A0A] border border-[#242424] rounded-lg">
            {(['all', 'Монгол', 'Олон улс'] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCountryFilter(c)}
                className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  countryFilter === c
                    ? 'bg-[#161616] text-[#FFFFFF]'
                    : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
                }`}
              >
                {c === 'all' ? 'Бүгд' : c}
              </button>
            ))}
          </div>

          <div className="md:col-span-3 flex items-center gap-1 p-1 bg-[#0A0A0A] border border-[#242424] rounded-lg">
            <button
              type="button"
              onClick={() => setSortBy('score')}
              className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                sortBy === 'score'
                  ? 'bg-[#2878FF] text-white'
                  : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
              }`}
            >
              Жишээ оноо
            </button>
            <button
              type="button"
              onClick={() => setSortBy('alpha')}
              className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                sortBy === 'alpha'
                  ? 'bg-[#2878FF] text-white'
                  : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
              }`}
            >
              Цагаан толгой
            </button>
          </div>
        </div>

        {/* Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              categoryFilter === 'all'
                ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                : 'bg-[#0A0A0A] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            Бүх чиглэл
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setCategoryFilter(cat.slug)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                categoryFilter === cat.slug
                  ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                  : 'bg-[#0A0A0A] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sources Grid */}
      {filteredSources.length === 0 ? (
        <div className="py-16 text-center bg-[#111111] border border-[#242424] rounded-xl">
          <p className="text-sm text-[#A0A0A0]">Хайлтад тохирох эх сурвалж олдсонгүй.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredSources.map((src) => (
            <div
              key={src.id}
              className="bg-[#111111] border border-[#242424] hover:border-[#333333] rounded-xl p-5 flex flex-col justify-between gap-5 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-[#161616] border border-[#242424] flex items-center justify-center font-mono text-xs font-bold text-[#FFFFFF] shrink-0">
                      {src.shortCode}
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/sources/${src.id}`}
                        className="text-base font-bold text-[#FFFFFF] hover:text-[#4690FF] transition-colors truncate block"
                      >
                        {src.name}
                      </Link>
                      <div className="text-xs text-[#A0A0A0] truncate">{src.countryDetail}</div>
                    </div>
                  </div>

                  <div className="text-right shrink-0 tabular-nums">
                    <div className="text-[10px] text-[#707070]">ЖИШЭЭ ОНОО</div>
                    <div className="text-base font-mono font-bold text-[#2878FF]">
                      {src.factualityDemoScore} / 100
                    </div>
                  </div>
                </div>

                <p className="text-xs sm:text-[13px] text-[#A0A0A0] leading-relaxed line-clamp-3">
                  {src.description}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A0A0A0]">
                  <span className="text-[#FFFFFF]">{getLeanDisplay(src.lean)}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{src.articleCount} нийтлэл</span>
                </div>

                <div className="text-[11px] text-[#707070] truncate">
                  {src.categories.map((c) => getCategoryLabel(c)).join(' · ')}
                </div>
              </div>

              <div className="pt-3 border-t border-[#242424] flex items-center justify-between text-xs">
                <Link
                  to={`/sources/${src.id}`}
                  className="font-semibold text-[#2878FF] hover:text-[#4690FF]"
                >
                  Найдвартай байдлын задаргаа
                </Link>
                <a
                  href={src.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#A0A0A0] hover:text-[#FFFFFF]"
                >
                  Вэбсайт <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
