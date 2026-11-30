import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Plus } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { getCategoryLabel } from '../utils/format';

export const TopicsPage: React.FC = () => {
  const { topics, followedTopics, toggleFollowTopic } = useNewsStore();

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
      <div className="border-b border-[#242424] pb-6 space-y-2">
        <div className="text-xs font-semibold text-[#2878FF]">Сэдвийн ангилал</div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
          СЭДВҮҮД
        </h1>
        <p className="text-sm text-[#A0A0A0] max-w-2xl">
          Олон эх сурвалжид онцгойлон мэдээлэгдэж буй гол сэдвүүдийг дагаж, өөрийн сонирхлын мэдээллийн урсгалд нэмээрэй.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {topics.map((topic) => {
          const isFollowed = followedTopics.includes(topic.slug);
          return (
            <div
              key={topic.slug}
              className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-2 min-w-0">
                <div className="flex items-center gap-2 text-xs text-[#A0A0A0] tabular-nums">
                  <span className="text-[#2878FF] font-semibold">
                    {getCategoryLabel(topic.category)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{topic.articleCount} нийтлэл</span>
                </div>

                <Link to={`/topics/${topic.slug}`} className="block group">
                  <h2 className="text-lg sm:text-xl font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors">
                    {topic.title}
                  </h2>
                </Link>
                <p className="text-xs sm:text-sm text-[#A0A0A0] leading-relaxed">
                  {topic.description}
                </p>
              </div>

              <div className="pt-4 border-t border-[#242424] flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => toggleFollowTopic(topic.slug)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors ${
                    isFollowed
                      ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
                      : 'bg-[#0A0A0A] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
                  }`}
                >
                  {isFollowed ? <Check className="w-3.5 h-3.5 text-[#2878FF]" /> : <Plus className="w-3.5 h-3.5" />}
                  {isFollowed ? 'Дагаж байгаа' : 'Сэдэв дагах'}
                </button>

                <Link
                  to={`/topics/${topic.slug}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] hover:text-[#4690FF] transition-colors"
                >
                  Сэдвийн нийтлэлүүд <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
