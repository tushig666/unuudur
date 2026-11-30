import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Info } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNewsStore } from '../context/NewsStoreContext';
import { CoverageDistributionBar } from '../components/charts/CoverageDistributionBar';
import { PoliticalSpectrum } from '../components/charts/PoliticalSpectrum';
import {
  formatRelativeTimeMn,
  getCategoryLabel,
  getLeanDisplay,
} from '../utils/format';

export const ComparePage: React.FC = () => {
  const { eventId } = useParams<{ eventId?: string }>();
  const [searchParams] = useSearchParams();
  const highlightedSourceParam = searchParams.get('source');
  const { coverageEvents, sources } = useNewsStore();
  const [selectedId, setSelectedId] = useState<string>(
    eventId ?? coverageEvents[0]?.id ?? ''
  );

  useEffect(() => {
    if (eventId && coverageEvents.some((e) => e.id === eventId)) {
      setSelectedId(eventId);
    } else if (!selectedId && coverageEvents[0]) {
      setSelectedId(coverageEvents[0].id);
    }
  }, [eventId, coverageEvents, selectedId]);

  const currentEvent =
    coverageEvents.find((e) => e.id === selectedId) ?? coverageEvents[0];

  if (!currentEvent) {
    return (
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-20 text-center text-sm text-[#A0A0A0]">
        Харьцуулах үйл явдал одоогоор бүртгэгдээгүй байна.
      </div>
    );
  }

  const pieData = [
    { name: 'Зүүн (Жишээ)', value: currentEvent.distribution.left, color: '#707070' },
    { name: 'Төв (Жишээ)', value: currentEvent.distribution.center, color: '#FFFFFF' },
    { name: 'Баруун (Жишээ)', value: currentEvent.distribution.right, color: '#2878FF' },
  ];

  const eventSourceIds = currentEvent.coverages.map((c) => c.sourceId);

  return (
    <div className="max-w-[1360px] mx-auto px-4 sm:px-6 pt-8 space-y-10">
      {/* Header */}
      <div className="border-b border-[#242424] pb-6 space-y-2.5">
        <div className="text-xs font-semibold text-[#2878FF]">
          Олон эх сурвалжийн харьцуулалт
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
          НЭГ ҮЙЛ ЯВДАЛ — ОЛОН ӨНЦӨГ
        </h1>
        <p className="text-sm text-[#A0A0A0] max-w-3xl leading-relaxed">
          Нэг үйл явдлыг дотоод болон олон улсын хэвлэл мэдээллийн байгууллагууд хэрхэн өөр гарчиг, агуулга, өнцгөөр хүргэж буйг харьцуулан шинжилнэ.
        </p>
      </div>

      {/* Event Selector */}
      <div className="space-y-2.5">
        <div className="text-xs font-semibold text-[#A0A0A0]">Үйл явдал сонгох</div>
        <div className="flex flex-wrap gap-2">
          {coverageEvents.map((ev) => {
            const active = ev.id === currentEvent.id;
            return (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedId(ev.id)}
                className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors text-left ${
                  active
                    ? 'bg-[#2878FF] border-[#2878FF] text-white'
                    : 'bg-[#111111] border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]'
                }`}
              >
                {ev.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Event Summary & Coverage Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-[#111111] border border-[#242424] rounded-xl p-6 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-[#A0A0A0]">
              <span className="text-[#2878FF] font-semibold">
                {getCategoryLabel(currentEvent.category)}
              </span>
              <span aria-hidden="true">·</span>
              <span>Шинэчилсэн: {formatRelativeTimeMn(currentEvent.updatedAt)}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF] leading-snug headline-balance">
              {currentEvent.title}
            </h2>
            <p className="text-sm text-[#A0A0A0] leading-relaxed">{currentEvent.summary}</p>
          </div>

          <div className="grid grid-cols-2 gap-4 py-4 border-y border-[#242424] tabular-nums">
            <div>
              <div className="text-xs text-[#707070]">Нийт нийтлэл</div>
              <div className="text-2xl font-mono font-bold text-[#FFFFFF]">
                {currentEvent.totalArticles}
              </div>
            </div>
            <div>
              <div className="text-xs text-[#707070]">Эх сурвалжийн тоо</div>
              <div className="text-2xl font-mono font-bold text-[#2878FF]">
                {currentEvent.publicationCount}
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <CoverageDistributionBar
              left={currentEvent.distribution.left}
              center={currentEvent.distribution.center}
              right={currentEvent.distribution.right}
            />
            <Link
              to={`/article/${currentEvent.primaryArticleId}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] hover:text-[#4690FF]"
            >
              ӨНӨӨДӨР. үндсэн нийтлэлийг унших <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Coverage Share Pie + Timeline Bar Chart */}
        <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#FFFFFF]">
                Хамрах хүрээний эзлэх хувь (Жишээ)
              </h3>
              <p className="text-xs text-[#A0A0A0] mt-0.5">
                Редакцийн өнцгийн бүлгээр хуваагдсан жишээ харьцаа
              </p>
            </div>
            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={76}
                    paddingAngle={3}
                  >
                    {pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} stroke="#111111" />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value) => `${value ?? 0}%`}
                    contentStyle={{
                      backgroundColor: '#161616',
                      borderColor: '#242424',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#FFFFFF',
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs tabular-nums pt-2 border-t border-[#242424]">
              {pieData.map((p) => (
                <div key={p.name}>
                  <div className="text-[#A0A0A0] text-[11px]">{p.name.split(' ')[0]}</div>
                  <div className="font-mono font-bold text-[#FFFFFF]">{p.value}%</div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 flex flex-col justify-between">
            <div>
              <h3 className="text-sm font-bold text-[#FFFFFF]">Нийтлэлийн цагийн хуваарь</h3>
              <p className="text-xs text-[#A0A0A0] mt-0.5">
                Дотоод ба олон улсын эх сурвалжуудын нийтлэл гарсан цаг
              </p>
            </div>
            <div className="h-56 w-full pt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={currentEvent.timeline}>
                  <CartesianGrid stroke="#242424" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="time" stroke="#707070" fontSize={11} tickLine={false} />
                  <YAxis stroke="#707070" fontSize={11} tickLine={false} width={24} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#161616',
                      borderColor: '#242424',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#FFFFFF',
                    }}
                  />
                  <Bar
                    dataKey="mongolianOutlets"
                    name="Монгол хэвлэл"
                    fill="#2878FF"
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar
                    dataKey="internationalOutlets"
                    name="Олон улсын хэвлэл"
                    fill="#FFFFFF"
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Political Perspective Spectrum */}
      <PoliticalSpectrum sources={sources} highlightedSourceIds={eventSourceIds} />

      {/* Side-by-Side Headlines & Summaries */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-lg sm:text-xl font-extrabold text-[#FFFFFF]">
            ЭХ СУРВАЛЖ БҮРИЙН ГАРЧИГ БА ХУРААНГУЙ
          </h2>
          <span className="inline-flex items-center gap-1.5 text-xs text-[#A0A0A0]">
            <Info className="w-3.5 h-3.5 text-[#2878FF]" />
            Жишээ үнэлгээ — Харьцуулалтын загвар
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentEvent.coverages.map((cov) => {
            const src = sources.find((s) => s.id === cov.sourceId);
            const isHighlighted = highlightedSourceParam === cov.sourceId;
            return (
              <div
                key={cov.sourceId}
                className={`bg-[#111111] rounded-xl p-5 flex flex-col justify-between gap-4 border transition-colors ${
                  isHighlighted
                    ? 'border-[#2878FF] ring-1 ring-[#2878FF]/40'
                    : 'border-[#242424]'
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/sources/${cov.sourceId}`}
                        className="font-bold text-[#FFFFFF] hover:text-[#2878FF] transition-colors"
                      >
                        {src?.name ?? cov.sourceId}
                      </Link>
                      <span aria-hidden="true" className="text-[#707070]">·</span>
                      <span className="text-[#A0A0A0]">{src?.country}</span>
                    </div>
                    <span className="font-mono text-[#707070] tabular-nums">
                      {formatRelativeTimeMn(cov.publishedAt)}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-[#FFFFFF] leading-snug">
                    {cov.headline}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#A0A0A0] leading-relaxed">
                    {cov.summary}
                  </p>
                </div>

                <div className="pt-3 border-t border-[#242424] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-3 text-[#A0A0A0] tabular-nums">
                    {src && (
                      <>
                        <span className="text-[#4690FF]">{getLeanDisplay(src.lean)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">
                          Баримт (Жишээ): {src.factualityDemoScore}/100
                        </span>
                      </>
                    )}
                  </div>
                  <a
                    href={cov.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#2878FF] hover:text-[#4690FF] font-medium"
                  >
                    Эх хуудас <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
