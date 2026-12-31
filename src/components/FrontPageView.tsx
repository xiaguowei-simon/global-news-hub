import { ArrowRight, Flame, GitCompare } from 'lucide-react';
import {
  CATEGORIES,
  type CategoryId,
  type EventCluster,
  type NewsArticle,
  type TranslationMode,
} from '../types/news';
import type { CachedTranslation } from '../lib/storage';
import { ArticleCard } from './ArticleCard';
import { formatRelativeTime } from '../lib/formatters';

interface FrontPageViewProps {
  articles: NewsArticle[];
  filteredArticles: NewsArticle[];
  clusters: EventCluster[];
  clusterById: Record<string, EventCluster>;
  isFiltered: boolean;
  readIdSet: Set<string>;
  bookmarks: Record<string, NewsArticle>;
  translationMode: TranslationMode;
  translationCache: Record<string, CachedTranslation>;
  onSelectCategory: (cat: CategoryId) => void;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleRead: (articleId: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onOpenCluster: (clusterId: string) => void;
  onAssignCluster: (article: NewsArticle) => void;
  onRequestTranslate: (article: NewsArticle) => Promise<void>;
  onResetFilters: () => void;
}

export function FrontPageView({
  articles,
  filteredArticles,
  clusters,
  clusterById,
  isFiltered,
  readIdSet,
  bookmarks,
  translationMode,
  translationCache,
  onSelectCategory,
  onToggleBookmark,
  onToggleRead,
  onOpenArticle,
  onOpenCluster,
  onAssignCluster,
  onRequestTranslate,
  onResetFilters,
}: FrontPageViewProps) {
  const sharedProps = (article: NewsArticle) => ({
    article,
    isBookmarked: Boolean(bookmarks[article.id]),
    isRead: readIdSet.has(article.id),
    cluster: article.clusterId ? clusterById[article.clusterId] : undefined,
    translationMode,
    cachedTranslation: translationCache[article.id],
    onToggleBookmark,
    onToggleRead,
    onOpenArticle,
    onOpenCluster,
    onAssignCluster,
    onRequestTranslate,
  });

  // Filtered stream mode
  if (isFiltered) {
    if (filteredArticles.length === 0) {
      return (
        <div className="newsroom-surface border rounded-xl p-10 text-center">
          <p className="font-editorial text-lg font-bold text-[var(--text-primary)]">
            当前筛选条件下暂无匹配新闻
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            请尝试放宽关键词、切换地区或检查是否选择了暂不可用的媒体源。
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 px-4 py-2 rounded-lg bg-[var(--accent-blue)] text-white text-sm font-medium hover:opacity-90 cursor-pointer"
          >
            重置全部筛选条件
          </button>
        </div>
      );
    }

    return (
      <section aria-label="筛选新闻列表">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredArticles.slice(0, 90).map((a) => (
            <ArticleCard key={a.id} {...sharedProps(a)} variant="standard" />
          ))}
        </div>
        {filteredArticles.length > 90 && (
          <p className="mt-6 text-center text-xs text-[var(--text-muted)]">
            已展示最新 90 条结果（共 {filteredArticles.length} 条），请输入更具体的关键词缩小范围。
          </p>
        )}
      </section>
    );
  }

  // Editorial Front Page Mode (8 sections)
  const breakingArticles = articles.filter((a) => a.isBreaking).slice(0, 4);
  const topPool = articles.filter((a) => a.category === 'top-stories');
  const leadArticle =
    topPool.find((a) => a.imageUrl) || topPool[0] || articles[0] || null;
  const secondaryTop = topPool.filter((a) => a.id !== leadArticle?.id).slice(0, 5);
  const topClusters = clusters.slice(0, 4);

  const otherSections = CATEGORIES.filter((c) => c.id !== 'top-stories');

