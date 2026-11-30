import React from 'react';
import { Link } from 'react-router-dom';
import { Eye, Heart, MessageSquare, Bookmark } from 'lucide-react';
import { Article } from '../../types';
import { useNewsStore } from '../../context/NewsStoreContext';
import {
  formatNumber,
  formatRelativeTimeMn,
  getCategoryLabel,
  getDisplayedCommentsCount,
  getDisplayedLikes,
  getDisplayedViews,
} from '../../utils/format';
import { EditorialImage } from '../ui/EditorialImage';

interface ArticleCardProps {
  article: Article;
  variant?: 'card' | 'compact';
}

export const ArticleCard: React.FC<ArticleCardProps> = ({ article, variant = 'card' }) => {
  const {
    likedArticleIds,
    bookmarkedArticleIds,
    comments,
    toggleArticleLike,
    toggleBookmark,
  } = useNewsStore();

  const isLiked = likedArticleIds.includes(article.id);
  const isBookmarked = bookmarkedArticleIds.includes(article.id);
  const viewsCount = getDisplayedViews(article);
  const likesCount = getDisplayedLikes(article);
  const commentCount = getDisplayedCommentsCount(article, comments);

  if (variant === 'compact') {
    return (
      <article className="group py-4 border-b border-[#242424] last:border-b-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A0A0A0]">
            <span className="text-[#2878FF] font-medium">{getCategoryLabel(article.category)}</span>
            <span aria-hidden="true">·</span>
            <span>{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatRelativeTimeMn(article.publishedAt)}</span>
            {article.relatedSources.length > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#FFFFFF] font-medium tabular-nums">
                  {article.relatedSources.length + 1} эх сурвалж
                </span>
              </>
            )}
          </div>

          <Link to={`/article/${article.id}`} className="block">
            <h3 className="text-base sm:text-lg font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug headline-balance">
              {article.title}
            </h3>
          </Link>
          <p className="text-xs sm:text-sm text-[#A0A0A0] line-clamp-1">{article.summary}</p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#A0A0A0] shrink-0 tabular-nums">
          <span className="inline-flex items-center gap-1" title="Үзэлт">
            <Eye className="w-3.5 h-3.5 text-[#707070]" />
            {formatNumber(viewsCount)}
          </span>
          <button
            type="button"
            onClick={() => toggleArticleLike(article.id)}
            aria-label="Таалагдлаа"
            className={`inline-flex items-center gap-1 transition-colors ${
              isLiked ? 'text-[#2878FF] font-semibold' : 'hover:text-[#FFFFFF]'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#2878FF] text-[#2878FF]' : ''}`} />
            {formatNumber(likesCount)}
          </button>
          <Link
            to={`/article/${article.id}#comments`}
            className="inline-flex items-center gap-1 hover:text-[#FFFFFF] transition-colors"
          >
            <MessageSquare className="w-3.5 h-3.5 text-[#707070]" />
            {formatNumber(commentCount)}
          </Link>
          <button
            type="button"
            onClick={() => toggleBookmark(article.id)}
            aria-label="Хадгалах"
            className={`p-1 rounded transition-colors ${
              isBookmarked ? 'text-[#2878FF]' : 'text-[#707070] hover:text-[#FFFFFF]'
            }`}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#2878FF]' : ''}`} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col bg-[#111111] border border-[#242424] hover:border-[#333333] rounded-xl overflow-hidden transition-colors">
      <Link to={`/article/${article.id}`} className="block relative aspect-[16/10] overflow-hidden bg-[#0A0A0A]">
        <EditorialImage
          src={article.image}
          alt={article.title}
          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#000000]/70 via-transparent to-transparent pointer-events-none" />
      </Link>

      <div className="p-5 flex-1 flex flex-col justify-between gap-4">
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A0A0A0]">
            <Link
              to={`/category/${article.category}`}
              className="text-[#2878FF] hover:text-[#4690FF] font-semibold transition-colors"
            >
              {getCategoryLabel(article.category)}
            </Link>
            <span aria-hidden="true">·</span>
            <span>{article.sourceName}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{formatRelativeTimeMn(article.publishedAt)}</span>
          </div>

          <Link to={`/article/${article.id}`} className="block">
            <h3 className="text-base sm:text-[17px] font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug line-clamp-2 headline-balance">
              {article.title}
            </h3>
          </Link>

          <p className="text-xs sm:text-[13px] text-[#A0A0A0] leading-relaxed line-clamp-2">
            {article.summary}
          </p>
        </div>

        <div className="pt-3 border-t border-[#242424]/80 flex items-center justify-between text-xs text-[#A0A0A0] tabular-nums">
          <div className="flex items-center gap-3.5">
            <span className="inline-flex items-center gap-1" title="Үзэлт">
              <Eye className="w-3.5 h-3.5 text-[#707070]" />
              {formatNumber(viewsCount)}
            </span>
            <button
              type="button"
              onClick={() => toggleArticleLike(article.id)}
              aria-label="Нийтлэлд таалагдлаа дарах"
              className={`inline-flex items-center gap-1 transition-colors ${
                isLiked ? 'text-[#2878FF] font-semibold' : 'hover:text-[#FFFFFF]'
              }`}
            >
              <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-[#2878FF] text-[#2878FF]' : ''}`} />
              {formatNumber(likesCount)}
            </button>
            <Link
              to={`/article/${article.id}#comments`}
              className="inline-flex items-center gap-1 hover:text-[#FFFFFF] transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#707070]" />
              {formatNumber(commentCount)}
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {article.relatedSources.length > 0 && (
              <span className="text-[11px] font-mono text-[#A0A0A0]">
                +{article.relatedSources.length} эх сурвалж
              </span>
            )}
            <button
              type="button"
              onClick={() => toggleBookmark(article.id)}
              aria-label="Хадгалах"
              title="Хөтөч дээр хадгалах"
              className={`p-1 rounded transition-colors ${
                isBookmarked ? 'text-[#2878FF]' : 'text-[#707070] hover:text-[#FFFFFF]'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#2878FF]' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
