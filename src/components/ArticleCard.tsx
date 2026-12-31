import { useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Circle,
  ExternalLink,
  GitCompare,
  Languages,
  Layers,
  Loader2,
} from 'lucide-react';
import {
  CATEGORY_MAP,
  type EventCluster,
  type NewsArticle,
  type TranslationMode,
} from '../types/news';
import { formatPaywallLabel, formatRelativeTime } from '../lib/formatters';
import { getContentTypeBadge } from '../lib/clustering';
import { buildExternalTranslateUrl, extractGlossaryHints } from '../lib/translation';
import type { CachedTranslation } from '../lib/storage';

interface ArticleCardProps {
  article: NewsArticle;
  variant?: 'lead' | 'standard' | 'compact';
  isBookmarked: boolean;
  isRead: boolean;
  cluster?: EventCluster;
  translationMode: TranslationMode;
  cachedTranslation?: CachedTranslation;
  onToggleBookmark: (article: NewsArticle) => void;
  onToggleRead: (articleId: string) => void;
  onOpenArticle: (article: NewsArticle) => void;
  onOpenCluster?: (clusterId: string) => void;
  onAssignCluster?: (article: NewsArticle) => void;
  onRequestTranslate?: (article: NewsArticle) => Promise<void>;
}

export function ArticleCard({
  article,
  variant = 'standard',
  isBookmarked,
  isRead,
  cluster,
  translationMode,
  cachedTranslation,
  onToggleBookmark,
  onToggleRead,
  onOpenArticle,
  onOpenCluster,
  onAssignCluster,
  onRequestTranslate,
}: ArticleCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translateErr, setTranslateErr] = useState<string | null>(null);

  const effectiveTitleZh = cachedTranslation?.titleZh ?? article.titleZh;
  const effectiveSummaryZh = cachedTranslation?.summaryZh ?? article.summaryZh ?? null;
  const isNativeZh =
    article.language === 'zh' ||
    (Boolean(effectiveTitleZh) && effectiveTitleZh?.trim() === article.title.trim());
  const showZh = translationMode !== 'off';
  const zhFirst = translationMode === 'bilingual-zh-first' || translationMode === 'custom-api';

  const glossaryHints =
    showZh && !effectiveTitleZh
      ? extractGlossaryHints(article.title, variant === 'compact' ? 2 : 3)
      : [];

  const contentBadge = getContentTypeBadge(article.contentType);
  const paywall = formatPaywallLabel(article.paywallType);
  const categoryMeta = CATEGORY_MAP[article.category];

  const handleTranslateClick = async () => {
    if (!onRequestTranslate) return;
    setTranslateErr(null);
    setIsTranslating(true);
    try {
      await onRequestTranslate(article);
    } catch (err) {
      setTranslateErr(err instanceof Error ? err.message : '实时翻译请求失败');
    } finally {
      setIsTranslating(false);
    }
  };

  const showImage = Boolean(article.imageUrl && !imgFailed && variant !== 'compact');

  const headlineSizeClass =
    variant === 'lead'
      ? 'text-xl sm:text-2xl lg:text-[26px]'
      : variant === 'compact'
      ? 'text-sm sm:text-[15px]'
      : 'text-base sm:text-[17px]';

  return (
    <article
      className={`group newsroom-surface border rounded-xl transition-all hover:border-[var(--border-strong)] ${
        variant === 'lead'
          ? 'p-4 sm:p-6 shadow-xs'
          : variant === 'compact'
          ? 'p-3'
          : 'p-4 flex flex-col justify-between'
      } ${isRead ? 'opacity-75' : ''}`}
    >
      <div>
        {/* Meta Top Bar */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] mb-2">
          {article.isBreaking && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--accent-red)] text-white font-bold uppercase tracking-wider text-[10px]">
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              突发
            </span>
          )}
          <span className="font-bold tracking-wide text-[var(--accent-blue)]">
            {article.sourceShortName}
          </span>
          <span className="text-[var(--text-muted)]">· {article.countryZh}</span>
          <span
            className={`px-1.5 py-0.5 rounded border text-[10px] ${
              contentBadge.tone === 'opinion'
                ? 'bg-purple-50 text-purple-800 border-purple-200 dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-800'
                : contentBadge.tone === 'analysis'
                ? 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800'
                : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700'
            }`}
          >
            {contentBadge.label}
          </span>
          <span className={`px-1.5 py-0.5 rounded border text-[10px] ${paywall.className}`}>
            {paywall.label}
          </span>
          <span className="ml-auto text-[var(--text-muted)] font-tabular">
            {formatRelativeTime(article.publishedAt)}
          </span>
        </div>

        {/* Optional RSS Image for Lead or Standard */}
        {showImage && article.imageUrl && (
          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpenArticle(article)}
            className={`block overflow-hidden rounded-lg mb-3 bg-[var(--bg-subtle)] ${
              variant === 'lead' ? 'aspect-[16/9]' : 'aspect-[16/9] max-h-44'
            }`}
          >
            <img
              src={article.imageUrl}
              alt={effectiveTitleZh || article.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </a>
        )}

        {/* Bilingual Headline Block (Always preserves original title; avoids duplicating native Chinese titles!) */}
        {isNativeZh ? (
          <h3 className={`font-bold leading-snug text-[var(--text-primary)] ${headlineSizeClass}`}>
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => onOpenArticle(article)}
              className="hover:text-[var(--accent-blue)] transition-colors"
            >
              {article.title}
            </a>
          </h3>
        ) : showZh && effectiveTitleZh && zhFirst ? (
          <>
            <h3 className={`font-bold leading-snug text-[var(--text-primary)] ${headlineSizeClass}`}>
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onOpenArticle(article)}
                className="hover:text-[var(--accent-blue)] transition-colors"
              >
                {effectiveTitleZh}
              </a>
            </h3>
            <p className="mt-1 font-editorial text-xs sm:text-[13px] text-[var(--text-muted)] leading-snug">
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onOpenArticle(article)}
                className="hover:underline"
              >
                {article.title}
              </a>
            </p>
          </>
        ) : (
          <>
            <h3
              className={`font-editorial font-bold leading-snug text-[var(--text-primary)] ${headlineSizeClass}`}
            >
              <a
                href={article.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => onOpenArticle(article)}
                className="hover:text-[var(--accent-blue)] transition-colors"
              >
                {article.title}
              </a>
            </h3>
            {showZh && effectiveTitleZh && (
              <div className="mt-1.5 pl-2.5 border-l-2 border-blue-400/70">
                <p className="text-xs sm:text-sm font-medium text-[var(--text-secondary)] leading-relaxed">
                  {effectiveTitleZh}
                </p>
              </div>
            )}
          </>
        )}

        {/* Offline Glossary Hints when live translation hasn't arrived yet */}
        {glossaryHints.length > 0 && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <span className="text-[10px] text-[var(--text-muted)]">术语参考:</span>
            {glossaryHints.map((h) => (
              <span
                key={h.term}
                className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50/80 dark:bg-blue-950/50 text-blue-800 dark:text-blue-200 border border-blue-200/70 dark:border-blue-800/70"
              >
                {h.term} → {h.zh}
              </span>
            ))}
          </div>
        )}

        {/* Summary (Chinese translated summary when available + original fallback) */}
        {(effectiveSummaryZh || article.summary) && variant !== 'compact' && (
          <div className="mt-2 space-y-1">
            {showZh && effectiveSummaryZh ? (
              <>
                <p
                  className={`text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed ${
                    variant === 'lead' ? 'line-clamp-3' : 'line-clamp-2'
                  }`}
                >
                  {effectiveSummaryZh}
                </p>
                {variant === 'lead' && !isNativeZh && article.summary && effectiveSummaryZh !== article.summary && (
                  <p className="text-xs text-[var(--text-muted)] leading-relaxed line-clamp-2">
                    {article.summary}
                  </p>
                )}
              </>
            ) : (
              article.summary && (
                <p
                  className={`text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed ${
                    variant === 'lead' ? 'line-clamp-3' : 'line-clamp-2'
                  }`}
                >
                  {article.summary}
                </p>
              )
            )}
          </div>
        )}

        {translateErr && (
          <p className="mt-1.5 text-[11px] text-red-600 dark:text-red-400">{translateErr}</p>
        )}
      </div>

      {/* Footer Actions */}
      <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 rounded newsroom-subtle text-[11px] text-[var(--text-secondary)] truncate">
            {categoryMeta?.labelZh ?? article.category}
          </span>
          {cluster && onOpenCluster && (
            <button
              type="button"
              onClick={() => onOpenCluster(cluster.id)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/70 text-[var(--accent-blue)] font-medium text-[11px] hover:underline cursor-pointer"
            >
              <GitCompare className="w-3 h-3" />
              多源对比 ({cluster.sourceCount}家)
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          {showZh && !effectiveTitleZh && onRequestTranslate ? (
            <button
              type="button"
              onClick={handleTranslateClick}
              disabled={isTranslating}
              title="立即实时翻译为中文"
              className="inline-flex items-center gap-1 px-1.5 py-1 rounded hover:bg-[var(--bg-subtle)] text-[var(--accent-blue)] text-[11px] font-medium transition cursor-pointer disabled:opacity-50"
            >
              {isTranslating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Languages className="w-3.5 h-3.5" />
              )}
              <span>{isTranslating ? '翻译中' : '实时翻译'}</span>
            </button>
          ) : (
            <a
              href={buildExternalTranslateUrl(article.title, 'google')}
              target="_blank"
              rel="noopener noreferrer"
              title="在 Google 翻译中核对原文"
              className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-blue)] transition"
            >
              <Languages className="w-3.5 h-3.5" />
            </a>
          )}

          {onAssignCluster && (
            <button
              type="button"
              onClick={() => onAssignCluster(article)}
              title="手动归类或调整所属事件组"
              className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-blue)] transition cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onToggleRead(article.id)}
            title={isRead ? '标为未读' : '标为已读'}
            aria-label={isRead ? '标为未读' : '标为已读'}
            className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-emerald-600 transition cursor-pointer"
          >
            {isRead ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <Circle className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => onToggleBookmark(article)}
            title={isBookmarked ? '取消收藏' : '收藏报道'}
            aria-label={isBookmarked ? '取消收藏' : '收藏报道'}
            className="p-1.5 rounded hover:bg-[var(--bg-subtle)] text-[var(--text-muted)] hover:text-amber-500 transition cursor-pointer"
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${
                isBookmarked ? 'fill-amber-500 text-amber-500' : ''
              }`}
            />
          </button>

          <a
            href={article.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpenArticle(article)}
            className="inline-flex items-center gap-1 ml-1 px-2 py-1 rounded text-[11px] font-medium text-[var(--accent-blue)] hover:bg-blue-50 dark:hover:bg-blue-950/50 transition"
          >
            <span>原文</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </article>
  );
}
