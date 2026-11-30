import React, { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Check, Plus } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { ArticleCard } from '../components/news/ArticleCard';
import { getCategoryLabel } from '../utils/format';

export const TopicDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { topics, publishedArticles, followedTopics, toggleFollowTopic } = useNewsStore();

  const topic = topics.find((t) => t.slug === slug);

  const topicArticles = useMemo(() => {
    if (!topic) return [];
    return publishedArticles.filter(
      (a) => a.topicSlugs.includes(topic.slug) || a.category === topic.category
    );
  }, [topic, publishedArticles]);

  if (!topic) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-[#FFFFFF]">Сэдэв олдсонгүй</h1>
        <Link
          to="/topics"
          className="inline-flex items-center gap-2 text-xs text-[#2878FF] hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Бүх сэдэв рүү буцах
        </Link>
      </div>
    );
  }

  const isFollowed = followedTopics.includes(topic.slug);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-10">
      <div className="flex items-center gap-2 text-xs text-[#A0A0A0]">
        <Link to="/topics" className="hover:text-[#FFFFFF]">
          Сэдвүүд
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-[#FFFFFF]">{topic.title}</span>
      </div>

      <div className="border-b border-[#242424] pb-8 space-y-4 max-w-3xl">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#A0A0A0] tabular-nums">
          <span className="text-[#2878FF] font-semibold">
            {getCategoryLabel(topic.category)}
          </span>
          <span aria-hidden="true">·</span>
          <span>{topic.articleCount} холбоотой нийтлэл</span>
        </div>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight headline-balance">
          {topic.title}
        </h1>

        <p className="text-sm sm:text-base text-[#A0A0A0] leading-relaxed">
          {topic.description}
        </p>

        <button
          type="button"
          onClick={() => toggleFollowTopic(topic.slug)}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-lg border transition-colors ${
            isFollowed
              ? 'bg-[#161616] border-[#2878FF] text-[#FFFFFF]'
              : 'bg-[#2878FF] border-[#2878FF] text-white hover:bg-[#4690FF]'
          }`}
        >
          {isFollowed ? <Check className="w-4 h-4 text-[#2878FF]" /> : <Plus className="w-4 h-4" />}
          {isFollowed ? 'Сэдвийг дагаж байна' : 'Энэ сэдвийг дагах'}
        </button>
      </div>

      <section className="space-y-6">
        <h2 className="text-lg sm:text-xl font-extrabold text-[#FFFFFF]">
          СЭДЭВТЭЙ ХОЛБООТОЙ НИЙТЛЭЛҮҮД
        </h2>
        {topicArticles.length === 0 ? (
          <div className="py-12 text-center bg-[#111111] border border-[#242424] rounded-xl text-sm text-[#A0A0A0]">
            Энэ сэдэвтэй холбоотой нийтлэл одоогоор алга.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {topicArticles.map((art) => (
              <ArticleCard key={art.id} article={art} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
