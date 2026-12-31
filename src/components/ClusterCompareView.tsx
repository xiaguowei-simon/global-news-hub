import { useState } from 'react';
import {
  Check,
  Edit3,
  ExternalLink,
  GitCompare,
  Info,
  Plus,
  Radar,
  Unlink,
} from 'lucide-react';
import {
  CATEGORY_MAP,
  type CategoryId,
  type EventCluster,
  type NewsArticle,
  type TranslationMode,
} from '../types/news';
import type { CachedTranslation } from '../lib/storage';
import { formatExactTimestamp, formatPaywallLabel } from '../lib/formatters';
import { getContentTypeBadge } from '../lib/clustering';

interface ClusterCompareViewProps {
  clusters: EventCluster[];
  articlesByClusterId: Record<string, NewsArticle[]>;
  selectedClusterId: string | null;
  onSelectCluster: (clusterId: string) => void;
  onRenameCluster: (clusterId: string, newTitle: string) => void;
  onDetachArticle: (articleId: string) => void;
  onCreateCustomCluster: (title: string, category: CategoryId, keywords: string[]) => void;
  onTrackCluster: (cluster: EventCluster) => void;
  trackedClusterIds: Set<string>;
  translationMode: TranslationMode;
  translationCache: Record<string, CachedTranslation>;
  onOpenArticle: (article: NewsArticle) => void;
}

