import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, EyeOff, Info } from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useNewsStore } from '../context/NewsStoreContext';
import { CategorySlug } from '../types';
import { formatRelativeTimeMn, getCategoryLabel } from '../utils/format';

const BLINDSPOT_FILTERS: { slug: 'all' | CategorySlug; label: string }[] = [
  { slug: 'all', label: 'Бүгд' },
  { slug: 'politics', label: 'Улс төр' },
  { slug: 'economy', label: 'Эдийн засаг' },
  { slug: 'society', label: 'Нийгэм' },
  { slug: 'world', label: 'Дэлхий' },
  { slug: 'science', label: 'Шинжлэх ухаан' },
  { slug: 'technology', label: 'Технологи' },
];

export const BlindspotPage: React.FC = () => {
  const { blindspots } = useNewsStore();
  const [filter, setFilter] = useState<'all' | CategorySlug>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return blindspots;
    return blindspots.filter((b) => b.category === filter);
  }, [blindspots, filter]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-8">
      <div className="border-b border-[#242424] pb-6 space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2878FF]">
          <EyeOff className="w-3.5 h-3.5" />
          Хамрах хүрээний шинжилгээ
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
          МЭДЭЭЛЛИЙН СОХОР ЦЭГ
        </h1>
        <p className="text-sm sm:text-base text-[#A0A0A0] max-w-3xl leading-relaxed">
          Зарим үйл явдал хэвлэл мэдээллийн байгууллагуудын анхааралд өөр өөр түвшинд хүрдэг. Бид хамрах хүрээний ялгааг харуулна.
        </p>
      </div>

      {/* Category Filters */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {BLINDSPOT_FILTERS.map((f) => (
          <button
            key={f.slug}
            type="button"
            onClick={() => setFilter(f.slug)}
            className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              filter === f.slug
                ? 'bg-[#2878FF] border-[#2878FF] text-white'
                : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Notice */}
      <div className="bg-[#0A0A0A] border border-[#242424] rounded-xl p-4 flex items-start gap-3 text-xs text-[#A0A0A0]">
        <Info className="w-4 h-4 text-[#2878FF] shrink-0 mt-0.5" />
        <span>
          Прототипийн жишээ өгөгдөл: Энд харуулсан хамрах хүрээний хувь нь манай жишээ өгөгдлийн сан дахь {blindspots[0]?.totalTrackedOutlets ?? 14} бүртгэлтэй эх сурвалжийн харьцуулалт дээр суурилсан болно.
        </span>
      </div>

      {/* Blindspot Cards */}
      {filtered.length === 0 ? (
        <div className="py-16 text-center bg-[#111111] border border-[#242424] rounded-xl space-y-2">
          <p className="text-sm text-[#A0A0A0]">
            Сонгосон ангилалд сохор цэгийн үйл явдал олдсонгүй.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="text-xs text-[#2878FF] hover:underline"
          >
            Бүх ангиллыг харах
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#A0A0A0] tabular-nums">
                  <span className="text-[#2878FF] font-semibold">
                    {getCategoryLabel(item.category)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.blindspotLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.publishedWindow}</span>
                </div>

                <Link to={`/article/${item.primaryArticleId}`} className="block group">
                  <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug headline-balance">
                    {item.title}
                  </h2>
                </Link>

                <p className="text-sm text-[#A0A0A0] leading-relaxed">{item.summary}</p>

                {/* Coverage Distribution Bar */}
                <div className="bg-[#0A0A0A] border border-[#242424] rounded-lg p-4 space-y-2.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#A0A0A0]">
                      Нийт хяналттай эх сурвалжаас хамрагдсан хувь
                    </span>
                    <span className="font-mono font-bold text-[#FFFFFF]">
                      {item.publicationCount} / {item.totalTrackedOutlets} ({item.coverageSharePercent}%)
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#161616] rounded-sm overflow-hidden flex">
                    <div
                      style={{ width: `${item.coverageSharePercent}%` }}
                      className="h-full bg-[#2878FF]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-[#A0A0A0] tabular-nums">
                    <span>Монгол хэвлэл: {item.distribution.mongolian}%</span>
                    <span>Олон улсын хэвлэл: {item.distribution.international}%</span>
                    <span>Бие даасан редакци: {item.distribution.independent}%</span>
                  </div>
                </div>

                <Link
                  to={`/article/${item.primaryArticleId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] hover:text-[#4690FF]"
                >
                  Дэлгэрэнгүй нийтлэл унших <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              <div className="lg:col-span-5 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-[#242424] pt-5 lg:pt-0 lg:pl-6">
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-[#A0A0A0]">
                    Энэ үйл явдлыг мэдээлсэн эх сурвалжууд
                  </h3>
                  <div className="space-y-2.5">
                    {item.relatedArticles.map((rel, i) => (
                      <div
                        key={i}
                        className="bg-[#0A0A0A] border border-[#242424] rounded-lg p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between text-[11px] text-[#A0A0A0]">
                          <Link
                            to={`/sources/${rel.sourceId}`}
                            className="font-semibold text-[#FFFFFF] hover:text-[#2878FF]"
                          >
                            {rel.sourceName}
                          </Link>
                          <span className="tabular-nums">
                            {formatRelativeTimeMn(rel.publishedAt)}
                          </span>
                        </div>
                        <div className="text-xs font-medium text-[#FFFFFF] leading-snug">
                          {rel.headline}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] text-[#707070]">Нийтлэлийн цагийн хуваарь</div>
                  <div className="h-24 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={item.timeline}>
                        <XAxis dataKey="time" stroke="#707070" fontSize={10} tickLine={false} />
                        <YAxis hide />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: '#161616',
                            borderColor: '#242424',
                            borderRadius: '8px',
                            fontSize: '11px',
                            color: '#FFFFFF',
                          }}
                        />
                        <Bar
                          dataKey="count"
                          name="Нийтлэл"
                          fill="#2878FF"
                          radius={[3, 3, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
