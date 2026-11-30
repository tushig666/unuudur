import React from 'react';
import { Link } from 'react-router-dom';
import { Radio } from 'lucide-react';
import { useNewsStore } from '../../context/NewsStoreContext';
import { formatRelativeTimeMn } from '../../utils/format';

export const BreakingTicker: React.FC = () => {
  const { publishedArticles, siteSettings } = useNewsStore();

  const breakingArticles = publishedArticles.filter((a) => a.isBreaking);
  if (!siteSettings.breakingTickerEnabled || breakingArticles.length === 0) {
    return null;
  }

  // Duplicate list for seamless marquee loop on desktop
  const tickerItems = [...breakingArticles, ...breakingArticles];

  return (
    <div className="bg-[#0A0A0A] border-b border-[#242424] text-xs">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-9 flex items-center gap-3 overflow-hidden">
        <div className="flex items-center gap-2 shrink-0 pr-3 border-r border-[#242424]">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-[#EF4444]/15 text-[#EF4444] font-mono text-[10px] font-semibold tracking-wider rounded">
            <Radio className="w-3 h-3" />
            LIVE
          </span>
          <span className="font-semibold text-[#FFFFFF] tracking-wide whitespace-nowrap">
            ШУУРХАЙ МЭДЭЭ
          </span>
        </div>

        <div className="relative flex-1 overflow-hidden">
          <div className="animate-ticker flex items-center gap-8">
            {tickerItems.map((article, idx) => (
              <Link
                key={`${article.id}-${idx}`}
                to={`/article/${article.id}`}
                className="inline-flex items-center gap-2.5 text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                <span className="text-[#FFFFFF] font-medium hover:text-[#4690FF] transition-colors">
                  {article.title}
                </span>
                <span className="text-[#707070] font-mono text-[11px] tabular-nums">
                  {formatRelativeTimeMn(article.publishedAt)}
                </span>
                <span aria-hidden="true" className="text-[#242424] pl-2">
                  /
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
