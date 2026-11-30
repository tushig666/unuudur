import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, X, ArrowRight, Clock, TrendingUp, Building2 } from 'lucide-react';
import { useNewsStore } from '../../context/NewsStoreContext';
import { getCategoryLabel, formatRelativeTimeMn } from '../../utils/format';

interface SearchOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

const TRENDING_QUERIES = [
  'Эдийн засгийн бодлого',
  'Хиймэл оюун ухаан',
  'УИХ',
  'Төмөр зам',
  'Улаанбаатар',
];

export const SearchOverlay: React.FC<SearchOverlayProps> = ({ isOpen, onClose }) => {
  const { publishedArticles, topics, activeSources, recentSearches, addRecentSearch, clearRecentSearches } =
    useNewsStore();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const normalized = query.trim().toLowerCase();

  const matchedArticles = useMemo(() => {
    if (!normalized) return [];
    return publishedArticles
      .filter(
        (a) =>
          a.title.toLowerCase().includes(normalized) ||
          a.subtitle.toLowerCase().includes(normalized) ||
          a.author.toLowerCase().includes(normalized) ||
          a.sourceName.toLowerCase().includes(normalized) ||
          a.tags.some((t) => t.toLowerCase().includes(normalized))
      )
      .slice(0, 5);
  }, [normalized, publishedArticles]);

  const matchedTopics = useMemo(() => {
    if (!normalized) return [];
    return topics.filter((t) => t.title.toLowerCase().includes(normalized)).slice(0, 3);
  }, [normalized, topics]);

  const matchedSources = useMemo(() => {
    if (!normalized) return [];
    return activeSources.filter((s) => s.name.toLowerCase().includes(normalized)).slice(0, 3);
  }, [normalized, activeSources]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q) {
      navigate('/search');
      onClose();
      return;
    }
    addRecentSearch(q);
    navigate(`/search?q=${encodeURIComponent(q)}`);
    onClose();
  };

  const handleQuickQuery = (term: string) => {
    addRecentSearch(term);
    navigate(`/search?q=${encodeURIComponent(term)}`);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#000000]/80 backdrop-blur-sm pt-16 sm:pt-24 px-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Мэдээ хайх"
    >
      <div
        className="w-full max-w-2xl bg-[#111111] border border-[#242424] rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} className="flex items-center gap-3 px-4 py-3.5 border-b border-[#242424]">
          <Search className="w-4 h-4 text-[#2878FF] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Гарчиг, сэдэв, түлхүүр үг, эх сурвалж эсвэл зохиогчоор хайх..."
            className="w-full bg-transparent text-sm text-[#FFFFFF] placeholder-[#707070] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-xs text-[#A0A0A0] hover:text-[#FFFFFF] px-1.5 py-1 whitespace-nowrap shrink-0"
            >
              Цэвэрлэх
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Хайлт хаах"
            className="p-1.5 text-[#A0A0A0] hover:text-[#FFFFFF] rounded-md transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </form>

        <div className="max-h-[65vh] overflow-y-auto p-4 space-y-5">
          {!normalized ? (
            <>
              {recentSearches.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-medium text-[#A0A0A0] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      Сүүлийн хайлтууд
                    </span>
                    <button
                      type="button"
                      onClick={clearRecentSearches}
                      className="text-xs text-[#707070] hover:text-[#A0A0A0] transition-colors"
                    >
                      Арилгах
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handleQuickQuery(item)}
                        className="px-3 py-1.5 text-xs bg-[#161616] hover:bg-[#242424] text-[#FFFFFF] rounded-md transition-colors whitespace-nowrap"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <span className="text-xs font-medium text-[#A0A0A0] flex items-center gap-1.5 mb-2.5">
                  <TrendingUp className="w-3.5 h-3.5 text-[#2878FF]" />
                  Түгээмэл хайлтууд
                </span>
                <div className="flex flex-wrap gap-2">
                  {TRENDING_QUERIES.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => handleQuickQuery(item)}
                      className="px-3 py-1.5 text-xs bg-[#0A0A0A] border border-[#242424] hover:border-[#2878FF] text-[#A0A0A0] hover:text-[#FFFFFF] rounded-md transition-colors whitespace-nowrap"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              {matchedArticles.length === 0 && matchedTopics.length === 0 && matchedSources.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-[#A0A0A0]">“{query}” илэрц олдсонгүй.</p>
                  <button
                    type="button"
                    onClick={handleSubmit}
                    className="mt-3 text-xs text-[#2878FF] hover:text-[#4690FF] font-medium"
                  >
                    Дэлгэрэнгүй хайлтын хуудсаар шалгах
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {matchedTopics.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-[#707070] mb-2">Сэдвүүд</div>
                      <div className="space-y-1">
                        {matchedTopics.map((topic) => (
                          <button
                            key={topic.slug}
                            type="button"
                            onClick={() => {
                              navigate(`/topics/${topic.slug}`);
                              onClose();
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-[#161616] text-left transition-colors"
                          >
                            <span className="text-sm text-[#FFFFFF] font-medium">{topic.title}</span>
                            <span className="text-xs text-[#A0A0A0] tabular-nums">
                              {topic.articleCount} нийтлэл
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {matchedSources.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-[#707070] mb-2">Эх сурвалжууд</div>
                      <div className="space-y-1">
                        {matchedSources.map((src) => (
                          <button
                            key={src.id}
                            type="button"
                            onClick={() => {
                              navigate(`/sources/${src.id}`);
                              onClose();
                            }}
                            className="w-full flex items-center justify-between px-3 py-2 rounded-md hover:bg-[#161616] text-left transition-colors"
                          >
                            <span className="text-sm text-[#FFFFFF] font-medium flex items-center gap-2">
                              <Building2 className="w-3.5 h-3.5 text-[#A0A0A0]" />
                              {src.name}
                            </span>
                            <span className="text-xs text-[#A0A0A0]">{src.country}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {matchedArticles.length > 0 && (
                    <div>
                      <div className="text-xs font-medium text-[#707070] mb-2">Нийтлэлүүд</div>
                      <div className="divide-y divide-[#242424]/70">
                        {matchedArticles.map((art) => (
                          <button
                            key={art.id}
                            type="button"
                            onClick={() => {
                              addRecentSearch(query);
                              navigate(`/article/${art.id}`);
                              onClose();
                            }}
                            className="w-full py-2.5 px-2 hover:bg-[#161616] rounded-md text-left transition-colors block"
                          >
                            <div className="text-xs text-[#A0A0A0] mb-1">
                              {getCategoryLabel(art.category)} · {art.sourceName} · {formatRelativeTimeMn(art.publishedAt)}
                            </div>
                            <div className="text-sm font-medium text-[#FFFFFF] line-clamp-1">{art.title}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-[#242424] flex justify-end">
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] hover:text-[#4690FF] transition-colors"
                >
                  Бүх илэрцийг харах <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
