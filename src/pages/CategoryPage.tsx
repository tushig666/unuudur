import React, { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LayoutGrid, List } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { ArticleCard } from '../components/news/ArticleCard';
import { CATEGORIES, getCategoryMeta, getDisplayedViews } from '../utils/format';

export const CategoryPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { publishedArticles, followedCategories, toggleFollowCategory } = useNewsStore();
  const [sortBy, setSortBy] = useState<'newest' | 'popular'>('newest');
  const [viewMode, setViewMode] = useState<'card' | 'compact'>('card');

  const meta = getCategoryMeta(slug ?? 'mongolia');

  const categoryArticles = useMemo(() => {
    const filtered = publishedArticles.filter((a) => a.category === slug);
    return [...filtered].sort((a, b) => {
      if (sortBy === 'popular') return getDisplayedViews(b) - getDisplayedViews(a);
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  }, [publishedArticles, slug, sortBy]);

  if (!meta) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#FFFFFF]">Ангилал олдсонгүй</h1>
        <Link to="/" className="text-sm text-[#2878FF] hover:underline">
          Нүүр хуудас руу буцах
        </Link>
      </div>
    );
  }

  const isFollowed = followedCategories.includes(meta.slug);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
      {/* Category Header */}
      <div className="border-b border-[#242424] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div className="space-y-2 max-w-2xl">
          <div className="text-xs font-semibold text-[#2878FF]">Мэдээний ангилал</div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
            {meta.label}
          </h1>
          <p className="text-sm text-[#A0A0A0] leading-relaxed">{meta.description}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => toggleFollowCategory(meta.slug)}
            className={`px-4 py-2 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
              isFollowed
                ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            {isFollowed ? 'Сонирхолд нэмэгдсэн' : 'Ангилал дагах'}
          </button>

          <div className="flex items-center p-1 bg-[#111111] border border-[#242424] rounded-lg">
            <button
              type="button"
              onClick={() => setSortBy('newest')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                sortBy === 'newest' ? 'bg-[#161616] text-[#FFFFFF]' : 'text-[#A0A0A0]'
              }`}
            >
              Шинээр
            </button>
            <button
              type="button"
              onClick={() => setSortBy('popular')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                sortBy === 'popular' ? 'bg-[#161616] text-[#FFFFFF]' : 'text-[#A0A0A0]'
              }`}
            >
              Их уншсан
            </button>
          </div>

          <div className="flex items-center p-1 bg-[#111111] border border-[#242424] rounded-lg">
            <button
              type="button"
              onClick={() => setViewMode('card')}
              aria-label="Карт"
              className={`p-1.5 rounded-md ${
                viewMode === 'card' ? 'bg-[#161616] text-[#FFFFFF]' : 'text-[#A0A0A0]'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compact')}
              aria-label="Жагсаалт"
              className={`p-1.5 rounded-md ${
                viewMode === 'compact' ? 'bg-[#161616] text-[#FFFFFF]' : 'text-[#A0A0A0]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Category Switcher */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((c) => (
          <Link
            key={c.slug}
            to={`/category/${c.slug}`}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              c.slug === meta.slug
                ? 'bg-[#2878FF] border-[#2878FF] text-white'
                : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            {c.label}
          </Link>
        ))}
      </div>

      {/* Articles */}
      {categoryArticles.length === 0 ? (
        <div className="py-16 text-center bg-[#111111] border border-[#242424] rounded-xl space-y-3">
          <p className="text-sm text-[#A0A0A0]">
            Энэ ангилалд одоогоор нийтлэл алга байна.
          </p>
          <Link to="/" className="inline-block text-xs text-[#2878FF] hover:underline">
            Нүүр хуудаснаас бусад мэдээ үзэх
          </Link>
        </div>
      ) : viewMode === 'card' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {categoryArticles.map((art) => (
            <ArticleCard key={art.id} article={art} />
          ))}
        </div>
      ) : (
        <div className="bg-[#111111] border border-[#242424] rounded-xl px-5 sm:px-6 divide-y divide-[#242424]">
          {categoryArticles.map((art) => (
            <ArticleCard key={art.id} article={art} variant="compact" />
          ))}
        </div>
      )}
    </div>
  );
};
