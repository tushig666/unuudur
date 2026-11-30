import React, { useMemo, useState } from 'react';
import { Check, Pencil, RotateCcw, TrendingUp, X } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useNewsStore } from '../context/NewsStoreContext';
import { Article } from '../types';
import {
  formatNumber,
  getCategoryLabel,
  getDisplayedCommentsCount,
  getDisplayedLikes,
  getDisplayedViews,
  getRealCommentsCount,
} from '../utils/format';

export const AdminOverview: React.FC<{ detailed?: boolean }> = ({ detailed = false }) => {
  const {
    adminArticles,
    adminComments,
    adminTotalSiteViews,
    adminAnalytics,
    topics,
    updateArticleMetricsOverride,
  } = useNewsStore();

  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [editingMetricsId, setEditingMetricsId] = useState<string | null>(null);
  const [draftViewsOverride, setDraftViewsOverride] = useState<string>('');
  const [draftLikesOverride, setDraftLikesOverride] = useState<string>('');
  const [draftCommentsOverride, setDraftCommentsOverride] = useState<string>('');
  const [savingRow, setSavingRow] = useState(false);

  const totalRealLikes = useMemo(
    () => adminArticles.reduce((sum, a) => sum + a.likes, 0),
    [adminArticles]
  );

  const totalDisplayedViews = useMemo(
    () => adminArticles.reduce((sum, a) => sum + getDisplayedViews(a), 0),
    [adminArticles]
  );

  const totalRealComments = useMemo(
    () => adminComments.reduce((sum, c) => sum + 1 + c.replies.length, 0),
    [adminComments]
  );

  const dailyTraffic = adminAnalytics?.dailyTraffic ?? [];
  const weeklyTraffic = adminAnalytics?.weeklyTraffic ?? [];
  const monthlyTraffic = adminAnalytics?.monthlyTraffic ?? [];

  const todayViewsEstimate =
    (dailyTraffic[dailyTraffic.length - 1]?.views ?? 28400) + (adminTotalSiteViews % 1000);
  const weekViewsEstimate =
    (weeklyTraffic[weeklyTraffic.length - 1]?.views ?? 141700) + (adminTotalSiteViews % 2500);

  const chartData =
    period === 'daily'
      ? dailyTraffic
      : period === 'weekly'
        ? weeklyTraffic
        : monthlyTraffic;

  const topViewed = useMemo(
    () => [...adminArticles].sort((a, b) => getDisplayedViews(b) - getDisplayedViews(a)).slice(0, 5),
    [adminArticles]
  );

  const topLiked = useMemo(
    () => [...adminArticles].sort((a, b) => getDisplayedLikes(b) - getDisplayedLikes(a)).slice(0, 5),
    [adminArticles]
  );

  const topCommented = useMemo(() => {
    return [...adminArticles]
      .map((a) => ({
        article: a,
        count: getDisplayedCommentsCount(a, adminComments),
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [adminArticles, adminComments]);

  const openInlineEdit = (art: Article) => {
    setEditingMetricsId(art.id);
    setDraftViewsOverride(
      typeof art.displayViewsOverride === 'number' ? String(art.displayViewsOverride) : ''
    );
    setDraftLikesOverride(
      typeof art.displayLikesOverride === 'number' ? String(art.displayLikesOverride) : ''
    );
    setDraftCommentsOverride(
      typeof art.displayCommentsOverride === 'number' ? String(art.displayCommentsOverride) : ''
    );
  };

  const handleSaveRow = async (articleId: string) => {
    if (savingRow) return;
    setSavingRow(true);
    const parseVal = (raw: string): number | null => {
      if (raw.trim() === '') return null;
      const n = Math.floor(Number(raw));
      return Number.isFinite(n) && n >= 0 ? n : null;
    };
    const ok = await updateArticleMetricsOverride(articleId, {
      displayViewsOverride: parseVal(draftViewsOverride),
      displayLikesOverride: parseVal(draftLikesOverride),
      displayCommentsOverride: parseVal(draftCommentsOverride),
    });
    setSavingRow(false);
    if (ok) {
      setEditingMetricsId(null);
    }
  };

  const handleClearOverrides = async (articleId: string) => {
    await updateArticleMetricsOverride(articleId, {
      displayViewsOverride: null,
      displayLikesOverride: null,
      displayCommentsOverride: null,
    });
    if (editingMetricsId === articleId) {
      setDraftViewsOverride('');
      setDraftLikesOverride('');
      setDraftCommentsOverride('');
      setEditingMetricsId(null);
    }
  };

  const kpis = [
    {
      label: 'Бодит нийт үзэлт',
      value: formatNumber(adminTotalSiteViews),
      badge: 'REAL DATA',
    },
    {
      label: 'Олон нийтэд харагдах үзэлт',
      value: formatNumber(totalDisplayedViews),
      badge: 'DISPLAYED',
    },
    {
      label: 'Өнөөдрийн хандалт (Тооцоо)',
      value: formatNumber(todayViewsEstimate),
      badge: 'DEMO BENCHMARK',
    },
    {
      label: '7 хоногийн хандалт (Тооцоо)',
      value: formatNumber(weekViewsEstimate),
      badge: 'DEMO BENCHMARK',
    },
    {
      label: 'Бодит лайк / Сэтгэгдэл',
      value: `${formatNumber(totalRealLikes)} / ${formatNumber(totalRealComments)}`,
      badge: 'REAL DATA',
    },
    {
      label: 'Нийт нийтлэл',
      value: formatNumber(adminArticles.length),
      badge: 'DATABASE',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-[#111111] border border-[#242424] rounded-xl p-5 flex items-center justify-between"
          >
            <div className="space-y-1">
              <div className="text-xs text-[#A0A0A0]">{kpi.label}</div>
              <div className="text-2xl font-mono font-bold text-[#FFFFFF] tabular-nums">
                {kpi.value}
              </div>
            </div>
            <span className="text-[10px] font-mono text-[#2878FF] px-2 py-0.5 bg-[#0A0A0A] border border-[#242424] rounded">
              {kpi.badge}
            </span>
          </div>
        ))}
      </div>

      {/* Preserved Synthetic/Demo Traffic Dynamics Chart */}
      <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-[#FFFFFF]">
              Хандалтын динамик (DEMO BENCHMARK DATA)
            </h2>
            <p className="text-xs text-[#A0A0A0] mt-0.5">
              Өдөр, долоо хоног, сарын үзэлт болон сессийн тооцоолол — Зөвхөн Админ аналитик хэсэгт
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-[#0A0A0A] border border-[#242424] rounded-lg self-start">
            {(
              [
                { key: 'daily', label: 'Өдрөөр' },
                { key: 'weekly', label: '7 хоногоор' },
                { key: 'monthly', label: 'Сараар' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setPeriod(tab.key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                  period === tab.key
                    ? 'bg-[#2878FF] text-white'
                    : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="adminViewsGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2878FF" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#2878FF" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#242424" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" stroke="#707070" fontSize={11} tickLine={false} />
              <YAxis stroke="#707070" fontSize={11} tickLine={false} width={54} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#161616',
                  borderColor: '#242424',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#FFFFFF',
                }}
              />
              <Area
                type="monotone"
                dataKey="views"
                name="Үзэлт"
                stroke="#2878FF"
                strokeWidth={2}
                fill="url(#adminViewsGrad)"
              />
              <Area
                type="monotone"
                dataKey="sessions"
                name="Сесси (Тооцоо)"
                stroke="#A0A0A0"
                strokeWidth={1.5}
                fill="transparent"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Top Articles Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#FFFFFF]">Их уншсан нийтлэл (Харагдах)</h3>
          <div className="space-y-3">
            {topViewed.map((a, idx) => (
              <div key={a.id} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-[#A0A0A0] line-clamp-2">
                  <strong className="font-mono text-[#2878FF] mr-1.5">{idx + 1}.</strong>
                  {a.title}
                </span>
                <span className="font-mono text-[#FFFFFF] shrink-0 tabular-nums">
                  {formatNumber(getDisplayedViews(a))}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#FFFFFF]">Их таалагдсан (Харагдах)</h3>
          <div className="space-y-3">
            {topLiked.map((a, idx) => (
              <div key={a.id} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-[#A0A0A0] line-clamp-2">
                  <strong className="font-mono text-[#2878FF] mr-1.5">{idx + 1}.</strong>
                  {a.title}
                </span>
                <span className="font-mono text-[#FFFFFF] shrink-0 tabular-nums">
                  {formatNumber(getDisplayedLikes(a))}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#FFFFFF]">Их сэтгэгдэлтэй (Харагдах)</h3>
          <div className="space-y-3">
            {topCommented.map(({ article, count }, idx) => (
              <div key={article.id} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-[#A0A0A0] line-clamp-2">
                  <strong className="font-mono text-[#2878FF] mr-1.5">{idx + 1}.</strong>
                  {article.title}
                </span>
                <span className="font-mono text-[#FFFFFF] shrink-0 tabular-nums">
                  {formatNumber(count)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Private News Trends Analytics & Real vs Display Override Management (/admin/analytics) */}
      {detailed && (
        <>
          {/* Moved News Trends / Мэдээний хандлага Analytics */}
          <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-[#FFFFFF]">
                Мэдээний хандлага ба Сэдвийн өсөлт (Private News Trends Analytics)
              </h3>
              <p className="text-xs text-[#A0A0A0] mt-0.5">
                Сүүлийн 7 хоногийн хэвлэл мэдээллийн дурдагдах давтамж болон өсөлтийн хурд (Зөвхөн Админ)
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {topics.map((topic) => (
                <div
                  key={topic.slug}
                  className="bg-[#0A0A0A] border border-[#242424] rounded-xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="text-[#A0A0A0]">{getCategoryLabel(topic.category)}</span>
                    <span className="inline-flex items-center gap-1 text-[#2878FF] font-mono font-semibold">
                      <TrendingUp className="w-3.5 h-3.5" />+{topic.growthPercent}%
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#FFFFFF]">{topic.title}</div>
                  <div className="h-20 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={topic.trendSeries}>
                        <Area
                          type="monotone"
                          dataKey="mentions"
                          stroke="#2878FF"
                          strokeWidth={1.75}
                          fill="#2878FF"
                          fillOpacity={0.15}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Views Comparison Bar Chart */}
          <div className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-6 space-y-4">
            <h3 className="text-sm font-bold text-[#FFFFFF]">
              Шилдэг нийтлэлүүдийн бодит ба харагдах үзэлтийн харьцуулалт
            </h3>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topViewed.map((a) => ({
                    name: a.title.slice(0, 20) + '...',
                    realViews: a.views,
                    displayedViews: getDisplayedViews(a),
                  }))}
                >
                  <CartesianGrid stroke="#242424" strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" stroke="#707070" fontSize={10} tickLine={false} />
                  <YAxis stroke="#707070" fontSize={11} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#161616',
                      borderColor: '#242424',
                      borderRadius: '8px',
                      fontSize: '12px',
                      color: '#FFFFFF',
                    }}
                  />
                  <Bar dataKey="realViews" name="Бодит үзэлт" fill="#707070" radius={[4, 4, 0, 0]} />
                  <Bar
                    dataKey="displayedViews"
                    name="Харагдах үзэлт"
                    fill="#2878FF"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Side-by-Side Real vs Display Override Table */}
          <div className="bg-[#111111] border border-[#242424] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#242424] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#FFFFFF]">
                  Бодит өгөгдөл ба Харагдах тооны удирдлага (Real vs Display Override)
                </h3>
                <p className="text-xs text-[#A0A0A0] mt-0.5">
                  Нийтлэл бүрийн бодит статистикийг хөндөхгүйгээр олон нийтэд харагдах тоог засах эсвэл цэвэрлэнэ үү.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#0A0A0A] border-b border-[#242424] text-[#A0A0A0]">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Нийтлэл</th>
                    <th className="py-3 px-4 font-semibold text-right">Үзэлт (Бодит / Override)</th>
                    <th className="py-3 px-4 font-semibold text-right">Лайк (Бодит / Override)</th>
                    <th className="py-3 px-4 font-semibold text-right">Сэтгэгдэл (Бодит / Override)</th>
                    <th className="py-3 px-4 font-semibold text-right">Үйлдэл</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242424]">
                  {adminArticles.map((art) => {
                    const isRowEditing = editingMetricsId === art.id;
                    const realComments = getRealCommentsCount(art.id, adminComments);
                    const hasAnyOverride =
                      typeof art.displayViewsOverride === 'number' ||
                      typeof art.displayLikesOverride === 'number' ||
                      typeof art.displayCommentsOverride === 'number';

                    return (
                      <tr key={art.id} className="hover:bg-[#161616]/60">
                        <td className="py-3 px-4 max-w-xs">
                          <div className="font-semibold text-[#FFFFFF] line-clamp-1">
                            {art.title}
                          </div>
                          <div className="text-[11px] text-[#707070]">
                            {getCategoryLabel(art.category)} · {art.status}
                          </div>
                        </td>

                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {isRowEditing ? (
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <span className="text-[#A0A0A0]">{formatNumber(art.views)} /</span>
                              <input
                                type="number"
                                min={0}
                                placeholder="Бодит"
                                value={draftViewsOverride}
                                onChange={(e) => setDraftViewsOverride(e.target.value)}
                                className="w-24 px-2 py-1 text-right bg-[#0A0A0A] border border-[#2878FF] rounded text-[#FFFFFF]"
                              />
                            </div>
                          ) : (
                            <>
                              <span className="text-[#A0A0A0]">{formatNumber(art.views)}</span>
                              <span className="text-[#707070] mx-1">/</span>
                              <span
                                className={
                                  typeof art.displayViewsOverride === 'number'
                                    ? 'text-[#2878FF] font-semibold'
                                    : 'text-[#707070]'
                                }
                              >
                                {typeof art.displayViewsOverride === 'number'
                                  ? formatNumber(art.displayViewsOverride)
                                  : 'Автомат'}
                              </span>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {isRowEditing ? (
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <span className="text-[#A0A0A0]">{formatNumber(art.likes)} /</span>
                              <input
                                type="number"
                                min={0}
                                placeholder="Бодит"
                                value={draftLikesOverride}
                                onChange={(e) => setDraftLikesOverride(e.target.value)}
                                className="w-20 px-2 py-1 text-right bg-[#0A0A0A] border border-[#2878FF] rounded text-[#FFFFFF]"
                              />
                            </div>
                          ) : (
                            <>
                              <span className="text-[#A0A0A0]">{formatNumber(art.likes)}</span>
                              <span className="text-[#707070] mx-1">/</span>
                              <span
                                className={
                                  typeof art.displayLikesOverride === 'number'
                                    ? 'text-[#2878FF] font-semibold'
                                    : 'text-[#707070]'
                                }
                              >
                                {typeof art.displayLikesOverride === 'number'
                                  ? formatNumber(art.displayLikesOverride)
                                  : 'Автомат'}
                              </span>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                          {isRowEditing ? (
                            <div className="inline-flex items-center gap-1.5 justify-end">
                              <span className="text-[#A0A0A0]">{formatNumber(realComments)} /</span>
                              <input
                                type="number"
                                min={0}
                                placeholder="Бодит"
                                value={draftCommentsOverride}
                                onChange={(e) => setDraftCommentsOverride(e.target.value)}
                                className="w-20 px-2 py-1 text-right bg-[#0A0A0A] border border-[#2878FF] rounded text-[#FFFFFF]"
                              />
                            </div>
                          ) : (
                            <>
                              <span className="text-[#A0A0A0]">{formatNumber(realComments)}</span>
                              <span className="text-[#707070] mx-1">/</span>
                              <span
                                className={
                                  typeof art.displayCommentsOverride === 'number'
                                    ? 'text-[#2878FF] font-semibold'
                                    : 'text-[#707070]'
                                }
                              >
                                {typeof art.displayCommentsOverride === 'number'
                                  ? formatNumber(art.displayCommentsOverride)
                                  : 'Автомат'}
                              </span>
                            </>
                          )}
                        </td>

                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {isRowEditing ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={savingRow}
                                onClick={() => void handleSaveRow(art.id)}
                                className="p-1.5 rounded bg-[#2878FF] text-white hover:bg-[#4690FF]"
                                aria-label="Хадгалах"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingMetricsId(null)}
                                className="p-1.5 rounded bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]"
                                aria-label="Болих"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openInlineEdit(art)}
                                className="p-1.5 rounded bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF]"
                                title="Харагдах тоо засах"
                                aria-label="Засах"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {hasAnyOverride && (
                                <button
                                  type="button"
                                  onClick={() => void handleClearOverrides(art.id)}
                                  className="p-1.5 rounded bg-[#0A0A0A] border border-[#242424] text-[#A0A0A0] hover:text-[#EF4444]"
                                  title="Override цэвэрлэх (Бодит руу буцаах)"
                                  aria-label="Цэвэрлэх"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
