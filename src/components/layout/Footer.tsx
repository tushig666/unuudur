import React from 'react';
import { Link } from 'react-router-dom';
import { BrandMark } from '../ui/BrandMark';
import { CATEGORIES } from '../../utils/format';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#0A0A0A] border-t border-[#242424] mt-20">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand Column with official horizontal wordmark */}
          <div className="lg:col-span-4 space-y-4">
            <BrandMark variant="wordmark" size="xl" />
            <p className="text-sm font-medium text-[#FFFFFF]">Мэдээллийг олон өнцгөөс.</p>
            <p className="text-xs leading-relaxed text-[#A0A0A0] max-w-sm">
              ӨНӨӨДӨР. нь бие даасан редакцийн сэтгүүл зүй болон дотоод, гадаадын хэвлэл мэдээллийн эх сурвалжуудын харьцуулалтыг нэг дор нэгтгэн харуулдаг Монголын дижитал мэдээллийн платформ юм.
            </p>
          </div>

          {/* Editorial Navigation */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-[#FFFFFF] tracking-wide">
              Редакцийн булан
            </h3>
            <ul className="space-y-2.5 text-xs text-[#A0A0A0]">
              <li>
                <Link to="/compare" className="hover:text-[#FFFFFF] transition-colors">
                  Нэг үйл явдал — Олон өнцөг
                </Link>
              </li>
              <li>
                <Link to="/blindspot" className="hover:text-[#FFFFFF] transition-colors">
                  Мэдээллийн сохор цэг (Blindspot)
                </Link>
              </li>
              <li>
                <Link to="/sources" className="hover:text-[#FFFFFF] transition-colors">
                  Эх сурвалжийн лавлах
                </Link>
              </li>
              <li>
                <Link to="/digest" className="hover:text-[#FFFFFF] transition-colors">
                  Өдрийн тойм
                </Link>
              </li>
              <li>
                <Link to="/for-you" className="hover:text-[#FFFFFF] transition-colors">
                  Таны сонирхол (Бүртгэлгүй)
                </Link>
              </li>
            </ul>
          </div>

          {/* Categories */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold text-[#FFFFFF] tracking-wide">Ангиллууд</h3>
            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs text-[#A0A0A0]">
              {CATEGORIES.map((cat) => (
                <Link
                  key={cat.slug}
                  to={`/category/${cat.slug}`}
                  className="hover:text-[#FFFFFF] transition-colors"
                >
                  {cat.label}
                </Link>
              ))}
            </div>
          </div>

          {/* Institutional & Policies */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold text-[#FFFFFF] tracking-wide">Редакци</h3>
            <ul className="space-y-2.5 text-xs text-[#A0A0A0]">
              <li>
                <Link to="/about" className="hover:text-[#FFFFFF] transition-colors">
                  Платформын тухай
                </Link>
              </li>
              <li>
                <Link to="/editorial-policy" className="hover:text-[#FFFFFF] transition-colors">
                  Редакцийн бодлого
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-[#FFFFFF] transition-colors">
                  Холбоо барих
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="hover:text-[#FFFFFF] transition-colors">
                  Нууцлалын бодлого
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#FFFFFF] transition-colors">
                  Үйлчилгээний нөхцөл
                </Link>
              </li>
              <li className="pt-2 border-t border-[#242424]">
                <Link to="/admin" className="text-[#707070] hover:text-[#2878FF] transition-colors">
                  Редакцийн нэвтрэх
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#242424] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#707070]">
          <div>© 2026 ӨНӨӨДӨР. Бүх эрх хуулиар хамгаалагдсан.</div>
          <div className="flex items-center gap-4 text-[#A0A0A0]">
            <a href="https://x.com" target="_blank" rel="noreferrer" className="hover:text-[#FFFFFF] transition-colors">
              X / Twitter
            </a>
            <a href="https://facebook.com" target="_blank" rel="noreferrer" className="hover:text-[#FFFFFF] transition-colors">
              Facebook
            </a>
            <a href="https://youtube.com" target="_blank" rel="noreferrer" className="hover:text-[#FFFFFF] transition-colors">
              YouTube
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
};
