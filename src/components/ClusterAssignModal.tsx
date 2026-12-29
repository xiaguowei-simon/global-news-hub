import { useState } from 'react';
import { Layers, Plus, Unlink, X } from 'lucide-react';
import type { CategoryId, EventCluster, NewsArticle } from '../types/news';

interface ClusterAssignModalProps {
  article: NewsArticle | null;
  clusters: EventCluster[];
  onClose: () => void;
  onAssignToCluster: (articleId: string, clusterId: string | null) => void;
  onCreateAndAssign: (
    article: NewsArticle,
    title: string,
    category: CategoryId,
    keywords: string[]
  ) => void;
}

export function ClusterAssignModal({
  article,
  clusters,
  onClose,
  onAssignToCluster,
  onCreateAndAssign,
}: ClusterAssignModalProps) {
  const [newTitle, setNewTitle] = useState('');
  const [newKeywords, setNewKeywords] = useState('');

  if (!article) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const kws = newKeywords
      .split(/[,，\s]+/)
      .map((k) => k.trim())
      .filter(Boolean);
    onCreateAndAssign(article, newTitle.trim(), article.category, kws);
    setNewTitle('');
    setNewKeywords('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cluster-assign-title"
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="newsroom-surface border rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-[var(--accent-blue)]" />
            <h2 id="cluster-assign-title" className="font-editorial text-lg font-bold">
              手动调整事件归类
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="关闭"
            className="p-1 rounded hover:bg-[var(--bg-subtle)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-3 p-3 rounded-lg bg-[var(--bg-page)] border border-[var(--border-hairline)]">
          <div className="text-[11px] font-semibold text-[var(--accent-blue)]">
            {article.sourceName}
          </div>
          <p className="font-editorial text-sm font-bold mt-0.5">{article.title}</p>
        </div>

        {article.clusterId && (
          <button
            type="button"
            onClick={() => {
              onAssignToCluster(article.id, null);
              onClose();
            }}
            className="mt-3 w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-200 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 cursor-pointer"
          >
            <Unlink className="w-3.5 h-3.5" />
            <span>移出当前自动事件组（恢复独立报道）</span>
          </button>
        )}

        <div className="mt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-2">
            归入已有事件组
          </h3>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {clusters.slice(0, 20).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onAssignToCluster(article.id, c.id);
                  onClose();
                }}
                className={`w-full text-left p-2.5 rounded-lg border text-xs transition cursor-pointer ${
                  article.clusterId === c.id
                    ? 'border-[var(--accent-blue)] bg-blue-50/70 dark:bg-blue-950/50'
                    : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="font-semibold line-clamp-1">{c.title}</div>
                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  {c.sourceCount} 家媒体 · {c.articleIds.length} 篇
                </div>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleCreate} className="mt-4 pt-4 border-t border-[var(--border-hairline)] space-y-2.5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            或新建自定义事件组并归入
          </h3>
          <input
            type="text"
            required
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="新事件名称（如：欧洲央行利率决议）"
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)]"
          />
          <input
            type="text"
            value={newKeywords}
            onChange={(e) => setNewKeywords(e.target.value)}
            placeholder="关联关键词（逗号分隔，可选）"
            className="w-full px-3 py-2 text-sm rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-page)]"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--accent-blue)] text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>创建并归入该报道</span>
          </button>
        </form>
      </div>
    </div>
  );
}
