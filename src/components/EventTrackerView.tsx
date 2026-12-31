import { useState } from 'react';
import { ExternalLink, Plus, Radar, Trash2 } from 'lucide-react';
import type { EventCluster, NewsArticle, TrackedEvent, TranslationMode } from '../types/news';
import type { CachedTranslation } from '../lib/storage';
import { matchTrackedEventArticles } from '../lib/clustering';
import { formatExactTimestamp } from '../lib/formatters';

interface EventTrackerViewProps {
  trackedEvents: TrackedEvent[];
  articles: NewsArticle[];
  clusters: EventCluster[];
  onAddTrackedEvent: (title: string, keywords: string[], notes: string) => void;
  onRemoveTrackedEvent: (id: string) => void;
  onTrackCluster: (cluster: EventCluster) => void;
  translationMode: TranslationMode;
  translationCache: Record<string, CachedTranslation>;
  onOpenArticle: (article: NewsArticle) => void;
}

export function EventTrackerView({
  trackedEvents,
  articles,
  clusters,
  onAddTrackedEvent,
  onRemoveTrackedEvent,
  onTrackCluster,
  translationMode,
  translationCache,
  onOpenArticle,
}: EventTrackerViewProps) {
  const [title, setTitle] = useState('');
  const [keywordsInput, setKeywordsInput] = useState('');
  const [notes, setNotes] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !keywordsInput.trim()) return;
    const kws = keywordsInput
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onAddTrackedEvent(title.trim(), kws, notes.trim());
    setTitle('');
    setKeywordsInput('');
    setNotes('');
  };

  const suggestedClusters = clusters
    .filter((c) => c.sourceCount >= 2 && !trackedEvents.some((t) => t.linkedClusterId === c.id))
    .slice(0, 4);

  return (
    <div className="space-y-6">
      {/* Add New Tracker Form */}
      <section className="newsroom-surface border rounded-xl p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-3">
          <Radar className="w-5 h-5 text-[var(--accent-blue)]" />
          <h2 className="font-editorial text-lg font-bold">新建重大事件追踪</h2>
        </div>
        <p className="text-xs text-[var(--text-secondary)] mb-4">
          输入事件名称与追踪关键词，系统将持续在每日最新聚合与本地归档中自动匹配相关跨媒体报道并按时间线汇总（所有追踪记录仅保存在本地浏览器）。
        </p>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="事件名称（如：美联储利率与通胀路径）"
            className="md:col-span-4 px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)]"
          />
          <input
            type="text"
            required
            value={keywordsInput}
            onChange={(e) => setKeywordsInput(e.target.value)}
            placeholder="匹配关键词（逗号分隔，如：Fed, inflation, rate cut）"
            className="md:col-span-4 px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)]"
          />
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="个人研究备注（可选）"
            className="md:col-span-2 px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)]"
          />
          <button
            type="submit"
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--accent-blue)] text-white text-sm font-medium hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>添加追踪</span>
          </button>
        </form>

        {/* Suggested Major Clusters */}
        {suggestedClusters.length > 0 && (
          <div className="mt-4 pt-3 border-t border-[var(--border-hairline)]">
            <div className="text-xs font-semibold text-[var(--text-muted)] mb-2">
              今日多源热点推荐一键追踪：
            </div>
            <div className="flex flex-wrap gap-2">
              {suggestedClusters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onTrackCluster(c)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] hover:border-[var(--accent-blue)] text-xs text-left cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
                  <span className="line-clamp-1 max-w-[260px]">
                    {translationMode !== 'off' && c.titleZh ? c.titleZh : c.title}
                  </span>
                  <span className="text-[10px] text-[var(--accent-blue)] font-semibold shrink-0">
                    ({c.sourceCount}家)
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Tracked Event Timelines */}
      {trackedEvents.length === 0 ? (
        <div className="newsroom-surface border rounded-xl p-10 text-center">
          <Radar className="w-8 h-8 text-[var(--text-muted)] mx-auto mb-2" />
          <p className="font-editorial text-base font-bold">尚未添加任何追踪事件</p>
          <p className="text-xs text-[var(--text-muted)] mt-1">
            可点击上方热点推荐一键添加，或在「多源事件对比」页面中点击「追踪此事件」。
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {trackedEvents.map((ev) => {
            const matched = matchTrackedEventArticles(ev, articles);
            const distinctOutlets = new Set(matched.map((m) => m.sourceId)).size;

            return (
              <section
                key={ev.id}
                className="newsroom-surface border rounded-xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
                  <div>
                    <h3 className="font-editorial text-lg font-bold text-[var(--text-primary)]">
                      {ev.title}
                    </h3>
                    {ev.notes && (
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5">{ev.notes}</p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/70 text-[var(--accent-blue)] font-semibold">
                        匹配 {matched.length} 篇报道 · {distinctOutlets} 家媒体
                      </span>
                      {ev.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="text-[11px] px-2 py-0.5 rounded newsroom-subtle text-[var(--text-muted)]"
                        >
                          {kw}
                        </span>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveTrackedEvent(ev.id)}
                    title="移除追踪"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>移除</span>
                  </button>
                </div>

                {matched.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)] py-3">
                    当前快照中暂未匹配到包含上述关键词的新报道。
                  </p>
                ) : (
                  <ol className="relative border-l-2 border-[var(--border-hairline)] ml-2 pl-4 space-y-3">
                    {matched.slice(0, 15).map((a) => (
                      <li key={a.id} className="relative">
                        <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-blue)] absolute -left-[21px] top-1.5 ring-4 ring-[var(--bg-surface)]" />
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                          <span className="font-tabular">{formatExactTimestamp(a.publishedAt)}</span>
                          <span className="font-bold text-[var(--accent-blue)]">{a.sourceName}</span>
                          <span>· {a.angleLabel}</span>
                        </div>
                        {(() => {
                          const zh = translationCache[a.id]?.titleZh ?? a.titleZh;
                          return (
                            <>
                              <a
                                href={a.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => onOpenArticle(a)}
                                className="text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)] inline-flex items-center gap-1 mt-0.5"
                              >
                                <span>{translationMode !== 'off' && zh ? zh : a.title}</span>
                                <ExternalLink className="w-3 h-3 shrink-0" />
                              </a>
                              {translationMode !== 'off' && zh && zh.trim() !== a.title.trim() && (
                                <p className="font-editorial text-xs text-[var(--text-muted)] mt-0.5">
                                  {a.title}
                                </p>
                              )}
                            </>
                          );
                        })()}
                      </li>
                    ))}
                  </ol>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
