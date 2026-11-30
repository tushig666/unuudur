import React from 'react';
import { Link } from 'react-router-dom';

export const BRAND_WORDMARK_SRC = '/assets/aistudio/unuudur_thumbnail_3e1bd613.png';
export const BRAND_ICON_SRC = '/assets/aistudio/unuudur_icon_3ebfca25.png';

interface BrandMarkProps {
  to?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  /**
   * 'wordmark' renders the official horizontal wordmark PNG
   * 'icon' renders the official square icon PNG
   * 'responsive' renders the square icon on mobile (< sm) and the horizontal wordmark on sm+
   */
  variant?: 'wordmark' | 'icon' | 'responsive';
  className?: string;
  onClick?: () => void;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  to = '/',
  size = 'md',
  variant = 'wordmark',
  className = '',
  onClick,
}) => {
  const wordmarkHeight =
    size === 'sm'
      ? 'h-9'
      : size === 'xl'
        ? 'h-[84px] sm:h-24'
        : size === 'lg'
          ? 'h-14 sm:h-16'
          : 'h-11 sm:h-12';

  const iconSize =
    size === 'sm'
      ? 'w-8 h-8'
      : size === 'xl'
        ? 'w-16 h-16'
        : size === 'lg'
          ? 'w-12 h-12'
          : 'w-9 h-9';

  const renderVisual = () => {
    if (variant === 'icon') {
      return (
        <span
          className={`inline-flex items-center justify-center shrink-0 ${iconSize} ${className}`}
        >
          <img
            src={BRAND_ICON_SRC}
            alt="ӨНӨӨДӨР."
            className="w-full h-full object-contain block select-none"
            draggable={false}
          />
        </span>
      );
    }

    if (variant === 'responsive') {
      return (
        <span className={`inline-flex items-center shrink-0 ${className}`}>
          <span
            className={`sm:hidden inline-flex items-center justify-center ${iconSize}`}
          >
            <img
              src={BRAND_ICON_SRC}
              alt="ӨНӨӨДӨР."
              className="w-full h-full object-contain block select-none"
              draggable={false}
            />
          </span>
          <span
            className={`hidden sm:inline-flex items-center justify-center ${wordmarkHeight}`}
          >
            <img
              src={BRAND_WORDMARK_SRC}
              alt="ӨНӨӨДӨР."
              className="h-full w-auto object-contain block select-none"
              draggable={false}
            />
          </span>
        </span>
      );
    }

    return (
      <span
        className={`inline-flex items-center justify-center shrink-0 ${wordmarkHeight} ${className}`}
      >
        <img
          src={BRAND_WORDMARK_SRC}
          alt="ӨНӨӨДӨР."
          className="h-full w-auto object-contain block select-none"
          draggable={false}
        />
      </span>
    );
  };

  if (!to) return renderVisual();

  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label="ӨНӨӨДӨР. нүүр хуудас"
      className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2878FF] rounded-lg shrink-0"
    >
      {renderVisual()}
    </Link>
  );
};
