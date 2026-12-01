import type { Article, CategoryMeta, CategorySlug, CommentItem, PoliticalLean } from '../types/index.ts';

export const CATEGORIES: CategoryMeta[] = [
  {
    slug: 'mongolia',
    label: 'Монгол',
    description: 'Дотоодын бодлого, бүс нутгийн хөгжил, хот төлөвлөлт болон үндэсний хэмжээний үйл явдлууд.',
  },
  {
    slug: 'world',
    label: 'Дэлхий',
    description: 'Олон улсын геополитик, бүс нутгийн харилцаа, дэлхийн томоохон үйл явдлын тойм.',
  },
  {
    slug: 'politics',
    label: 'Улс төр',
    description: 'Хууль тогтоох байгууллага, Засгийн газрын шийдвэр, бодлогын мэтгэлцээн.',
  },
  {
    slug: 'economy',
    label: 'Эдийн засаг',
    description: 'Макро эдийн засаг, мөнгөний бодлого, төсөв, инфляци болон гадаад худалдаа.',
  },
  {
    slug: 'business',
    label: 'Бизнес',
    description: 'Компанийн засаглал, хөрөнгийн зах зээл, гарааны бизнес ба хөрөнгө оруулалт.',
  },
  {
    slug: 'technology',
    label: 'Технологи',
    description: 'Хиймэл оюун ухаан, кибер аюулгүй байдал, дижитал дэд бүтэц болон инноваци.',
  },
  {
    slug: 'society',
    label: 'Нийгэм',
    description: 'Боловсрол, эрүүл мэнд, хөдөлмөрийн зах зээл ба иргэдийн амьдралын чанар.',
  },
  {
    slug: 'science',
    label: 'Шинжлэх ухаан',
    description: 'Судалгаа шинжилгээ, уур амьсгалын өөрчлөлт, сансар ба байгалийн шинжлэл.',
  },
  {
    slug: 'sports',
    label: 'Спорт',
    description: 'Үндэсний болон олон улсын тэмцээн, тамирчдын амжилт, спортын дүн шинжилгээ.',
  },
  {
    slug: 'culture',
    label: 'Урлаг, соёл',
    description: 'Кино, театр, уран зохиол, орчин үеийн урлаг болон соёлын өв.',
  },
  {
    slug: 'hov-jiv',
    label: 'ХОВ ЖИВ',
    description: 'Олны танил хүмүүс, сошиал сенсаци, трэнд болж буй сонирхолтой үйл явдлууд.',
  },
];

export function getCategoryLabel(slug: CategorySlug | string): string {
  return CATEGORIES.find((c) => c.slug === slug)?.label ?? 'Мэдээ';
}

export function getCategoryMeta(slug: string): CategoryMeta | undefined {
  return CATEGORIES.find((c) => c.slug === slug);
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatRelativeTimeMn(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Саяхан';
  const now = new Date();
  const diffMs = Math.max(0, now.getTime() - date.getTime());
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Саяхан';
  if (diffMins < 60) return `${diffMins} минутын өмнө`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} цагийн өмнө`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays} өдрийн өмнө`;
  return formatDateMn(isoDate);
}

export function formatDateMn(isoDate: string): string {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${year}.${month}.${day} ${hours}:${mins}`;
}

export function formatFullDateHeadingMn(date = new Date()): string {
  const weekdays = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба'];
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const wd = weekdays[date.getDay()] ?? '';
  return `${y} оны ${m}-р сарын ${d} · ${wd} гараг`;
}

export function getLeanDisplay(lean: PoliticalLean): string {
  switch (lean) {
    case 'left':
      return 'Зүүн (Жишээ)';
    case 'center-left':
      return 'Төв-Зүүн (Жишээ)';
    case 'center':
      return 'Төв (Жишээ)';
    case 'center-right':
      return 'Төв-Баруун (Жишээ)';
    case 'right':
      return 'Баруун (Жишээ)';
  }
}

export function getLeanShort(lean: PoliticalLean): string {
  switch (lean) {
    case 'left':
      return 'Зүүн';
    case 'center-left':
      return 'Төв-Зүүн';
    case 'center':
      return 'Төв';
    case 'center-right':
      return 'Төв-Баруун';
    case 'right':
      return 'Баруун';
  }
}

export function getLeanPositionAndLabel(lean: PoliticalLean): { leanPosition: number; leanLabel: string } {
  switch (lean) {
    case 'left':
      return { leanPosition: -70, leanLabel: 'Зүүн (Жишээ)' };
    case 'center-left':
      return { leanPosition: -35, leanLabel: 'Төв-Зүүн (Жишээ)' };
    case 'center':
      return { leanPosition: 0, leanLabel: 'Төв (Жишээ)' };
    case 'center-right':
      return { leanPosition: 35, leanLabel: 'Төв-Баруун (Жишээ)' };
    case 'right':
      return { leanPosition: 70, leanLabel: 'Баруун (Жишээ)' };
  }
}

/** Public displayed views: override if explicitly set, otherwise real views */
export function getDisplayedViews(article: Pick<Article, 'views' | 'displayViewsOverride'>): number {
  return typeof article.displayViewsOverride === 'number' ? article.displayViewsOverride : article.views;
}

/** Public displayed likes: override if explicitly set, otherwise real likes */
export function getDisplayedLikes(article: Pick<Article, 'likes' | 'displayLikesOverride'>): number {
  return typeof article.displayLikesOverride === 'number' ? article.displayLikesOverride : article.likes;
}

/** Real approved comment + reply count for an article */
export function getRealCommentsCount(articleId: string, comments: CommentItem[]): number {
  return comments
    .filter((c) => c.articleId === articleId && c.status === 'approved')
    .reduce((sum, c) => sum + 1 + (c.replies?.length ?? 0), 0);
}

/** Public displayed comment count: server commentCount or override ?? real */
export function getDisplayedCommentsCount(
  article: Pick<Article, 'id' | 'displayCommentsOverride' | 'commentCount'>,
  comments: CommentItem[]
): number {
  if (typeof article.displayCommentsOverride === 'number') {
    return article.displayCommentsOverride;
  }
  const realCount = getRealCommentsCount(article.id, comments);
  if (typeof article.commentCount === 'number') {
    return Math.max(article.commentCount, realCount);
  }
  return realCount;
}
