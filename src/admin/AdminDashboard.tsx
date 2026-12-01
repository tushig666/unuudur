import React, { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  ArrowLeft,
  BarChart3,
  Building2,
  FileText,
  FileUp,
  FolderTree,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Radio,
  Settings,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useNewsStore } from '../context/NewsStoreContext';
import { BrandMark } from '../components/ui/BrandMark';
import { AdminOverview } from './AdminOverview';
import { AdminArticles } from './AdminArticles';
import { AdminSources } from './AdminSources';
import { AdminJsonImport } from './AdminJsonImport';
import {
  AdminBreaking,
  AdminCategories,
  AdminComments,
  AdminSettings,
} from './AdminModeration';

type AdminTab =
  | 'overview'
  | 'articles'
  | 'import'
  | 'sources'
  | 'categories'
  | 'comments'
  | 'analytics'
  | 'breaking'
  | 'settings';

const NAV_ITEMS: {
  key: AdminTab;
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  end?: boolean;
}[] = [
  { key: 'overview', to: '/admin', label: 'Ерөнхий тойм', icon: LayoutDashboard, end: true },
  { key: 'articles', to: '/admin/articles', label: 'Нийтлэлүүд', icon: FileText },
  { key: 'import', to: '/admin/import', label: 'JSON Импорт', icon: FileUp },
  { key: 'sources', to: '/admin/sources', label: 'Эх сурвалжууд', icon: Building2 },
  { key: 'categories', to: '/admin/categories', label: 'Ангиллууд', icon: FolderTree },
  { key: 'comments', to: '/admin/comments', label: 'Сэтгэгдэл', icon: MessageSquare },
  { key: 'analytics', to: '/admin/analytics', label: 'Аналитик ба Хандлага', icon: BarChart3 },
  { key: 'breaking', to: '/admin/breaking', label: 'Шуурхай мэдээ', icon: Radio },
  { key: 'settings', to: '/admin/settings', label: 'Тохиргоо', icon: Settings },
];

function resolveTabFromPath(pathname: string): AdminTab {
  const clean = pathname.replace(/\/+$/, '');
  if (clean === '/admin/articles') return 'articles';
  if (clean === '/admin/import') return 'import';
  if (clean === '/admin/sources') return 'sources';
  if (clean === '/admin/categories') return 'categories';
  if (clean === '/admin/comments') return 'comments';
  if (clean === '/admin/analytics') return 'analytics';
  if (clean === '/admin/breaking') return 'breaking';
  if (clean === '/admin/settings') return 'settings';
  return 'overview';
}

