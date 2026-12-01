import React, { useEffect, useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Eye,
  Heart,
  MessageSquare,
  Share2,
} from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { EditorialImage } from '../components/ui/EditorialImage';
import { CommentSection } from '../components/comments/CommentSection';
import { ArticleCard } from '../components/news/ArticleCard';
import {
  formatDateMn,
  formatNumber,
  formatRelativeTimeMn,
  getCategoryLabel,
  getDisplayedCommentsCount,
  getDisplayedLikes,
  getDisplayedViews,
  getLeanDisplay,
} from '../utils/format';

export const ArticleDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const {
    articles,
    publishedArticles,
    sources,
    comments,
    likedArticleIds,
    bookmarkedArticleIds,
    recordArticleView,
    toggleArticleLike,
    toggleBookmark,
    showToast,
  } = useNewsStore();

  const article = articles.find((a) => a.id === id);

  useEffect(() => {
    if (article) {
      recordArticleView(article.id);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [article?.id, recordArticleView]);

  const relatedArticles = useMemo(() => {
    if (!article) return [];
    return publishedArticles
      .filter((a) => a.id !== article.id)
      .sort((a, b) => {
        const sameCatA = a.category === article.category ? 1 : 0;
        const sameCatB = b.category === article.category ? 1 : 0;
        return sameCatB - sameCatA;
      })
      .slice(0, 3);
  }, [article, publishedArticles]);

  if (!article) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#FFFFFF]">Нийтлэл олдсонгүй</h1>
        <p className="text-sm text-[#A0A0A0]">
          Хайсан нийтлэл устгагдсан эсвэл хаяг буруу байна.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Нүүр хуудас руу буцах
        </Link>
      </div>
    );
  }

  const isLiked = likedArticleIds.includes(article.id);
  const isBookmarked = bookmarkedArticleIds.includes(article.id);
  const viewsCount = getDisplayedViews(article);
  const likesCount = getDisplayedLikes(article);
  const displayedCommentsCount = getDisplayedCommentsCount(article, comments);

  const sourceMeta = sources.find((s) => s.id === article.sourceId);

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        showToast('Нийтлэлийн холбоос хуулагдлаа.', 'success');
      } else {
        showToast('Холбоосыг хөтчийн хаягийн мөрнөөс хуулна уу.', 'info');
      }
    } catch {
      showToast('Холбоос хуулах үед алдаа гарлаа.', 'error');
    }
  };

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-6 sm:pt-10 space-y-12">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-[#A0A0A0]">
        <Link to="/" className="hover:text-[#FFFFFF] transition-colors">
          Нүүр
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          to={`/category/${article.category}`}
          className="text-[#2878FF] hover:text-[#4690FF] transition-colors"
        >
          {getCategoryLabel(article.category)}
        </Link>
      </div>

      {/* Article Header */}
      <header className="max-w-4xl space-y-5">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#A0A0A0]">
          <Link
            to={`/category/${article.category}`}
            className="text-[#2878FF] font-semibold hover:text-[#4690FF]"
          >
            {getCategoryLabel(article.category)}
          </Link>
          <span aria-hidden="true">·</span>
          <Link
            to={`/sources/${article.sourceId}`}
            className="text-[#FFFFFF] font-medium hover:text-[#4690FF]"
          >
            {article.sourceName}
          </Link>
          <span aria-hidden="true">·</span>
          <span>Нийтлэгч: {article.author}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{article.readTimeMinutes} мин унших</span>
        </div>

        <h1 className="text-2xl sm:text-4xl lg:text-[42px] font-extrabold text-[#FFFFFF] leading-[1.16] tracking-[-0.02em] headline-balance">
          {article.title}
        </h1>

        <p className="text-base sm:text-lg text-[#A0A0A0] leading-relaxed">
          {article.subtitle}
        </p>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-[#707070] tabular-nums pt-1">
          <span>Нийтэлсэн: {formatDateMn(article.publishedAt)}</span>
          <span>Шинэчилсэн: {formatDateMn(article.updatedAt)}</span>
        </div>
      </header>

      {/* Hero Image */}
      <figure className="space-y-2.5">
        <div className="aspect-[16/9] max-h-[540px] w-full rounded-xl overflow-hidden bg-[#111111] border border-[#242424]">
          <EditorialImage
            src={article.image}
            alt={article.title}
            priority
            className="w-full h-full object-cover"
          />
        </div>
        {article.imageCaption && (
          <figcaption className="text-xs text-[#A0A0A0]">
            {article.imageCaption}
          </figcaption>
        )}
      </figure>

      {/* Interaction Bar */}
      <div className="sticky top-14 lg:top-[104px] z-20 bg-[#000000]/95 backdrop-blur-md border-y border-[#242424] py-3 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-5 text-xs sm:text-sm text-[#A0A0A0] tabular-nums">
          <span className="inline-flex items-center gap-1.5" title="Нийт үзэлт">
            <Eye className="w-4 h-4 text-[#707070]" />
            <strong className="text-[#FFFFFF] font-semibold">
              {formatNumber(viewsCount)}
            </strong>{' '}
            үзэлт
          </span>

          <button
            type="button"
            onClick={() => toggleArticleLike(article.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
              isLiked
                ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                : 'bg-[#111111] border-[#242424] hover:border-[#2878FF]/60 text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isLiked ? 'fill-[#2878FF] text-[#2878FF]' : ''}`} />
            <span>{formatNumber(likesCount)}</span>
          </button>

          <a
            href="#comments"
            className="inline-flex items-center gap-1.5 hover:text-[#FFFFFF] transition-colors"
          >
            <MessageSquare className="w-4 h-4 text-[#707070]" />
            <span>{formatNumber(displayedCommentsCount)} сэтгэгдэл</span>
          </a>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleBookmark(article.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
              isBookmarked
                ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#2878FF]' : ''}`} />
            {isBookmarked ? 'Хадгалсан' : 'Хадгалах'}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#111111] hover:bg-[#161616] border border-[#242424] text-[#FFFFFF] transition-colors"
          >
            <Share2 className="w-3.5 h-3.5 text-[#2878FF]" />
            Хуваалцах
          </button>
        </div>
      </div>

      {/* Main Reading Canvas + Margin Context */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        <div className="lg:col-span-8 space-y-6">
          <div className="max-w-[68ch] space-y-5 text-[16px] sm:text-[17px] leading-[1.78] text-[#FFFFFF]/90">
            {article.structuredBody && article.structuredBody.length > 0 ? (
              article.structuredBody.map((block, idx) => {
                if (block.type === 'heading') {
                  return (
                    <h2
                      key={idx}
                      className="text-xl sm:text-2xl font-bold text-[#FFFFFF] pt-4 pb-1 tracking-tight"
                    >
                      {block.content}
                    </h2>
                  );
                }
                if (block.type === 'quote') {
                  return (
                    <blockquote
                      key={idx}
                      className="my-6 py-5 border-y border-[#242424] space-y-2"
                    >
                      <p className="text-lg sm:text-xl font-semibold text-[#FFFFFF] leading-snug">
                        “{block.content}”
                      </p>
                      {block.author && (
                        <footer className="text-xs text-[#A0A0A0]">— {block.author}</footer>
                      )}
                    </blockquote>
                  );
                }
                if (block.type === 'image') {
                  return (
                    <figure key={idx} className="my-6 space-y-2">
                      <div className="aspect-[16/9] w-full rounded-xl overflow-hidden bg-[#111111] border border-[#242424]">
                        <EditorialImage
                          src={block.content}
                          alt={block.caption || article.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      {block.caption && (
                        <figcaption className="text-xs text-[#A0A0A0] leading-relaxed">
                          {block.caption}
                        </figcaption>
                      )}
                    </figure>
                  );
                }
                return <p key={idx}>{block.content}</p>;
              })
            ) : (
              article.content.map((para, idx) => <p key={idx}>{para}</p>)
            )}
          </div>

          {article.tags.length > 0 && (
            <div className="pt-6 border-t border-[#242424] flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#A0A0A0]">
              <span className="text-[#707070]">Түлхүүр сэдэв:</span>
              {article.tags.map((tag) => (
                <Link
                  key={tag}
                  to={`/search?q=${encodeURIComponent(tag)}`}
                  className="text-[#A0A0A0] hover:text-[#2878FF] transition-colors"
                >
                  #{tag}
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Right Margin Column */}
        <aside className="lg:col-span-4 space-y-5">
          {sourceMeta && (
            <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 space-y-4">
              <div className="text-xs font-semibold text-[#707070]">Эх сурвалжийн мэдээлэл</div>
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-[#FFFFFF]">{sourceMeta.name}</h3>
                  <div className="text-xs text-[#A0A0A0]">{sourceMeta.countryDetail}</div>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-[11px] text-[#707070]">Жишээ оноо</div>
                  <div className="text-lg font-mono font-bold text-[#2878FF]">
                    {sourceMeta.factualityDemoScore} / 100
                  </div>
                </div>
              </div>
              <p className="text-xs text-[#A0A0A0] leading-relaxed">{sourceMeta.description}</p>
              <div className="text-xs text-[#A0A0A0] pt-2 border-t border-[#242424]">
                Өнцөг: <span className="text-[#FFFFFF]">{getLeanDisplay(sourceMeta.lean)}</span>
              </div>
              <Link
                to={`/sources/${sourceMeta.id}`}
                className="block text-center py-2 text-xs font-semibold bg-[#161616] hover:bg-[#242424] border border-[#242424] rounded-lg text-[#FFFFFF] transition-colors"
              >
                Эх сурвалжийн дэлгэрэнгүй
              </Link>
            </div>
          )}

          {article.eventId && (
            <div className="bg-[#161616]/40 border border-[#2878FF]/40 rounded-xl p-5 space-y-3">
              <div className="text-xs font-semibold text-[#4690FF]">Олон өнцгийн харьцуулалт</div>
              <p className="text-xs text-[#FFFFFF]/90 leading-relaxed">
                Энэ үйл явдлыг дотоод, гадаадын бусад хэвлэлүүд хэрхэн мэдээлснийг харьцуулах боломжтой.
              </p>
              <Link
                to={`/compare/${article.eventId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4690FF] hover:text-white transition-colors"
              >
                Харьцуулалтын самбар нээх <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          )}
        </aside>
      </div>

      {/* Media Comparison Section */}
      {article.relatedSources.length > 0 && (
        <section className="pt-8 border-t border-[#242424] space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-lg sm:text-xl font-extrabold text-[#FFFFFF] tracking-tight">
                БУСАД ХЭВЛЭЛҮҮД ЭНЭ МЭДЭЭГ ХЭРХЭН ХҮРГЭВ?
              </h2>
              <p className="text-xs text-[#A0A0A0] mt-1">
                Найдвартай байдлын оноо болон өнцгийн ангилал нь харьцуулалтын жишээ үзүүлэлт юм.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {article.relatedSources.map((rel, idx) => {
              const relSrc = sources.find((s) => s.id === rel.sourceId);
              return (
                <div
                  key={`${rel.sourceId}-${idx}`}
                  className="bg-[#111111] border border-[#242424] rounded-xl p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#FFFFFF]">
                        {relSrc?.name ?? rel.sourceId}
                      </span>
                      <span className="text-[#A0A0A0]">{relSrc?.country ?? 'Эх сурвалж'}</span>
                    </div>

                    <h3 className="text-sm font-bold text-[#FFFFFF] leading-snug">
                      {rel.headline}
                    </h3>

                    <p className="text-xs text-[#A0A0A0] leading-relaxed">{rel.summary}</p>
                  </div>

                  <div className="pt-3 border-t border-[#242424] space-y-2 text-[11px]">
                    {relSrc && (
                      <div className="flex items-center justify-between text-[#A0A0A0] tabular-nums">
                        <span>{getLeanDisplay(relSrc.lean)}</span>
                        <span className="font-mono text-[#2878FF]">
                          Баримт (Жишээ): {relSrc.factualityDemoScore}/100
                        </span>
                      </div>
                    )}
                    <div className="flex items-center justify-between text-[#707070]">
                      <span className="tabular-nums">{formatRelativeTimeMn(rel.publishedAt)}</span>
                      <a
                        href={rel.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#4690FF] hover:underline"
                      >
                        Эх сурвалж <ArrowUpRight className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Anonymous Comments */}
      <CommentSection articleId={article.id} displayedCount={displayedCommentsCount} />

      {/* Related Articles */}
      {relatedArticles.length > 0 && (
        <section className="pt-8 border-t border-[#242424] space-y-5">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#FFFFFF] tracking-tight">
            ХОЛБООТОЙ НИЙТЛЭЛҮҮД
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {relatedArticles.map((rel) => (
              <ArticleCard key={rel.id} article={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
