import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, CheckCircle2, Mail, MessageSquare } from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import {
  formatFullDateHeadingMn,
  formatNumber,
  formatRelativeTimeMn,
  getDisplayedCommentsCount,
  getDisplayedViews,
} from '../utils/format';

export const DigestPage: React.FC = () => {
  const { digestItems, topics, publishedArticles, comments, showToast } = useNewsStore();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [subscribedDemo, setSubscribedDemo] = useState(false);

  const mostDiscussed = [...publishedArticles]
    .map((a) => ({
      article: a,
      count: getDisplayedCommentsCount(a, comments),
    }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 3);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmed)) {
      setEmailError('Хүчинтэй имэйл хаяг оруулна уу (жишээ: ner@domain.mn).');
      return;
    }
    setEmailError('');
    setSubscribedDemo(true);
    showToast('Өдрийн тоймын бүртгэл амжилттай баталгаажлаа.', 'success');
  };

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 pt-8 space-y-12">
      {/* Header */}
      <header className="border-b border-[#242424] pb-6 space-y-3">
        <div className="flex items-center gap-2 text-xs font-mono text-[#2878FF]">
          <Calendar className="w-3.5 h-3.5" />
          {formatFullDateHeadingMn()}
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#FFFFFF] tracking-tight">
          ӨДРИЙН ТОЙМ
        </h1>
        <p className="text-sm sm:text-base text-[#A0A0A0] max-w-2xl leading-relaxed">
          Өнөөдрийн дотоод болон олон улсын гол үйл явдал, эдийн засаг, технологийн мэдээллийг 5 минутад багтаасан редакцийн цогц хураангуй.
        </p>
      </header>

      {/* Editorial Briefing Timeline */}
      <section className="space-y-4">
        {digestItems.map((item) => (
          <article
            key={item.id}
            className="bg-[#111111] border border-[#242424] rounded-xl p-5 sm:p-7 flex flex-col md:flex-row gap-5 md:gap-8"
          >
            <div className="md:w-44 shrink-0 space-y-1">
              <div className="font-mono text-2xl font-extrabold text-[#2878FF] tabular-nums">
                0{item.order}
              </div>
              <div className="text-xs font-semibold text-[#FFFFFF]">{item.section}</div>
              <div className="text-[11px] text-[#707070] tabular-nums">
                {item.sourceCount} эх сурвалж · {formatRelativeTimeMn(item.publishedAt)}
              </div>
            </div>

            <div className="flex-1 space-y-3">
              <Link to={`/article/${item.articleId}`} className="block group">
                <h2 className="text-lg sm:text-xl font-bold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors leading-snug headline-balance">
                  {item.title}
                </h2>
              </Link>

              <p className="text-sm text-[#A0A0A0] leading-relaxed">{item.summary}</p>

              <div className="bg-[#0A0A0A] border border-[#242424] rounded-lg px-4 py-3 text-xs text-[#FFFFFF]/90">
                <span className="text-[#2878FF] font-semibold mr-2">Гол дүгнэлт:</span>
                {item.keyTakeaway}
              </div>

              <Link
                to={`/article/${item.articleId}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2878FF] hover:text-[#4690FF]"
              >
                Бүрэн нийтлэл унших <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </article>
        ))}
      </section>

      {/* Most Discussed & Key Topics */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#FFFFFF] tracking-wide">
            ӨНӨӨДӨР ИХ ХЭЛЭЛЦЭГДЭЖ БУЙ
          </h2>
          <div className="divide-y divide-[#242424]">
            {mostDiscussed.map(({ article, count }) => (
              <Link
                key={article.id}
                to={`/article/${article.id}#comments`}
                className="block py-3 first:pt-0 last:pb-0 group"
              >
                <div className="text-sm font-semibold text-[#FFFFFF] group-hover:text-[#4690FF] transition-colors line-clamp-2">
                  {article.title}
                </div>
                <div className="text-xs text-[#A0A0A0] mt-1 inline-flex items-center gap-3 tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="w-3.5 h-3.5 text-[#2878FF]" /> {formatNumber(count)} сэтгэгдэл
                  </span>
                  <span>{formatNumber(getDisplayedViews(article))} үзэлт</span>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="bg-[#111111] border border-[#242424] rounded-xl p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#FFFFFF] tracking-wide">
            ГОЛ СЭДВҮҮД
          </h2>
          <div className="divide-y divide-[#242424]">
            {topics.slice(0, 4).map((t) => (
              <Link
                key={t.slug}
                to={`/topics/${t.slug}`}
                className="flex items-center justify-between py-3 first:pt-0 last:pb-0 group"
              >
                <span className="text-sm font-semibold text-[#FFFFFF] group-hover:text-[#4690FF]">
                  {t.title}
                </span>
                <span className="text-xs font-mono text-[#A0A0A0] tabular-nums">
                  {t.articleCount} нийтлэл
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Optional Newsletter Preview */}
      <section className="bg-[#0A0A0A] border border-[#242424] rounded-2xl p-6 sm:p-8">
        <div className="max-w-xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#2878FF]">
            <Mail className="w-4 h-4" />
            Сонголтот цахим шуудангийн товхимол
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#FFFFFF]">
            Өглөө бүр Өдрийн тоймыг имэйлээр хүлээн авах
          </h2>
          <p className="text-xs sm:text-sm text-[#A0A0A0] leading-relaxed">
            Мэдээ уншихад бүртгэл шаардлагагүй. Харин өглөөний тоймыг цахим шуудангаар авахыг хүсвэл имэйл хаягаа бүртгүүлээрэй.
          </p>

          {subscribedDemo ? (
            <div className="p-4 rounded-xl bg-[#161616]/50 border border-[#2878FF]/50 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-[#2878FF] shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <div className="font-semibold text-[#FFFFFF]">
                  Бүртгэл баталгаажлаа ({email})
                </div>
                <div className="text-[#A0A0A0]">
                  Таны имэйл хаяг товхимолын жагсаалтад тэмдэглэгдлээ.
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubscribe} className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError('');
                  }}
                  placeholder="tanii.ner@domain.mn"
                  className="flex-1 px-4 py-2.5 text-sm bg-[#111111] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] placeholder-[#707070] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors whitespace-nowrap"
                >
                  Тойм захиалах
                </button>
              </div>
              {emailError && <p className="text-xs text-[#EF4444]">{emailError}</p>}
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
