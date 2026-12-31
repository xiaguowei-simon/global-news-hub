import { useState } from 'react';
import { Archive, Calendar, ExternalLink, Loader2 } from 'lucide-react';
import type { ArchiveIndexEntry, NewsArticle, NewsSnapshot, TranslationMode } from '../types/news';
import type { CachedTranslation } from '../lib/storage';
import { formatExactTimestamp } from '../lib/formatters';
import { CATEGORY_MAP } from '../types/news';

interface ArchiveViewProps {
  archives: ArchiveIndexEntry[];
  selectedDate: string | null;
  loadedArchive: NewsSnapshot | null;
  isLoadingArchive: boolean;
  onSelectArchive: (entry: ArchiveIndexEntry) => void;
  translationMode: TranslationMode;
  translationCache: Record<string, CachedTranslation>;
  onOpenArticle: (article: NewsArticle) => void;
}

export function ArchiveView({
  archives,
  selectedDate,
  loadedArchive,
  isLoadingArchive,
  onSelectArchive,
  translationMode,
  translationCache,
  onOpenArticle,
}: ArchiveViewProps) {
  const [query, setQuery] = useState('');

  const filteredItems = (loadedArchive?.articles || []).filter((a) => {
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    const zhT = translationCache[a.id]?.titleZh ?? a.titleZh ?? '';
    const zhS = translationCache[a.id]?.summaryZh ?? a.summaryZh ?? '';
    return (
      a.title.toLowerCase().includes(q) ||
      zhT.toLowerCase().includes(q) ||
      a.sourceName.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q) ||
      zhS.toLowerCase().includes(q)
    );
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Date Index */}
      <aside className="lg:col-span-4 space-y-3">
        <div className="newsroom-surface border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-1">
            <Archive className="w-4 h-4 text-[var(--accent-blue)]" />
            <h2 className="font-editorial text-base font-bold">每日新闻归档</h2>
          </div>
          <p className="text-xs text-[var(--text-muted)]">
            GitHub Actions 每日定时留存静态归档（保留近 30 天），浏览器本地缓存亦自动保存历史快照。
          </p>
        </div>

        <div className="space-y-2">
          {archives.length === 0 ? (
            <div className="newsroom-surface border rounded-xl p-6 text-center text-xs text-[var(--text-muted)]">
              暂无历史归档记录。每次运行 RSS 同步后会自动生成按日期归档的 JSON 文件。
            </div>
          ) : (
            archives.map((entry) => {
              const active = selectedDate === entry.date;
              return (
                <button
                  key={entry.date}
                  type="button"
                  onClick={() => onSelectArchive(entry)}
                  className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                    active
                      ? 'border-[var(--accent-blue)] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'newsroom-surface hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-tabular font-bold text-sm text-[var(--text-primary)]">
                      <Calendar className="w-3.5 h-3.5 text-[var(--accent-blue)]" />
                      {entry.date}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)] font-tabular">
                      {entry.articleCount} 篇 · {entry.clusterCount} 组事件
                    </span>
                  </div>
                  {(entry.topHeadlineZh || entry.topHeadline) && (
                    <p className="mt-1.5 text-xs text-[var(--text-secondary)] line-clamp-2">
                      头条：
                      {translationMode !== 'off' && entry.topHeadlineZh
                        ? entry.topHeadlineZh
                        : entry.topHeadline}
                    </p>
                  )}
                  {entry.isLocalOnly && (
                    <span className="mt-1.5 inline-block text-[10px] px-1.5 py-0.5 rounded newsroom-subtle text-[var(--text-muted)]">
                      仅本地缓存
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Right Selected Day Snapshot */}
      <section className="lg:col-span-8">
        {isLoadingArchive ? (
          <div className="newsroom-surface border rounded-xl p-12 flex flex-col items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
            <Loader2 className="w-6 h-6 animate-spin text-[var(--accent-blue)]" />
            <span>正在加载归档快照…</span>
          </div>
        ) : !loadedArchive ? (
          <div className="newsroom-surface border rounded-xl p-12 text-center text-sm text-[var(--text-muted)]">
            请选择左侧任一日期查看当日全球新闻归档。
          </div>
        ) : (
          <div className="newsroom-surface border rounded-xl p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
              <div>
                <h3 className="font-editorial text-xl font-bold">
                  {loadedArchive.date} 每日新闻归档
                </h3>
                <p className="text-xs text-[var(--text-muted)] font-tabular">
                  归档生成时间：{formatExactTimestamp(loadedArchive.generatedAt)} · 共{' '}
                  {loadedArchive.articles.length} 篇报道
                </p>
              </div>
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="在当日归档中检索…"
                className="sm:w-64 px-3 py-1.5 text-xs rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)]"
              />
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {filteredItems.slice(0, 80).map((a) => {
                const zhT = translationCache[a.id]?.titleZh ?? a.titleZh;
                const zhS = translationCache[a.id]?.summaryZh ?? a.summaryZh;
                const sameAsOrig = !zhT || zhT.trim() === a.title.trim();
                return (
                  <div key={a.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] mb-0.5">
                        <span className="font-bold text-[var(--accent-blue)]">
                          {a.sourceShortName}
                        </span>
                        <span>{CATEGORY_MAP[a.category]?.labelZh ?? a.category}</span>
                        <span className="font-tabular">{formatExactTimestamp(a.publishedAt)}</span>
                      </div>
                      {translationMode !== 'off' && zhT && !sameAsOrig ? (
                        <>
                          <a
                            href={a.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => onOpenArticle(a)}
                            className="text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)] block"
                          >
                            {zhT}
                          </a>
                          <p className="font-editorial text-xs text-[var(--text-muted)] mt-0.5">
                            {a.title}
                          </p>
                        </>
                      ) : (
                        <a
                          href={a.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => onOpenArticle(a)}
                          className="font-editorial text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                        >
                          {a.title}
                        </a>
                      )}
                      {(zhS || a.summary) && (
                        <p className="mt-1 text-xs text-[var(--text-secondary)] line-clamp-2">
                          {translationMode !== 'off' && zhS ? zhS : a.summary}
                        </p>
                      )}
                    </div>
                    <a
                      href={a.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onOpenArticle(a)}
                      className="p-1.5 text-[var(--text-muted)] hover:text-[var(--accent-blue)] shrink-0"
                      title="阅读原文"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
