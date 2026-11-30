import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Clock, Search, TrendingUp, X } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { ArticleCard } from '../components/news/ArticleCard';
import { CategorySlug } from '../types';
import { CATEGORIES } from '../utils/format';

const TRENDING_TERMS = [
  'Эдийн засаг',
  'УИХ',
  'Хиймэл оюун',
  'Төмөр зам',
  'Улаанбаатар',
  'Эрчим хүч',
];

export const SearchPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    publishedArticles,
    activeSources,
    topics,
    recentSearches,
    addRecentSearch,
    clearRecentSearches,
  } = useNewsStore();

  const initialQ = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQ);
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategorySlug>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | '24h' | '7d'>('all');

  useEffect(() => {
    setQuery(searchParams.get('q') ?? '');
  }, [searchParams]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (clean) {
      addRecentSearch(clean);
      setSearchParams({ q: clean });
    } else {
      setSearchParams({});
    }
  };

  const applyQuickTerm = (term: string) => {
    setQuery(term);
    addRecentSearch(term);
    setSearchParams({ q: term });
  };

  const normalized = query.trim().toLowerCase();

  const results = useMemo(() => {
    const refNow = Date.now();

    return publishedArticles.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (sourceFilter !== 'all' && a.sourceId !== sourceFilter) return false;

      if (dateFilter !== 'all') {
        const diffHours = (refNow - new Date(a.publishedAt).getTime()) / 3600000;
        if (dateFilter === '24h' && diffHours > 24) return false;
        if (dateFilter === '7d' && diffHours > 168) return false;
      }

      if (!normalized) return true;

      return (
        a.title.toLowerCase().includes(normalized) ||
        a.subtitle.toLowerCase().includes(normalized) ||
        a.summary.toLowerCase().includes(normalized) ||
        a.author.toLowerCase().includes(normalized) ||
        a.sourceName.toLowerCase().includes(normalized) ||
        a.tags.some((t) => t.toLowerCase().includes(normalized))
      );
    });
  }, [publishedArticles, categoryFilter, sourceFilter, dateFilter, normalized]);

  const matchedTopics = useMemo(() => {
    if (!normalized) return [];
    return topics.filter((t) => t.title.toLowerCase().includes(normalized));
  }, [normalized, topics]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
      <div className="border-b border-[#242424] pb-6 space-y-4">
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
          МЭДЭЭ ХАЙХ
        </h1>

        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#2878FF] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Гарчиг, түлхүүр үг, сэдэв, эх сурвалж, зохиогчоор хайх..."
              className="w-full pl-11 pr-10 py-3 text-sm bg-[#111111] border border-[#242424] focus:border-[#2878FF] rounded-xl text-[#FFFFFF] placeholder-[#707070] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setSearchParams({});
                }}
                aria-label="Цэвэрлэх"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#707070] hover:text-[#FFFFFF]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            type="submit"
            className="px-6 py-3 text-xs sm:text-sm font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-xl transition-colors whitespace-nowrap"
          >
            Хайх
          </button>
        </form>

        {/* Recent & Trending Suggestions */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
          {recentSearches.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[#707070] inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" /> Сүүлд:
              </span>
              {recentSearches.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => applyQuickTerm(term)}
                  className="text-[#A0A0A0] hover:text-[#FFFFFF] underline-offset-4 hover:underline"
                >
                  {term}
                </button>
              ))}
              <button
                type="button"
                onClick={clearRecentSearches}
                className="text-[#707070] hover:text-[#EF4444]"
              >
                (арилгах)
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#707070] inline-flex items-center gap-1">
              <TrendingUp className="w-3.5 h-3.5 text-[#2878FF]" /> Эрэлттэй:
            </span>
            {TRENDING_TERMS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => applyQuickTerm(term)}
                className="px-2.5 py-1 bg-[#111111] border border-[#242424] hover:border-[#2878FF] rounded-md text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#111111] border border-[#242424] rounded-xl p-4">
        <div>
          <label htmlFor="filter-cat" className="block text-[11px] text-[#707070] mb-1">
            Ангилал
          </label>
          <select
            id="filter-cat"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CategorySlug)}
            className="w-full px-3 py-2 text-xs bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none focus:border-[#2878FF]"
          >
            <option value="all">Бүх ангилал</option>
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-src" className="block text-[11px] text-[#707070] mb-1">
            Эх сурвалж
          </label>
          <select
            id="filter-src"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none focus:border-[#2878FF]"
          >
            <option value="all">Бүх эх сурвалж</option>
            {activeSources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-date" className="block text-[11px] text-[#707070] mb-1">
            Хугацаа
          </label>
          <select
            id="filter-date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as 'all' | '24h' | '7d')}
            className="w-full px-3 py-2 text-xs bg-[#0A0A0A] border border-[#242424] rounded-lg text-[#FFFFFF] focus:outline-none focus:border-[#2878FF]"
          >
            <option value="all">Бүх хугацаа</option>
            <option value="24h">Сүүлийн 24 цаг</option>
            <option value="7d">Сүүлийн 7 хоног</option>
          </select>
        </div>
      </div>

      {/* Matched Topics */}
      {matchedTopics.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold text-[#A0A0A0]">Тохирох сэдвүүд</h2>
          <div className="flex flex-wrap gap-2">
            {matchedTopics.map((t) => (
              <Link
                key={t.slug}
                to={`/topics/${t.slug}`}
                className="px-3.5 py-2 rounded-lg bg-[#161616]/60 border border-[#2878FF]/40 text-xs font-semibold text-[#FFFFFF] hover:border-[#2878FF]"
              >
                {t.title} · {t.articleCount} нийтлэл
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      <div className="space-y-4">
        <div className="text-xs text-[#A0A0A0] tabular-nums">
          Нийт <strong className="text-[#FFFFFF]">{results.length}</strong> илэрц олдлоо
        </div>

        {results.length === 0 ? (
          <div className="py-16 text-center bg-[#111111] border border-[#242424] rounded-xl space-y-2">
            <p className="text-sm text-[#A0A0A0]">Таны хайлтад тохирох нийтлэл олдсонгүй.</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategoryFilter('all');
                setSourceFilter('all');
                setDateFilter('all');
                setSearchParams({});
              }}
              className="text-xs text-[#2878FF] hover:underline"
            >
              Шүүлтүүрүүдийг цэвэрлэх
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {results.map((art) => (
              <ArticleCard key={art.id} article={art} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
