import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  Heart,
  LayoutGrid,
  List,
  MessageSquare,
  SlidersHorizontal,
} from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { ArticleCard } from '../components/news/ArticleCard';
import { CoverageDistributionBar } from '../components/charts/CoverageDistributionBar';
import { EditorialImage } from '../components/ui/EditorialImage';
import {
  CATEGORIES,
  formatNumber,
  formatRelativeTimeMn,
  getCategoryLabel,
  getDisplayedCommentsCount,
  getDisplayedLikes,
  getDisplayedViews,
  getLeanShort,
} from '../utils/format';

export const HomePage: React.FC = () => {
  const {
    publishedArticles,
    coverageEvents,
    blindspots,
    digestItems,
    sources,
    comments,
    followedCategories,
    followedTopics,
  } = useNewsStore();

  const [selectedEventId, setSelectedEventId] = useState<string>('');
  const [feedFilter, setFeedFilter] = useState<string>('all');
  const [feedViewMode, setFeedViewMode] = useState<'card' | 'compact'>('card');

  const sortedByDate = useMemo(
    () =>
      [...publishedArticles].sort(
        (a, b) =>
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      ),
    [publishedArticles]
  );

  const heroPrimary =
    sortedByDate.find((a) => a.isHeroFeatured) ?? sortedByDate[0];
  const heroSecondary = sortedByDate
    .filter((a) => a.id !== heroPrimary?.id)
    .slice(0, 3);

  const selectedEvent =
    coverageEvents.find((e) => e.id === selectedEventId) ?? coverageEvents[0];

  const filteredFeed = useMemo(() => {
    if (feedFilter === 'for-you') {
      const personalized = sortedByDate.filter(
        (a) =>
          followedCategories.includes(a.category) ||
          a.topicSlugs.some((t) => followedTopics.includes(t))
      );
      return (personalized.length > 0 ? personalized : sortedByDate).slice(0, 9);
    }
    if (feedFilter === 'all') {
      return sortedByDate.slice(0, 9);
    }
    return sortedByDate.filter((a) => a.category === feedFilter).slice(0, 9);
  }, [feedFilter, sortedByDate, followedCategories, followedTopics]);

  const popularDiscussions = useMemo(() => {
    return [...publishedArticles]
      .map((article) => {
        const cCount = getDisplayedCommentsCount(article, comments);
        const lCount = getDisplayedLikes(article);
        return { article, cCount, lCount, score: cCount * 40 + lCount };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);
  }, [publishedArticles, comments]);

  const getSource = (id: string) => sources.find((s) => s.id === id);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-16 sm:space-y-20">
      {/* HERO EDITORIAL SECTION */}
      {heroPrimary && (
        <section aria-label="Онцлох мэдээ" className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-stretch">
          {/* LEFT: Main Hero Story */}
          <article className="lg:col-span-7 xl:col-span-8 flex flex-col bg-[#111111] border border-[#242424] rounded-xl overflow-hidden group">
            <Link
              to={`/article/${heroPrimary.id}`}
              className="relative aspect-[16/9] overflow-hidden bg-[#0A0A0A]"
            >
              <EditorialImage
                src={heroPrimary.image}
                alt={heroPrimary.title}
                priority
                className="w-full h-full object-cover group-hover:scale-[1.015] transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#111111] via-[#000000]/20 to-transparent" />
            </Link>

            <div className="p-5 sm:p-7 flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#A0A0A0]">
                  <Link
                    to={`/category/${heroPrimary.category}`}
                    className="text-[#2878FF] font-semibold hover:text-[#4690FF]"
                  >
                    {getCategoryLabel(heroPrimary.category)}
                  </Link>
                  <span aria-hidden="true">·</span>
                  <span>{heroPrimary.sourceName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{heroPrimary.author}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">
                    {formatRelativeTimeMn(heroPrimary.publishedAt)}
                  </span>
                </div>

                <Link to={`/article/${heroPrimary.id}`} className="block">
                  <h1 className="text-2xl sm:text-3xl xl:text-[34px] font-extrabold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-[1.18] tracking-[-0.02em] headline-balance">
                    {heroPrimary.title}
                  </h1>
                </Link>

                <p className="text-sm sm:text-base text-[#A0A0A0] leading-relaxed max-w-3xl">
                  {heroPrimary.subtitle}
                </p>
              </div>

              <div className="pt-4 border-t border-[#242424] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 text-xs text-[#A0A0A0] tabular-nums">
                  <span className="inline-flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[#707070]" />
                    {formatNumber(getDisplayedViews(heroPrimary))} үзэлт
                  </span>
                  {heroPrimary.relatedSources.length > 0 && (
                    <span className="text-[#FFFFFF] font-medium">
                      {heroPrimary.relatedSources.length + 1} хэвлэлийн өнцөг
                    </span>
                  )}
                </div>

                <Link
                  to={`/article/${heroPrimary.id}`}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors whitespace-nowrap"
                >
                  Нийтлэл унших
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          </article>

          {/* RIGHT: 3 Secondary Stories */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between border-b border-[#242424] pb-2.5">
              <h2 className="text-xs font-semibold text-[#A0A0A0] tracking-wider">
                ОНЦЛОХ МЭДЭЭЛЭЛ
              </h2>
              <Link
                to="/digest"
                className="text-xs text-[#2878FF] hover:text-[#4690FF] font-medium"
              >
                Өдрийн тойм
              </Link>
            </div>

            <div className="flex-1 flex flex-col justify-between divide-y divide-[#242424]">
              {heroSecondary.map((story) => (
                <article
                  key={story.id}
                  className="group py-4 first:pt-1 last:pb-1 flex gap-4 items-start"
                >
                  <Link
                    to={`/article/${story.id}`}
                    className="w-24 sm:w-28 aspect-[4/3] rounded-lg overflow-hidden shrink-0 bg-[#111111] border border-[#242424]"
                  >
                    <EditorialImage
                      src={story.image}
                      alt={story.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </Link>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#A0A0A0]">
                      <span className="text-[#2878FF] font-semibold">
                        {getCategoryLabel(story.category)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatRelativeTimeMn(story.publishedAt)}
                      </span>
                    </div>
                    <Link to={`/article/${story.id}`} className="block">
                      <h3 className="text-sm sm:text-[15px] font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug line-clamp-3">
                        {story.title}
                      </h3>
                    </Link>
                    <div className="text-[11px] text-[#707070] tabular-nums">
                      {story.sourceName} · {formatNumber(getDisplayedViews(story))} үзэлт
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* MULTI-SOURCE COVERAGE COMPARISON — ONE EVENT, MULTIPLE PERSPECTIVES */}
      {selectedEvent && (
        <section
          aria-labelledby="intelligence-heading"
          className="bg-[#0A0A0A] border border-[#242424] rounded-2xl p-5 sm:p-8 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-[#242424] pb-5">
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#2878FF]">
                Олон эх сурвалжийн харьцуулалт
              </div>
              <h2
                id="intelligence-heading"
                className="text-xl sm:text-2xl font-extrabold text-[#FFFFFF] tracking-tight"
              >
                НЭГ ҮЙЛ ЯВДАЛ — ОЛОН ӨНЦӨГ
              </h2>
              <p className="text-xs sm:text-sm text-[#A0A0A0] max-w-2xl">
                Ижил үйл явдлыг дотоод болон олон улсын хэвлэлүүд хэрхэн өөр гарчиг, өөр өнцгөөр мэдээлснийг харьцуулан харна уу.
              </p>
            </div>

            <Link
              to={`/compare/${selectedEvent.id}`}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#161616] hover:bg-[#242424] border border-[#242424] text-[#FFFFFF] rounded-lg transition-colors whitespace-nowrap self-start lg:self-auto"
            >
              Бүрэн харьцуулалт нээх
              <ArrowRight className="w-3.5 h-3.5 text-[#2878FF]" />
            </Link>
          </div>

          {/* Event Selector Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {coverageEvents.map((ev) => {
              const active = ev.id === selectedEvent.id;
              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => setSelectedEventId(ev.id)}
                  className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                      : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
                  }`}
                >
                  {ev.title.length > 42 ? `${ev.title.slice(0, 42)}...` : ev.title}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Summary Card */}
            <div className="lg:col-span-5 space-y-5 bg-[#111111] border border-[#242424] rounded-xl p-5">
              <div className="space-y-2">
                <div className="text-xs text-[#A0A0A0]">
                  {getCategoryLabel(selectedEvent.category)} · Шинэчилсэн:{' '}
                  {formatRelativeTimeMn(selectedEvent.updatedAt)}
                </div>
                <h3 className="text-lg font-bold text-[#FFFFFF] leading-snug headline-balance">
                  {selectedEvent.title}
                </h3>
                <p className="text-xs text-[#A0A0A0] leading-relaxed">
                  {selectedEvent.summary}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#242424]">
                <div>
                  <div className="text-[11px] text-[#707070]">Нийт нийтлэл</div>
                  <div className="text-xl font-mono font-bold text-[#FFFFFF] tabular-nums">
                    {selectedEvent.totalArticles}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#707070]">Хамрагдсан хэвлэл</div>
                  <div className="text-xl font-mono font-bold text-[#2878FF] tabular-nums">
                    {selectedEvent.publicationCount}
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-[#242424]">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#A0A0A0]">Хамрах хүрээний тархалт</span>
                  <span className="text-[11px] text-[#707070]">Жишээ үзүүлэлт</span>
                </div>
                <CoverageDistributionBar
                  left={selectedEvent.distribution.left}
                  center={selectedEvent.distribution.center}
                  right={selectedEvent.distribution.right}
                />
              </div>

              <div className="pt-2">
                <Link
                  to={`/article/${selectedEvent.primaryArticleId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] hover:text-[#4690FF]"
                >
                  Үндсэн нийтлэл унших <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            {/* Right: Multi-Source Headline Comparison */}
            <div className="lg:col-span-7 space-y-3">
              {selectedEvent.coverages.map((cov) => {
                const src = getSource(cov.sourceId);
                return (
                  <Link
                    key={`${selectedEvent.id}-${cov.sourceId}`}
                    to={`/compare/${selectedEvent.id}?source=${cov.sourceId}`}
                    className="block bg-[#111111] hover:bg-[#161616] border border-[#242424] hover:border-[#2878FF]/60 rounded-xl p-4 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#FFFFFF]">
                          {src?.name ?? cov.sourceId}
                        </span>
                        <span aria-hidden="true" className="text-[#707070]">·</span>
                        <span className="text-[#A0A0A0]">{src?.country ?? 'Эх сурвалж'}</span>
                        {src && (
                          <>
                            <span aria-hidden="true" className="text-[#707070]">·</span>
                            <span className="text-[#4690FF]">
                              {getLeanShort(src.lean)} (Жишээ)
                            </span>
                          </>
                        )}
                      </div>
                      <span className="text-[#707070] font-mono text-[11px] tabular-nums">
                        {formatRelativeTimeMn(cov.publishedAt)}
                      </span>
                    </div>
                    <h4 className="text-sm sm:text-[15px] font-bold text-[#FFFFFF] leading-snug mb-1">
                      {cov.headline}
                    </h4>
                    <p className="text-xs text-[#A0A0A0] line-clamp-2 leading-relaxed">
                      {cov.summary}
                    </p>
                  </Link>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* LATEST NEWS FEED */}
      <section aria-labelledby="latest-news-heading" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#242424] pb-4">
          <div>
            <h2
              id="latest-news-heading"
              className="text-lg sm:text-xl font-extrabold text-[#FFFFFF] tracking-tight"
            >
              СҮҮЛИЙН МЭДЭЭ
            </h2>
            <p className="text-xs text-[#A0A0A0] mt-1">
              Ангиллаар шүүж эсвэл хөтөч дээрх сонирхлоороо цэгцэлж уншина уу
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-auto">
            <div className="flex items-center p-1 bg-[#111111] border border-[#242424] rounded-lg">
              <button
                type="button"
                onClick={() => setFeedViewMode('card')}
                aria-label="Карт харагдац"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  feedViewMode === 'card'
                    ? 'bg-[#161616] text-[#FFFFFF]'
                    : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Карт
              </button>
              <button
                type="button"
                onClick={() => setFeedViewMode('compact')}
                aria-label="Жагсаалт харагдац"
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  feedViewMode === 'compact'
                    ? 'bg-[#161616] text-[#FFFFFF]'
                    : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                Жагсаалт
              </button>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setFeedFilter('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              feedFilter === 'all'
                ? 'bg-[#2878FF] border-[#2878FF] text-white'
                : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            Бүгд
          </button>
          <button
            type="button"
            onClick={() => setFeedFilter('for-you')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              feedFilter === 'for-you'
                ? 'bg-[#2878FF] border-[#2878FF] text-white'
                : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            <SlidersHorizontal className="w-3 h-3" />
            Таны сонирхлоор
          </button>
          {CATEGORIES.slice(0, 7).map((cat) => (
            <button
              key={cat.slug}
              type="button"
              onClick={() => setFeedFilter(cat.slug)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                feedFilter === cat.slug
                  ? 'bg-[#2878FF] border-[#2878FF] text-white'
                  : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {filteredFeed.length === 0 ? (
          <div className="py-12 text-center bg-[#111111] border border-[#242424] rounded-xl">
            <p className="text-sm text-[#A0A0A0]">Энэ ангилалд нийтлэл одоогоор алга.</p>
          </div>
        ) : feedViewMode === 'card' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredFeed.map((article) => (
              <ArticleCard key={article.id} article={article} variant="card" />
            ))}
          </div>
        ) : (
          <div className="bg-[#111111] border border-[#242424] rounded-xl px-5 sm:px-6 divide-y divide-[#242424]">
            {filteredFeed.map((article) => (
              <ArticleCard key={article.id} article={article} variant="compact" />
            ))}
          </div>
        )}
      </section>

      {/* BLINDSPOT PREVIEW */}
      <section aria-labelledby="blindspot-heading" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#242424] pb-3.5">
          <div>
            <h2
              id="blindspot-heading"
              className="text-lg sm:text-xl font-extrabold text-[#FFFFFF] tracking-tight"
            >
              АНХААРАЛД ӨРТӨӨГҮЙ МЭДЭЭ
            </h2>
            <p className="text-xs text-[#A0A0A0] mt-1">
              Хэвлэл мэдээллийн байгууллагуудын анхааралд жигд бус түвшинд туссан чухал үйл явдлууд
            </p>
          </div>
          <Link
            to="/blindspot"
            className="text-xs font-semibold text-[#2878FF] hover:text-[#4690FF] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            Бүх сохор цэг <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {blindspots.slice(0, 3).map((item) => (
            <div
              key={item.id}
              className="bg-[#111111] border border-[#242424] rounded-xl p-5 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[#A0A0A0]">
                  <span className="text-[#2878FF] font-semibold">
                    {getCategoryLabel(item.category)}
                  </span>
                  <span className="font-mono tabular-nums">
                    {item.publicationCount} / {item.totalTrackedOutlets} эх сурвалж
                  </span>
                </div>

                <Link to={`/article/${item.primaryArticleId}`} className="block group">
                  <h3 className="text-base font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug headline-balance">
                    {item.title}
                  </h3>
                </Link>

                <p className="text-xs text-[#A0A0A0] leading-relaxed line-clamp-3">
                  {item.summary}
                </p>

                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-[11px] text-[#A0A0A0]">
                    <span>{item.blindspotLabel}</span>
                    <span className="font-mono tabular-nums">{item.coverageSharePercent}%</span>
                  </div>
                  <div className="h-2 bg-[#0A0A0A] border border-[#242424] rounded-sm overflow-hidden">
                    <div
                      style={{ width: `${item.coverageSharePercent}%` }}
                      className="h-full bg-[#2878FF]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#242424] space-y-2">
                <div className="text-[11px] text-[#707070]">Нийтэлсэн эх сурвалжууд:</div>
                {item.relatedArticles.slice(0, 2).map((rel, i) => (
                  <div key={i} className="text-xs text-[#A0A0A0] truncate">
                    <span className="text-[#FFFFFF] font-medium">{rel.sourceName}</span> —{' '}
                    {rel.headline}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* POPULAR DISCUSSIONS & DAILY DIGEST PREVIEW */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="border-b border-[#242424] pb-3.5">
            <h2 className="text-lg font-extrabold text-[#FFFFFF] tracking-tight">
              ИХЭЭР ХЭЛЭЛЦЭГДЭЖ БУЙ
            </h2>
            <p className="text-xs text-[#A0A0A0] mt-1">
              Уншигчдын идэвхтэй сэтгэгдэл, санал өрнүүлж буй нийтлэлүүд
            </p>
          </div>

          <div className="bg-[#111111] border border-[#242424] rounded-xl divide-y divide-[#242424]">
            {popularDiscussions.map(({ article, cCount, lCount }, idx) => (
              <Link
                key={article.id}
                to={`/article/${article.id}#comments`}
                className="block p-4 hover:bg-[#161616] transition-colors group"
              >
                <div className="flex items-start gap-3.5">
                  <span className="font-mono text-sm font-bold text-[#2878FF] tabular-nums pt-0.5">
                    0{idx + 1}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="text-[11px] text-[#A0A0A0]">
                      {getCategoryLabel(article.category)} · {article.sourceName}
                    </div>
                    <h3 className="text-sm font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug line-clamp-2">
                      {article.title}
                    </h3>
                    <div className="flex items-center gap-4 text-xs text-[#A0A0A0] tabular-nums pt-0.5">
                      <span className="inline-flex items-center gap-1 text-[#FFFFFF]">
                        <MessageSquare className="w-3.5 h-3.5 text-[#2878FF]" />
                        {formatNumber(cCount)} сэтгэгдэл
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Heart className="w-3.5 h-3.5 text-[#707070]" />
                        {formatNumber(lCount)}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-5">
          <div className="flex items-end justify-between gap-4 border-b border-[#242424] pb-3.5">
            <div>
              <h2 className="text-lg font-extrabold text-[#FFFFFF] tracking-tight">
                ӨНӨӨДРИЙН ГОЛ МЭДЭЭ
              </h2>
              <p className="text-xs text-[#A0A0A0] mt-1">
                Өнөөдрийн таван чухал үйл явдлын товч хураангуй
              </p>
            </div>
            <Link
              to="/digest"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Бүрэн өдрийн тойм
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="bg-[#111111] border border-[#242424] rounded-xl divide-y divide-[#242424]">
            {digestItems.slice(0, 5).map((item) => (
              <Link
                key={item.id}
                to={`/article/${item.articleId}`}
                className="block p-4 sm:p-5 hover:bg-[#161616] transition-colors group"
              >
                <div className="flex items-start gap-4">
                  <span className="font-mono text-xs font-semibold text-[#707070] tabular-nums pt-1">
                    0{item.order}
                  </span>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 text-[11px] text-[#A0A0A0]">
                      <span className="text-[#2878FF] font-semibold">{item.section}</span>
                      <span className="tabular-nums">{item.sourceCount} эх сурвалж</span>
                    </div>
                    <h3 className="text-sm sm:text-[15px] font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-xs text-[#A0A0A0] leading-relaxed line-clamp-2">
                      {item.summary}
                    </p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
