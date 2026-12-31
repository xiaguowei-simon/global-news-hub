import { Bookmark, Download, ExternalLink, History, Trash2 } from 'lucide-react';
import {
  CATEGORY_MAP,
  type EventCluster,
  type NewsArticle,
  type ReadingHistoryEntry,
  type TranslationMode,
} from '../types/news';
import type { CachedTranslation } from '../lib/storage';
import { ArticleCard } from './ArticleCard';
import { formatExactTimestamp } from '../lib/formatters';

interface SavedViewProps {
  bookmarks: Record<string, NewsArticle>;
  readIdSet: Set<string>;
  clusterById: Record<string, EventCluster>;
  translationMode: TranslationMode;
  translationCache: Record<string, CachedTranslation>;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleRead: (articleId: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onOpenCluster: (clusterId: string) => void;
  onAssignCluster: (article: NewsArticle) => void;
  onRequestTranslate: (article: NewsArticle) => Promise<void>;
}

export function SavedView({
  bookmarks,
  readIdSet,
  clusterById,
  translationMode,
  translationCache,
  onToggleBookmark,
  onToggleRead,
  onOpenArticle,
  onOpenCluster,
  onAssignCluster,
  onRequestTranslate,
}: SavedViewProps) {
  const list = Object.values(bookmarks).sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt)
  );

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(list, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `global-news-hub-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <div className="newsroom-surface border rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bookmark className="w-5 h-5 text-amber-500" />
          <div>
            <h2 className="font-editorial text-lg font-bold">
              我的收藏夹 ({list.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              所有收藏报道均完整保存在本地浏览器，即使 RSS 滚动更新也不会丢失。
            </p>
          </div>
        </div>

        {list.length > 0 && (
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-medium hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>导出 JSON</span>
          </button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="newsroom-surface border rounded-xl p-10 text-center text-sm text-[var(--text-muted)]">
          暂无收藏新闻。点击任意新闻卡片右下角的书签图标即可加入收藏夹。
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {list.map((article) => (
            <ArticleCard
              key={article.id}
              article={article}
              isBookmarked
              isRead={readIdSet.has(article.id)}
              cluster={article.clusterId ? clusterById[article.clusterId] : undefined}
              translationMode={translationMode}
              cachedTranslation={translationCache[article.id]}
              onToggleBookmark={onToggleBookmark}
              onToggleRead={onToggleRead}
              onOpenArticle={onOpenArticle}
              onOpenCluster={onOpenCluster}
              onAssignCluster={onAssignCluster}
              onRequestTranslate={onRequestTranslate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

interface HistoryViewProps {
  history: ReadingHistoryEntry[];
  onClearHistory: () => void;
}

export function HistoryView({ history, onClearHistory }: HistoryViewProps) {
  return (
    <div className="space-y-4">
      <div className="newsroom-surface border rounded-xl p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <History className="w-5 h-5 text-[var(--accent-blue)]" />
          <div>
            <h2 className="font-editorial text-lg font-bold">
              阅读历史 ({history.length})
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              仅存储在当前设备本地，不上传任何服务器或第三方统计服务。
            </p>
          </div>
        </div>

        {history.length > 0 && (
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>清空历史</span>
          </button>
        )}
      </div>

      {history.length === 0 ? (
        <div className="newsroom-surface border rounded-xl p-10 text-center text-sm text-[var(--text-muted)]">
          暂无阅读历史。点击任意新闻标题或「原文」链接后将自动记录。
        </div>
      ) : (
        <div className="newsroom-surface border rounded-xl divide-y divide-[var(--border-hairline)]">
          {history.map((item, idx) => (
            <div
              key={`${item.articleId}-${idx}`}
              className="p-3.5 flex items-start justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)] mb-0.5">
                  <span className="font-bold text-[var(--accent-blue)]">
                    {item.sourceShortName}
                  </span>
                  <span>{CATEGORY_MAP[item.category]?.labelZh ?? item.category}</span>
                  <span className="font-tabular">阅读于 {formatExactTimestamp(item.readAt)}</span>
                </div>
                {item.titleZh && item.titleZh.trim() !== item.title.trim() ? (
                  <>
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)] block"
                    >
                      {item.titleZh}
                    </a>
                    <p className="font-editorial text-xs text-[var(--text-muted)] mt-0.5">
                      {item.title}
                    </p>
                  </>
                ) : (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-editorial text-sm sm:text-base font-bold text-[var(--text-primary)] hover:text-[var(--accent-blue)]"
                  >
                    {item.title}
                  </a>
                )}
              </div>
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 text-[var(--text-muted)] hover:text-[var(--accent-blue)] shrink-0"
                title="再次打开原文"
              >
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
