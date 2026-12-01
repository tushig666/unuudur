import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Bell, Menu, Search, X, ChevronRight, SlidersHorizontal, ShieldAlert } from 'lucide-react';
import { BrandMark } from '../ui/BrandMark';
import { useNewsStore } from '../../context/NewsStoreContext';
import { CATEGORIES, formatRelativeTimeMn } from '../../utils/format';

interface HeaderProps {
  onOpenSearch: () => void;
}

const PRIMARY_NAV = [
  { to: '/', label: 'Нүүр', end: true },
  { to: '/category/mongolia', label: 'Монгол' },
  { to: '/category/world', label: 'Дэлхий' },
  { to: '/category/politics', label: 'Улс төр' },
  { to: '/category/economy', label: 'Эдийн засаг' },
  { to: '/category/technology', label: 'Технологи' },
  { to: '/category/society', label: 'Нийгэм' },
  { to: '/blindspot', label: 'Blindspot' },
];

export const Header: React.FC<HeaderProps> = ({ onOpenSearch }) => {
  const { publishedArticles } = useNewsStore();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const alertsRef = useRef<HTMLDivElement>(null);
  const location = useLocation();

  const breakingAlerts = publishedArticles.filter((a) => a.isBreaking).slice(0, 4);

  useEffect(() => {
    setMobileOpen(false);
    setAlertsOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#000000]/95 backdrop-blur-md border-b border-[#242424]">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* LEFT: Official Square Ө Brand Icon */}
          <div className="flex items-center shrink-0">
            <BrandMark variant="icon" size="md" className="sm:w-11 sm:h-11" />
          </div>

          {/* CENTER: Primary Desktop Navigation */}
          <nav
            aria-label="Үндсэн цэс"
            className="hidden lg:flex items-center gap-5 xl:gap-6 text-[13px] font-medium"
          >
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `relative py-5 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-[#FFFFFF]'
                      : 'text-[#A0A0A0] hover:text-[#FFFFFF]'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#2878FF]"
                      />
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* RIGHT: Search & Breaking Alerts (No Login / Signup) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Мэдээ хайх"
              className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#111111] hover:bg-[#161616] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] text-xs font-medium transition-colors whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-[#2878FF]" />
              <span className="hidden sm:inline">Хайлт</span>
              <span className="hidden xl:inline text-[11px] font-mono text-[#707070] pl-1">
                ⌘K
              </span>
            </button>

            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                aria-label="Шуурхай мэдэгдэл"
                aria-expanded={alertsOpen}
                className="relative inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#111111] hover:bg-[#161616] border border-[#242424] text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors shrink-0"
              >
                <Bell className="w-4 h-4" />
                {breakingAlerts.length > 0 && (
                  <span
                    aria-label="Шуурхай мэдээ бий"
                    className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#EF4444]"
                  />
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-[#111111] border border-[#242424] rounded-xl shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-[#242424] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#FFFFFF] flex items-center gap-2">
                      <ShieldAlert className="w-3.5 h-3.5 text-[#EF4444]" />
                      Шуурхай мэдээний тойм
                    </span>
                    <Link
                      to="/digest"
                      className="text-xs text-[#2878FF] hover:text-[#4690FF] font-medium"
                    >
                      Өдрийн тойм
                    </Link>
                  </div>
                  <div className="divide-y divide-[#242424]/70 max-h-80 overflow-y-auto">
                    {breakingAlerts.length === 0 ? (
                      <div className="px-4 py-6 text-center text-xs text-[#A0A0A0]">
                        Одоогоор шуурхай мэдээ алга.
                      </div>
                    ) : (
                      breakingAlerts.map((item) => (
                        <Link
                          key={item.id}
                          to={`/article/${item.id}`}
                          className="block px-4 py-3 hover:bg-[#161616] transition-colors"
                        >
                          <div className="text-[11px] text-[#A0A0A0] mb-1">
                            {item.sourceName} · {formatRelativeTimeMn(item.publishedAt)}
                          </div>
                          <div className="text-xs font-medium text-[#FFFFFF] leading-snug line-clamp-2">
                            {item.title}
                          </div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Цэс нээх"
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#111111] hover:bg-[#161616] border border-[#242424] text-[#FFFFFF] transition-colors shrink-0"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Desktop Secondary Editorial Strip */}
        <div className="hidden lg:block border-t border-[#242424]/70 bg-[#0A0A0A]">
          <div className="max-w-[1360px] mx-auto px-6 h-10 flex items-center justify-between text-xs">
            <div className="flex items-center gap-5 overflow-x-auto">
              <Link
                to="/compare"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Мэдээллийн хандлага
              </Link>
              <Link
                to="/sources"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Эх сурвалжууд
              </Link>
              <Link
                to="/digest"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Өдрийн тойм
              </Link>
              <Link
                to="/category/business"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Бизнес
              </Link>
              <Link
                to="/category/science"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Шинжлэх ухаан
              </Link>
              <Link
                to="/category/sports"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Спорт
              </Link>
              <Link
                to="/category/culture"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                Урлаг, соёл
              </Link>
              <Link
                to="/category/hov-jiv"
                className="text-[#A0A0A0] hover:text-[#FFFFFF] transition-colors whitespace-nowrap shrink-0"
              >
                ХОВ ЖИВ
              </Link>
            </div>
            <Link
              to="/for-you"
              className="inline-flex items-center gap-1.5 text-[#2878FF] hover:text-[#4690FF] font-medium whitespace-nowrap shrink-0 pl-4"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Таны сонирхол
            </Link>
          </div>
        </div>
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 top-14 z-40 bg-[#000000] overflow-y-auto lg:hidden border-t border-[#242424]">
          <div className="px-4 py-5 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#242424]">
              <BrandMark variant="wordmark" size="sm" />
              <span className="text-[11px] text-[#707070]">Мэдээллийг олон өнцгөөс</span>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#707070] mb-3">Үндсэн цэс</div>
              <div className="grid grid-cols-2 gap-2">
                {PRIMARY_NAV.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `px-3.5 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                        isActive
                          ? 'bg-[#161616] border-[#2878FF]/50 text-[#FFFFFF]'
                          : 'bg-[#111111] border-[#242424] text-[#A0A0A0]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#707070] mb-3">Олон өнцөг ба булан</div>
              <div className="space-y-1.5">
                {[
                  { to: '/compare', label: 'Нэг үйл явдал — Олон өнцөг (Харьцуулалт)' },
                  { to: '/blindspot', label: 'Мэдээллийн сохор цэг (Blindspot)' },
                  { to: '/sources', label: 'Эх сурвалжийн лавлах ба найдвартай байдал' },
                  { to: '/digest', label: 'Өдрийн тойм' },
                  { to: '/for-you', label: 'Таны сонирхол (Бүртгэлгүй)' },
                ].map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="flex items-center justify-between px-3.5 py-3 rounded-lg bg-[#111111] border border-[#242424] text-sm text-[#FFFFFF]"
                  >
                    <span>{link.label}</span>
                    <ChevronRight className="w-4 h-4 text-[#707070]" />
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-[#707070] mb-3">Бүх ангилал</div>
              <div className="flex flex-wrap gap-2">
                {CATEGORIES.map((cat) => (
                  <Link
                    key={cat.slug}
                    to={`/category/${cat.slug}`}
                    className="px-3 py-2 rounded-lg bg-[#0A0A0A] border border-[#242424] text-xs font-medium text-[#A0A0A0] hover:text-[#FFFFFF]"
                  >
                    {cat.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