export function ClusterCompareView({
  clusters,
  articlesByClusterId,
  selectedClusterId,
  onSelectCluster,
  onRenameCluster,
  onDetachArticle,
  onCreateCustomCluster,
  onTrackCluster,
  trackedClusterIds,
  translationMode,
  translationCache,
  onOpenArticle,
}: ClusterCompareViewProps) {
  const [search, setSearch] = useState('');
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newKeywords, setNewKeywords] = useState('');

  const filteredClusters = clusters.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      (c.titleZh || '').toLowerCase().includes(q) ||
      c.keywords.some((k) => k.toLowerCase().includes(q))
    );
  });

  const activeCluster =
    filteredClusters.find((c) => c.id === selectedClusterId) || filteredClusters[0] || null;

  const activeArticles = activeCluster ? articlesByClusterId[activeCluster.id] || [] : [];
  const newsArticles = activeArticles.filter((a) => a.contentType === 'news');
  const analysisArticles = activeArticles.filter((a) => a.contentType === 'analysis');
  const opinionArticles = activeArticles.filter((a) => a.contentType === 'opinion');

  const handleStartRename = () => {
    if (!activeCluster) return;
    setDraftTitle(activeCluster.title);
    setEditingTitle(true);
  };

  const handleSaveRename = () => {
    if (activeCluster && draftTitle.trim()) {
      onRenameCluster(activeCluster.id, draftTitle.trim());
    }
    setEditingTitle(false);
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const kws = newKeywords
      .split(/[,，\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    onCreateCustomCluster(newTitle.trim(), 'world', kws);
    setNewTitle('');
    setNewKeywords('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-4">
      {/* Methodology & Non-bias Disclaimer */}
      <div className="newsroom-surface border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <Info className="w-4 h-4 text-[var(--accent-blue)] shrink-0 mt-0.5" />
          <div className="text-xs text-[var(--text-secondary)] leading-relaxed">
            <strong className="text-[var(--text-primary)]">跨媒体对比原则：</strong>
            系统仅依据标题关键词重合与 48 小时发布时间窗口进行自动归类，并按 RSS 栏目严格区分
            <strong>「事实报道」</strong>与<strong>「评论/专栏」</strong>，绝不凭空推断媒体政治立场。若自动归类存在偏差，可随时手动重命名、移出或重新归组。
          </div>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--accent-blue)] text-white text-xs font-medium hover:opacity-90 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>新建手动事件组</span>
        </button>
      </div>

      {/* Create custom cluster form */}
      {showCreate && (
        <form
          onSubmit={handleCreateSubmit}
          className="newsroom-surface border rounded-xl p-4 flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="输入自定义事件主题（如：2026 欧美关税谈判对比）"
            className="flex-1 px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)]"
          />
          <input
            type="text"
            value={newKeywords}
            onChange={(e) => setNewKeywords(e.target.value)}
            placeholder="关键词（逗号分隔，可选）"
            className="sm:w-64 px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)]"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-[var(--accent-blue)] text-white text-sm font-medium cursor-pointer"
          >
            创建事件组
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Cluster List (4 cols) */}
        <aside className="lg:col-span-4 space-y-3">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="筛选事件组或关键词…"
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[var(--text-primary)]"
          />

          <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
            {filteredClusters.length === 0 ? (
              <div className="newsroom-surface border rounded-xl p-6 text-center text-xs text-[var(--text-muted)]">
                暂无匹配的多媒体事件组。你也可以在头版点击任意文章的「归入事件」图标手动创建对比组。
              </div>
            ) : (
              filteredClusters.map((c) => {
                const isSelected = activeCluster?.id === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onSelectCluster(c.id);
                      setEditingTitle(false);
                    }}
                    className={`w-full text-left p-3.5 rounded-xl border transition cursor-pointer ${
                      isSelected
                        ? 'border-[var(--accent-blue)] bg-blue-50/70 dark:bg-blue-950/40 shadow-2xs'
                        : 'newsroom-surface hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5 text-[11px]">
                      <span className="px-2 py-0.5 rounded bg-[var(--accent-blue)] text-white font-semibold">
                        {c.sourceCount} 家媒体 · {c.articleIds.length} 篇
                      </span>
                      {c.isUserCustomized && (
                        <span className="text-amber-600 dark:text-amber-400 font-medium">
                          已手动调整
                        </span>
                      )}
                    </div>
                    {translationMode !== 'off' && c.titleZh ? (
                      <>
                        <h3 className="text-sm font-bold text-[var(--text-primary)] line-clamp-2">
                          {c.titleZh}
                        </h3>
                        <p className="font-editorial text-xs text-[var(--text-muted)] mt-1 line-clamp-1">
                          {c.title}
                        </p>
                      </>
                    ) : (
                      <h3 className="font-editorial text-sm font-bold text-[var(--text-primary)] line-clamp-2">
                        {c.title}
                      </h3>
                    )}
                    <div className="mt-2 flex flex-wrap gap-1">
                      {c.keywords.slice(0, 4).map((kw) => (
                        <span
                          key={kw}
                          className="text-[10px] px-1.5 py-0.5 rounded newsroom-subtle text-[var(--text-muted)]"
                        >
                          #{kw}
                        </span>
                      ))}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Comparison Matrix (8 cols) */}
        <section className="lg:col-span-8">
          {!activeCluster ? (
            <div className="newsroom-surface border rounded-xl p-10 text-center text-sm text-[var(--text-muted)]">
              请选择左侧任一事件组查看不同媒体的标题、发布时间、报道角度与原文链接。
            </div>
          ) : (
            <div className="newsroom-surface border rounded-xl p-4 sm:p-6 space-y-5">
              {/* Cluster Header */}
              <div className="border-b border-[var(--border-hairline)] pb-4">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2 text-xs">
                    <GitCompare className="w-4 h-4 text-[var(--accent-blue)]" />
                    <span className="font-semibold text-[var(--accent-blue)]">
                      {CATEGORY_MAP[activeCluster.category]?.labelZh ?? activeCluster.category}
                    </span>
                    <span className="text-[var(--text-muted)]">
                      · {activeCluster.sourceCount} 家媒体 · {activeArticles.length} 篇报道
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleStartRename}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-[var(--border-hairline)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>重命名事件</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onTrackCluster(activeCluster)}
                      disabled={trackedClusterIds.has(activeCluster.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--accent-blue)] text-white text-xs font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer"
                    >
                      {trackedClusterIds.has(activeCluster.id) ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>已加入追踪</span>
                        </>
                      ) : (
                        <>
                          <Radar className="w-3.5 h-3.5" />
                          <span>追踪此事件</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {editingTitle ? (
                  <div className="flex gap-2 mt-2">
                    <input
                      type="text"
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      className="flex-1 px-3 py-1.5 text-sm rounded-lg border border-[var(--border-strong)] bg-[var(--bg-page)] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={handleSaveRename}
                      className="px-3 py-1.5 rounded-lg bg-[var(--accent-blue)] text-white text-xs font-medium cursor-pointer"
                    >
                      保存
                    </button>
                  </div>
                ) : (
                  <>
                    {translationMode !== 'off' && activeCluster.titleZh ? (
                      <>
                        <h2 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                          {activeCluster.titleZh}
                        </h2>
                        <p className="mt-1 font-editorial text-sm text-[var(--text-muted)]">
                          {activeCluster.title}
                        </p>
                      </>
                    ) : (
                      <h2 className="font-editorial text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                        {activeCluster.title}
                      </h2>
                    )}
                  </>
                )}

                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {activeCluster.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="text-xs px-2 py-0.5 rounded-full newsroom-subtle text-[var(--text-secondary)]"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              </div>

              {/* Separated Fact / Analysis / Opinion Groups */}
              {(
                [
                  ['事实报道 · News Reporting', newsArticles],
                  ['深度分析 · Analysis & Features', analysisArticles],
                  ['评论专栏 · Opinion & Editorial', opinionArticles],
                ] as Array<[string, NewsArticle[]]>
              ).map(([groupTitle, list]) => {
                if (list.length === 0) return null;
                return (
                  <div key={groupTitle} className="space-y-2.5">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      {groupTitle} ({list.length})
                    </h3>
                    <div className="space-y-3">
                      {list.map((article) => {
                        const badge = getContentTypeBadge(article.contentType);
                        const paywall = formatPaywallLabel(article.paywallType);
                        return (
                          <div
                            key={article.id}
                            className="p-3.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)]"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs mb-1.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-bold text-[var(--accent-blue)]">
                                  {article.sourceName} ({article.countryZh})
                                </span>
                                <span className="px-1.5 py-0.5 rounded newsroom-subtle text-[10px] text-[var(--text-secondary)]">
                                  角度/栏目：{article.angleLabel}
                                </span>
                                <span className={`px-1.5 py-0.5 rounded border text-[10px] ${paywall.className}`}>
                                  {paywall.label}
                                </span>
                                <span className="sr-only">{badge.label}</span>
                              </div>
                              <span className="text-[11px] text-[var(--text-muted)] font-tabular">
                                {formatExactTimestamp(article.publishedAt)}
                              </span>
                            </div>

                            {(() => {
                              const zhTitle = translationCache[article.id]?.titleZh ?? article.titleZh;
                              const zhSum = translationCache[article.id]?.summaryZh ?? article.summaryZh;
                              const sameAsOrig = !zhTitle || zhTitle.trim() === article.title.trim();
                              return (
                                <>
                                  {translationMode !== 'off' && zhTitle && !sameAsOrig ? (
                                    <>
                                      <h4 className="text-base font-bold text-[var(--text-primary)]">
                                        <a
                                          href={article.url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          onClick={() => onOpenArticle(article)}
                                          className="hover:text-[var(--accent-blue)]"
                                        >
                                          {zhTitle}
                                        </a>
                                      </h4>
                                      <p className="font-editorial text-xs text-[var(--text-muted)] mt-0.5">
                                        {article.title}
                                      </p>
                                    </>
                                  ) : (
                                    <h4 className="font-editorial text-base font-bold text-[var(--text-primary)]">
                                      <a
                                        href={article.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={() => onOpenArticle(article)}
                                        className="hover:text-[var(--accent-blue)]"
                                      >
                                        {article.title}
                                      </a>
                                    </h4>
                                  )}

                                  {(zhSum || article.summary) && (
                                    <p className="mt-1.5 text-xs text-[var(--text-secondary)] leading-relaxed">
                                      {translationMode !== 'off' && zhSum ? zhSum : article.summary}
                                    </p>
                                  )}
                                </>
                              );
                            })()}

                            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs">
                              <button
                                type="button"
                                onClick={() => onDetachArticle(article.id)}
                                className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-red-600 cursor-pointer"
                              >
                                <Unlink className="w-3 h-3" />
                                <span>归类不准？移出本组</span>
                              </button>
                              <a
                                href={article.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => onOpenArticle(article)}
                                className="inline-flex items-center gap-1 font-medium text-[var(--accent-blue)] hover:underline"
                              >
                                <span>查看原文</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {activeArticles.length === 0 && (
                <p className="text-sm text-[var(--text-muted)] py-6 text-center">
                  该自定义事件组暂未包含报道。可在头版新闻卡片上点击「归入事件」图标将相关报道加入此组。
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
