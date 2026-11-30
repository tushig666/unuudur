import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus, RotateCcw, SlidersHorizontal, Bookmark } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { ArticleCard } from '../components/news/ArticleCard';
import { CATEGORIES } from '../utils/format';

export const ForYouPage: React.FC = () => {
  const {
    publishedArticles,
    topics,
    followedCategories,
    followedTopics,
    bookmarkedArticleIds,
    toggleFollowCategory,
    toggleFollowTopic,
    resetPreferences,
  } = useNewsStore();

  const personalizedArticles = useMemo(() => {
    if (followedCategories.length === 0 && followedTopics.length === 0) {
      return publishedArticles;
    }
    return publishedArticles.filter(
      (a) =>
        followedCategories.includes(a.category) ||
        a.topicSlugs.some((slug) => followedTopics.includes(slug))
    );
  }, [publishedArticles, followedCategories, followedTopics]);

  const bookmarkedArticles = useMemo(
    () => publishedArticles.filter((a) => bookmarkedArticleIds.includes(a.id)),
    [publishedArticles, bookmarkedArticleIds]
  );

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-10">
      <div className="border-b border-[#242424] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Хөтөч дээр суурилсан тохиргоо · Бүртгэл шаардахгүй
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
            ТАНЫ СОНИРХОЛ
          </h1>
          <p className="text-sm text-[#A0A0A0] leading-relaxed">
            Та бүртгэл үүсгэж нэвтрэх шаардлагагүйгээр сонирхож буй сэдэв, ангиллаа сонгон мэдээллийн урсгалаа тохируулах боломжтой. Таны сонголт зөвхөн энэ хөтчийн localStorage-д хадгалагдана.
          </p>
        </div>

        <button
          type="button"
          onClick={resetPreferences}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#111111] hover:bg-[#161616] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] rounded-lg transition-colors self-start md:self-auto whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Тохиргоо шинэчлэх
        </button>
      </div>

      {/* Category & Topic Selectors */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#FFFFFF]">Сонирхох ангиллууд</h2>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = followedCategories.includes(cat.slug);
              return (
                <button
                  key={cat.slug}
                  type="button"
                  onClick={() => toggleFollowCategory(cat.slug)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                      : 'bg-[#0A0A0A] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
                  }`}
                >
                  {active ? (
                    <Check className="w-3.5 h-3.5 text-[#2878FF]" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#FFFFFF]">Дагаж буй сэдвүүд</h2>
          <div className="flex flex-wrap gap-2">
            {topics.map((topic) => {
              const active = followedTopics.includes(topic.slug);
              return (
                <button
                  key={topic.slug}
                  type="button"
                  onClick={() => toggleFollowTopic(topic.slug)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    active
                      ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                      : 'bg-[#0A0A0A] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
                  }`}
                >
                  {active ? (
                    <Check className="w-3.5 h-3.5 text-[#2878FF]" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  {topic.title}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Bookmarked Articles */}
      {bookmarkedArticles.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-extrabold text-[#FFFFFF] flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#2878FF]" />
            ХАДГАЛСАН НИЙТЛЭЛҮҮД ({bookmarkedArticles.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {bookmarkedArticles.map((art) => (
              <ArticleCard key={art.id} article={art} />
            ))}
          </div>
        </section>
      )}

      {/* Tailored Feed */}
      <section className="space-y-5">
        <div className="flex items-center justify-between border-b border-[#242424] pb-3.5">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#FFFFFF]">
            ТАНЫ СОНГОЛТОД НИЙЦСЭН МЭДЭЭ ({personalizedArticles.length})
          </h2>
          <Link to="/" className="text-xs text-[#2878FF] hover:underline">
            Нүүр хуудас
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {personalizedArticles.map((art) => (
            <ArticleCard key={art.id} article={art} />
          ))}
        </div>
      </section>
    </div>
  );
};