  return (
    <div className="space-y-8">
      {/* Breaking News Strip (only when breaking items exist) */}
      {breakingArticles.length > 0 && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/80 bg-red-50/70 dark:bg-red-950/30 p-3 sm:px-4">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent-red)] uppercase tracking-wider mb-2">
            <Flame className="w-4 h-4" />
            <span>突发快讯 · Breaking Wire</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {breakingArticles.map((a) => {
              const zh = translationCache[a.id]?.titleZh ?? a.titleZh;
              return (
                <a
                  key={a.id}
                  href={a.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onOpenArticle(a)}
                  className="flex items-start justify-between gap-2 text-xs sm:text-sm hover:text-[var(--accent-red)] transition"
                >
                  <span className="font-medium line-clamp-1">
                    <strong className="text-[var(--accent-red)] mr-1.5">{a.sourceShortName}</strong>
                    {translationMode !== 'off' && zh ? zh : a.title}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] font-tabular shrink-0">
                    {formatRelativeTime(a.publishedAt)}
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      )}

      {/* Section 1: 今日全球头条 (Hero Lead + Wire + Multi-Outlet Clusters) */}
      <section aria-labelledby="section-top-stories">
        <div className="newsroom-rule pt-3 mb-4 flex items-baseline justify-between gap-2">
          <div>
            <h2
              id="section-top-stories"
              className="font-editorial text-xl sm:text-2xl font-bold text-[var(--text-primary)]"
            >
              今日全球头条
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Top Global Stories · 多国顶级编辑部当日头版聚合
            </p>
          </div>
          <button
            type="button"
            onClick={() => onSelectCategory('top-stories')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-blue)] hover:underline cursor-pointer"
          >
            <span>查看全部</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Lead Story (7 cols) */}
          <div className="lg:col-span-7 space-y-4">
            {leadArticle && <ArticleCard {...sharedProps(leadArticle)} variant="lead" />}

            {/* Multi-Outlet Event Comparison Highlight Box */}
            {topClusters.length > 0 && (
              <div className="newsroom-surface border rounded-xl p-4">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex items-center gap-2">
                    <GitCompare className="w-4 h-4 text-[var(--accent-blue)]" />
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      同一事件多媒体对比焦点
                    </h3>
                  </div>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    基于标题实体与时间自动聚类
                  </span>
                </div>
                <div className="divide-y divide-[var(--border-hairline)]">
                  {topClusters.map((cl) => (
                    <button
                      key={cl.id}
                      type="button"
                      onClick={() => onOpenCluster(cl.id)}
                      className="w-full py-2.5 first:pt-0 last:pb-0 text-left flex items-start justify-between gap-3 group cursor-pointer"
                    >
                      <div className="min-w-0">
                        {translationMode !== 'off' && cl.titleZh ? (
                          <>
                            <p className="text-sm font-bold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)] line-clamp-2">
                              {cl.titleZh}
                            </p>
                            <p className="font-editorial text-xs text-[var(--text-muted)] mt-0.5 line-clamp-1">
                              {cl.title}
                            </p>
                          </>
                        ) : (
                          <p className="font-editorial text-sm font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent-blue)] line-clamp-2">
                            {cl.title}
                          </p>
                        )}
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/70 text-[var(--accent-blue)] text-[10px] font-semibold">
                            {cl.sourceCount} 家媒体报道
                          </span>
                          {cl.keywords.slice(0, 4).map((kw) => (
                            <span
                              key={kw}
                              className="text-[10px] px-1.5 py-0.5 rounded newsroom-subtle text-[var(--text-muted)]"
                            >
                              #{kw}
                            </span>
                          ))}
                        </div>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-blue)] shrink-0 mt-1" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Wire Column (5 cols) */}
          <div className="lg:col-span-5 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
              头条快报 · Headline Wire
            </div>
            {secondaryTop.map((a) => (
              <ArticleCard key={a.id} {...sharedProps(a)} variant="compact" />
            ))}
          </div>
        </div>
      </section>

      {/* Remaining 7 Editorial Sections */}
      {otherSections.map((section) => {
        const items = articles.filter((a) => a.category === section.id).slice(0, 6);
        if (items.length === 0) return null;

        return (
          <section key={section.id} aria-labelledby={`section-${section.id}`}>
            <div className="newsroom-rule-blue pt-3 mb-4 flex items-baseline justify-between gap-2">
              <div>
                <h2
                  id={`section-${section.id}`}
                  className="font-editorial text-lg sm:text-xl font-bold text-[var(--text-primary)]"
                >
                  {section.labelZh}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {section.labelEn} · {section.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectCategory(section.id)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent-blue)] hover:underline cursor-pointer shrink-0"
              >
                <span>进入板块</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((a) => (
                <ArticleCard key={a.id} {...sharedProps(a)} variant="standard" />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