export const AdminDashboard: React.FC = () => {
  const {
    adminAuthStatus,
    isAdminAuthenticated,
    adminAuthLoading,
    checkAdminAuthStatus,
    setupAdmin,
    loginAdmin,
    logoutAdmin,
  } = useNewsStore();

  const location = useLocation();
  const activeTab = resolveTabFromPath(location.pathname);

  const [email, setEmail] = useState('admin@unuudur.mn');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    void checkAdminAuthStatus();
  }, [checkAdminAuthStatus]);

  useEffect(() => {
    if (adminAuthStatus?.adminEmail) {
      setEmail(adminAuthStatus.adminEmail);
    }
  }, [adminAuthStatus?.adminEmail]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    if (password.length < 8) {
      setAuthError('Нууц үг дор хаяж 8 тэмдэгт байх ёстой.');
      return;
    }
    if (password !== confirmPassword) {
      setAuthError('Нууц үг хоорондоо таарахгүй байна.');
      return;
    }
    const res = await setupAdmin(email, password);
    if (!res.ok) {
      setAuthError(res.error || 'Тохируулах үед алдаа гарлаа.');
    } else {
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const res = await loginAdmin(email, password);
    if (!res.ok) {
      setAuthError(res.error || 'Нэвтрэх нэр эсвэл нууц үг буруу байна.');
    } else {
      setPassword('');
    }
  };

  if (!isAdminAuthenticated) {
    const isSetupRequired = adminAuthStatus?.mode === 'setup_required';

    return (
      <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-[#111111] border border-[#242424] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-3">
            <BrandMark to="/" variant="wordmark" size="md" />
            <span className="text-[10px] font-mono font-semibold text-[#2878FF] px-2 py-0.5 bg-[#161616] rounded whitespace-nowrap">
              PROTECTED ADMIN
            </span>
          </div>

          {adminAuthLoading && !adminAuthStatus ? (
            <div className="py-10 text-center text-xs text-[#A0A0A0]">
              Серверийн баталгаажуулалтыг шалгаж байна...
            </div>
          ) : isSetupRequired ? (
            <>
              <div className="space-y-2">
                <h1 className="text-xl font-bold text-[#FFFFFF] flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-[#2878FF]" />
                  Анхны админ эрх тохируулах
                </h1>
                <p className="text-xs text-[#A0A0A0] leading-relaxed">
                  Системд админ нууц үг тохируулагдаагүй байна. Нэг удаагийн админ нууц үг үүсгэснээр энэ хэсэг хаагдаж зөвхөн нэвтрэх эрхтэй болно.
                </p>
              </div>

              <form onSubmit={handleSetupSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#A0A0A0] mb-1.5">Админ имэйл</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#A0A0A0] mb-1.5">
                    Шинэ нууц үг (Дор хаяж 8 тэмдэгт)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#A0A0A0] mb-1.5">
                    Нууц үг давтах
                  </label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                {authError && <p className="text-xs text-[#EF4444]">{authError}</p>}

                <button
                  type="submit"
                  disabled={adminAuthLoading}
                  className="w-full py-2.5 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg transition-colors"
                >
                  {adminAuthLoading ? 'Үүсгэж байна...' : 'Админ эрх үүсгэж нэвтрэх'}
                </button>
              </form>
            </>
          ) : (
            <>
              <div className="space-y-2">
                <h1 className="text-xl font-bold text-[#FFFFFF] flex items-center gap-2">
                  <Lock className="w-5 h-5 text-[#2878FF]" />
                  Редакцийн удирдлагад нэвтрэх
                </h1>
                <p className="text-xs text-[#A0A0A0] leading-relaxed">
                  Нийтлэл, аналитик болон эх сурвалжийн удирдлагад нэвтрэхийн тулд серверт баталгаажуулна уу.
                </p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs text-[#A0A0A0] mb-1.5">Имэйл</label>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#A0A0A0] mb-1.5">Нууц үг</label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0A0A0A] border border-[#242424] focus:border-[#2878FF] rounded-lg text-[#FFFFFF] focus:outline-none"
                  />
                </div>

                {authError && <p className="text-xs text-[#EF4444]">{authError}</p>}

                <button
                  type="submit"
                  disabled={adminAuthLoading}
                  className="w-full py-2.5 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] disabled:opacity-60 text-white rounded-lg transition-colors"
                >
                  {adminAuthLoading ? 'Шалгаж байна...' : 'Нэвтрэх'}
                </button>
              </form>
            </>
          )}

          <div className="pt-2 border-t border-[#242424] text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[#A0A0A0] hover:text-[#FFFFFF]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Нийтийн сайт руу буцах
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((n) => n.key === activeTab);

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-64 shrink-0 bg-[#0A0A0A] border-b lg:border-b-0 lg:border-r border-[#242424] flex flex-col justify-between">
        <div>
          <div className="px-5 h-16 border-b border-[#242424] flex items-center justify-between gap-2">
            <BrandMark to="/" variant="wordmark" size="sm" />
            <span className="text-[10px] font-mono text-[#2878FF] px-1.5 py-0.5 bg-[#161616] rounded">
              ADMIN
            </span>
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.key}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 text-left ${
                      isActive
                        ? 'bg-[#161616] text-[#FFFFFF] border border-[#2878FF]/50'
                        : 'text-[#A0A0A0] hover:text-[#FFFFFF] hover:bg-[#161616]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className={`w-4 h-4 ${isActive ? 'text-[#2878FF]' : ''}`} />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              );
            })}
          </nav>
        </div>

        <div className="hidden lg:block p-4 border-t border-[#242424] space-y-2">
          <div className="px-3 py-1.5 text-[11px] text-[#707070] truncate">
            {adminAuthStatus?.adminEmail}
          </div>
          <Link
            to="/"
            className="flex items-center gap-2 px-3 py-2 text-xs text-[#A0A0A0] hover:text-[#FFFFFF] rounded-lg hover:bg-[#161616]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Нийтийн вэбсайт
          </Link>
          <button
            type="button"
            onClick={() => void logoutAdmin()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#A0A0A0] hover:text-[#EF4444] rounded-lg hover:bg-[#161616]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Системээс гарах
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-5 sm:px-8 border-b border-[#242424] bg-[#000000] flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#FFFFFF]">
            <span>Редакцийн удирдлага</span>
            <span aria-hidden="true" className="text-[#707070]">/</span>
            <span className="text-[#2878FF]">{currentNav?.label}</span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#A0A0A0]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#2878FF]" />
              Баталгаажсан админ сесси
            </span>
            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="lg:hidden px-3 py-1.5 text-xs bg-[#111111] border border-[#242424] rounded-md text-[#A0A0A0] hover:text-[#EF4444]"
            >
              Гарах
            </button>
          </div>
        </header>

        <main className="p-5 sm:p-8 flex-1">
          {activeTab === 'overview' && <AdminOverview />}
          {activeTab === 'articles' && <AdminArticles />}
          {activeTab === 'import' && <AdminJsonImport />}
          {activeTab === 'sources' && <AdminSources />}
          {activeTab === 'categories' && <AdminCategories />}
          {activeTab === 'comments' && <AdminComments />}
          {activeTab === 'analytics' && <AdminOverview detailed />}
          {activeTab === 'breaking' && <AdminBreaking />}
          {activeTab === 'settings' && <AdminSettings />}
        </main>
      </div>
    </div>
  );
};
