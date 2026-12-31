import { RotateCcw, Search, SlidersHorizontal, X } from 'lucide-react';
import {
  CATEGORIES,
  type CategoryId,
  type ContentType,
  type MediaSource,
  type RegionId,
} from '../types/news';

export interface FilterState {
  query: string;
  category: CategoryId | 'all';
  region: RegionId;
  country: string;
  sourceId: string;
  contentType: ContentType | 'all';
  unreadOnly: boolean;
}

export const INITIAL_FILTERS: FilterState = {
  query: '',
  category: 'all',
  region: 'all',
  country: 'all',
  sourceId: 'all',
  contentType: 'all',
  unreadOnly: false,
};

interface FilterBarProps {
  filters: FilterState;
  onChange: (next: FilterState) => void;
  sources: MediaSource[];
  totalMatched: number;
  isFiltered: boolean;
}

const COUNTRY_OPTIONS = [
  { code: 'all', label: '全部国家/地区' },
  { code: 'CN', label: '中国内地 (CN)' },
  { code: 'HK', label: '中国香港 (HK)' },
  { code: 'US', label: '美国 (US)' },
  { code: 'UK', label: '英国 (UK)' },
  { code: 'FR', label: '法国 (FR)' },
  { code: 'DE', label: '德国 (DE)' },
  { code: 'ES', label: '西班牙 (ES)' },
  { code: 'EU', label: '泛欧 (EU)' },
];

export function FilterBar({
  filters,
  onChange,
  sources,
  totalMatched,
  isFiltered,
}: FilterBarProps) {
  const update = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  return (
    <section
      aria-label="新闻筛选与搜索"
      className="newsroom-surface border rounded-xl p-3 sm:p-4 mb-6 shadow-2xs"
    >
      {/* Top row: Search + Quick Controls */}
      <div className="flex flex-col lg:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="search"
            value={filters.query}
            onChange={(e) => update('query', e.target.value)}
            placeholder="搜索英文/中文标题、摘要、媒体名称或事件关键词…"
            className="w-full pl-9 pr-8 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          {filters.query && (
            <button
              type="button"
              aria-label="清空搜索"
              onClick={() => update('query', '')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Region tabs */}
          <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5 text-xs">
            {(
              [
                ['all', '全球'],
                ['china', '中国'],
                ['us', '美国'],
                ['uk', '英国'],
                ['europe', '欧洲'],
              ] as Array<[RegionId, string]>
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() =>
                  onChange({
                    ...filters,
                    region: id,
                    country: 'all',
                  })
                }
                className={`px-2.5 py-1.5 rounded-md font-medium transition cursor-pointer ${
                  filters.region === id
                    ? 'bg-[var(--accent-blue)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Country dropdown */}
          <select
            aria-label="按国家筛选"
            value={filters.country}
            onChange={(e) => update('country', e.target.value)}
            className="text-xs px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)]"
          >
            {COUNTRY_OPTIONS.map((c) => (
              <option key={c.code} value={c.code}>
                {c.label}
              </option>
            ))}
          </select>

          {/* Media Source dropdown */}
          <select
            aria-label="按媒体来源筛选"
            value={filters.sourceId}
            onChange={(e) => update('sourceId', e.target.value)}
            className="text-xs px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)] max-w-[180px]"
          >
            <option value="all">全部媒体 ({sources.length})</option>
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.shortName} · {s.zhName}
                {s.status === 'unavailable' ? ' [暂不可用]' : ''}
              </option>
            ))}
          </select>

          {/* Content Type */}
          <select
            aria-label="事实与评论筛选"
            value={filters.contentType}
            onChange={(e) => update('contentType', e.target.value as ContentType | 'all')}
            className="text-xs px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)]"
          >
            <option value="all">报道与评论</option>
            <option value="news">仅事实报道</option>
            <option value="analysis">仅深度分析</option>
            <option value="opinion">仅评论专栏</option>
          </select>

          {/* Unread Only Toggle */}
          <label className="inline-flex items-center gap-1.5 text-xs px-2.5 py-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.unreadOnly}
              onChange={(e) => update('unreadOnly', e.target.checked)}
              className="rounded accent-blue-700"
            />
            <span>仅未读</span>
          </label>
        </div>
      </div>

      {/* Category Pills Row */}
      <div className="mt-3 pt-3 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={() => update('category', 'all')}
            className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
              filters.category === 'all'
                ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                : 'newsroom-subtle text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            全部版面
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => update('category', cat.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap transition cursor-pointer ${
                filters.category === cat.id
                  ? 'bg-[var(--accent-blue)] text-white'
                  : 'newsroom-subtle text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat.labelZh}
            </button>
          ))}
        </div>

        {isFiltered && (
          <div className="flex items-center gap-2 shrink-0 text-xs">
            <span className="hidden sm:inline-flex items-center gap-1 text-[var(--text-muted)] font-tabular">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {totalMatched} 条
            </span>
            <button
              type="button"
              onClick={() => onChange(INITIAL_FILTERS)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              重置
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
