import React, { useEffect, useState } from 'react';
import { RefreshCw, AlertCircle } from 'lucide-react';
import { BreakingTicker } from '../navigation/BreakingTicker';
import { Header } from '../navigation/Header';
import { SearchOverlay } from '../navigation/SearchOverlay';
import { Footer } from './Footer';
import { useNewsStore } from '../../context/NewsStoreContext';

export const PublicLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isPublicLoading, publicError, retryPublicLoad, articles } = useNewsStore();
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#000000] text-[#FFFFFF]">
      <BreakingTicker />
      <Header onOpenSearch={() => setSearchOpen(true)} />
      <main className="flex-1 w-full">
        {isPublicLoading && articles.length === 0 ? (
          <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-10 space-y-8 animate-pulse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 h-[420px] bg-[#111111] border border-[#242424] rounded-xl" />
              <div className="lg:col-span-4 space-y-4">
                <div className="h-32 bg-[#111111] border border-[#242424] rounded-xl" />
                <div className="h-32 bg-[#111111] border border-[#242424] rounded-xl" />
                <div className="h-32 bg-[#111111] border border-[#242424] rounded-xl" />
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="h-64 bg-[#111111] border border-[#242424] rounded-xl" />
              <div className="h-64 bg-[#111111] border border-[#242424] rounded-xl" />
              <div className="h-64 bg-[#111111] border border-[#242424] rounded-xl" />
            </div>
          </div>
        ) : publicError && articles.length === 0 ? (
          <div className="max-w-lg mx-auto px-4 py-20 text-center space-y-4">
            <AlertCircle className="w-8 h-8 text-[#EF4444] mx-auto" />
            <h1 className="text-lg font-bold text-[#FFFFFF]">Мэдээлэл ачаалахад алдаа гарлаа</h1>
            <p className="text-xs text-[#A0A0A0] leading-relaxed">{publicError}</p>
            <button
              type="button"
              onClick={() => void retryPublicLoad()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#2878FF] hover:bg-[#4690FF] text-white rounded-lg transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Дахин ачаалах
            </button>
          </div>
        ) : (
          children
        )}
      </main>
      <Footer />
      <SearchOverlay isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
};
