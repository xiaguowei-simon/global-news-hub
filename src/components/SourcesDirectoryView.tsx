import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  ExternalLink,
  Filter,
  Rss,
} from 'lucide-react';
import type { MediaSource, RegionId } from '../types/news';
import {
  formatExactTimestamp,
  formatLanguageLabel,
  formatPaywallLabel,
  formatRegionLabel,
} from '../lib/formatters';

interface SourcesDirectoryViewProps {
  sources: MediaSource[];
  updatedAt: string | null;
  onFilterBySource: (sourceId: string) => void;
}

export function SourcesDirectoryView({
  sources,
  updatedAt,
  onFilterBySource,
}: SourcesDirectoryViewProps) {
  const [region, setRegion] = useState<RegionId>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'unavailable'>('all');

  const filtered = sources.filter((s) => {
    if (region !== 'all' && s.region !== region) return false;
    if (statusFilter === 'active' && s.status !== 'active') return false;
    if (statusFilter === 'unavailable' && s.status !== 'unavailable') return false;
    return true;
  });

  const activeCount = sources.filter((s) => s.status === 'active').length;
  const unavailableCount = sources.filter((s) => s.status === 'unavailable').length;

  return (
    <div className="space-y-5">
      {/* Header Summary */}
      <section className="newsroom-surface border rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[var(--accent-blue)]" />
            <h2 className="font-editorial text-xl font-bold">
              全球顶级媒体可扩展数据库 ({sources.length} 家)
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            实测可用官方 RSS：<strong>{activeCount} 家</strong> · 暂不可用（提供官网入口）：
            <strong>{unavailableCount} 家</strong> · 严格遵守各媒体条款，不绕过付费墙，不抓取受限全文。
          </p>
          {updatedAt && (
            <p className="mt-1 text-[11px] text-[var(--text-muted)] font-tabular">
              最近一次全源连通性核验：{formatExactTimestamp(updatedAt)}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
            {(['all', 'china', 'us', 'uk', 'europe'] as RegionId[]).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  region === r
                    ? 'bg-[var(--accent-blue)] text-white'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {formatRegionLabel(r)}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
            {(
              [
                ['all', '全部状态'],
                ['active', `可用 (${activeCount})`],
                ['unavailable', `暂不可用 (${unavailableCount})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setStatusFilter(k)}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer ${
                  statusFilter === k
                    ? 'bg-[var(--text-primary)] text-[var(--bg-surface)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Source Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((s) => {
          const isUnavailable = s.status === 'unavailable';
          const paywall = formatPaywallLabel(s.paywallType);

          return (
            <article
              key={s.id}
              className={`newsroom-surface border rounded-xl p-4 space-y-3 ${
                isUnavailable ? 'border-amber-300/80 dark:border-amber-800/70' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-editorial text-base font-bold text-[var(--text-primary)]">
                      {s.name}
                    </h3>
                    <span className="text-xs text-[var(--text-muted)]">{s.zhName}</span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="px-1.5 py-0.5 rounded newsroom-subtle text-[var(--text-secondary)]">
                      {s.countryZh} ({s.country})
                    </span>
                    <span className="px-1.5 py-0.5 rounded newsroom-subtle text-[var(--text-secondary)]">
                      语言：{formatLanguageLabel(s.language)}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded border text-[10px] ${paywall.className}`}>
                      {paywall.label}
                    </span>
                  </div>
                </div>

                {isUnavailable ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200 text-[11px] font-semibold shrink-0">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    暂不可用
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 text-[11px] font-semibold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    正常 ({s.activeFeedCount ?? s.feeds.length}/{s.feeds.length} 源)
                  </span>
                )}
              </div>

              <div className="text-xs text-[var(--text-secondary)] space-y-1 bg-[var(--bg-page)] rounded-lg p-3 border border-[var(--border-hairline)]">
                <p>
                  <strong className="text-[var(--text-primary)]">状态核验：</strong>
                  {s.statusReason}
                </p>
                <p>
                  <strong className="text-[var(--text-primary)]">合规与替代说明：</strong>
                  {s.alternativeNote}
                </p>
              </div>

              {s.feeds.length > 0 && (
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-[var(--text-muted)]">
                    <Rss className="w-3 h-3" />
                    <span>已验证官方 RSS 地址</span>
                  </div>
                  <ul className="space-y-1 text-[11px]">
                    {s.feeds.map((f) => {
                      const health = s.feedHealth?.find((h) => h.url === f.url);
                      return (
                        <li
                          key={f.url}
                          className="flex items-center justify-between gap-2 text-[var(--text-secondary)]"
                        >
                          <a
                            href={f.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="truncate hover:text-[var(--accent-blue)] hover:underline"
                          >
                            {f.label}: <span className="font-tabular opacity-80">{f.url}</span>
                          </a>
                          {health && (
                            <span
                              className={`font-tabular shrink-0 ${
                                health.ok
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : 'text-red-500'
                              }`}
                            >
                              {health.ok ? `${health.itemCount}条` : health.error}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}

              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                <a
                  href={s.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[var(--accent-blue)] hover:underline"
                >
                  <span>访问官网入口</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>

                {!isUnavailable && (
                  <button
                    type="button"
                    onClick={() => onFilterBySource(s.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md newsroom-subtle text-[var(--text-primary)] hover:bg-blue-100 dark:hover:bg-blue-950 font-medium cursor-pointer"
                  >
                    <Filter className="w-3 h-3" />
                    <span>只看该媒体 ({s.articleCount ?? 0})</span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
