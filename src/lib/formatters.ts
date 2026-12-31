import type { MediaSource } from '../types/news';

export function formatRelativeTime(isoString: string, nowMs = Date.now()): string {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return '时间未知';
  const diffMin = Math.floor((nowMs - ts) / 60000);
  if (diffMin < 1) return '刚刚';
  if (diffMin < 60) return `${diffMin} 分钟前`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} 小时前`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays <= 7) return `${diffDays} 天前`;
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function formatExactTimestamp(isoString: string): string {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return isoString;
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}

export function formatPaywallLabel(paywall: MediaSource['paywallType']): {
  label: string;
  className: string;
} {
  switch (paywall) {
    case 'free':
      return {
        label: '免费开放',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
      };
    case 'metered':
      return {
        label: '限额免费',
        className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800',
      };
    case 'paywall':
      return {
        label: '订阅制',
        className: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
      };
  }
}

export function formatRegionLabel(region: 'all' | 'china' | 'us' | 'uk' | 'europe'): string {
  switch (region) {
    case 'china':
      return '中国';
    case 'us':
      return '美国';
    case 'uk':
      return '英国';
    case 'europe':
      return '欧洲';
    default:
      return '全部地区';
  }
}

export function formatLanguageLabel(lang: string): string {
  const map: Record<string, string> = {
    zh: '中文',
    en: '英语',
    fr: '法语',
    de: '德语',
    es: '西班牙语',
  };
  return map[lang] || lang.toUpperCase();
}
