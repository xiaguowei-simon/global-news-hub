import type {
  CategoryId,
  ClusterOverrideState,
  EventCluster,
  NewsArticle,
  TrackedEvent,
} from '../types/news';

export interface ResolvedClusterData {
  articles: NewsArticle[];
  clusters: EventCluster[];
  clusterById: Record<string, EventCluster>;
  articlesByClusterId: Record<string, NewsArticle[]>;
}

/**
 * Applies user's manual cluster overrides (assign, detach, rename, custom groups)
 * cleanly on top of automatic clustering results.
 */
export function resolveClustersWithOverrides(
  rawArticles: NewsArticle[],
  rawClusters: EventCluster[],
  overrides: ClusterOverrideState
): ResolvedClusterData {
  const clusterMetaMap = new Map<
    string,
    {
      id: string;
      title: string;
      titleZh: string | null;
      keywords: string[];
      category: CategoryId;
      isUserCustomized: boolean;
    }
  >();

  for (const c of rawClusters) {
    const customTitle = overrides.renamedClusters[c.id];
    clusterMetaMap.set(c.id, {
      id: c.id,
      title: customTitle || c.title,
      titleZh: customTitle ? null : c.titleZh,
      keywords: c.keywords,
      category: c.category,
      isUserCustomized: Boolean(customTitle),
    });
  }

  for (const custom of overrides.customClusters) {
    clusterMetaMap.set(custom.id, {
      id: custom.id,
      title: overrides.renamedClusters[custom.id] || custom.title,
      titleZh: null,
      keywords: custom.keywords,
      category: custom.category,
      isUserCustomized: true,
    });
  }

  const articles: NewsArticle[] = rawArticles.map((article) => {
    const hasOverride = Object.prototype.hasOwnProperty.call(
      overrides.articleAssignments,
      article.id
    );
    const resolvedClusterId = hasOverride
      ? overrides.articleAssignments[article.id]
      : article.clusterId;

    const validClusterId =
      resolvedClusterId && clusterMetaMap.has(resolvedClusterId) ? resolvedClusterId : null;

    return {
      ...article,
      clusterId: validClusterId,
    };
  });

  const articlesByClusterId: Record<string, NewsArticle[]> = {};
  for (const a of articles) {
    if (!a.clusterId) continue;
    if (!articlesByClusterId[a.clusterId]) {
      articlesByClusterId[a.clusterId] = [];
    }
    articlesByClusterId[a.clusterId].push(a);
  }

  const clusters: EventCluster[] = [];
  for (const [id, meta] of clusterMetaMap.entries()) {
    const members = (articlesByClusterId[id] || []).sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt)
    );
    const isCustom = overrides.customClusters.some((c) => c.id === id);
    const uniqueSources = Array.from(new Set(members.map((m) => m.sourceId)));

    // Keep automatic clusters if at least 2 articles remain (or 2+ outlets), always keep user custom clusters
    if (!isCustom && members.length < 2) continue;

    const latestAt =
      members.length > 0
        ? members[0].publishedAt
        : overrides.customClusters.find((c) => c.id === id)?.createdAt || new Date().toISOString();

    const wasTouched =
      meta.isUserCustomized ||
      members.some((m) =>
        Object.prototype.hasOwnProperty.call(overrides.articleAssignments, m.id)
      );

    clusters.push({
      id,
      title: meta.title,
      titleZh: meta.titleZh,
      keywords: meta.keywords,
      category: members[0]?.category ?? meta.category,
      articleIds: members.map((m) => m.id),
      sourceIds: uniqueSources,
      sourceCount: uniqueSources.length,
      updatedAt: latestAt,
      isMajor: uniqueSources.length >= 3,
      isUserCustomized: wasTouched,
    });
  }

  clusters.sort(
    (a, b) => b.sourceCount - a.sourceCount || b.updatedAt.localeCompare(a.updatedAt)
  );

  const clusterById: Record<string, EventCluster> = {};
  for (const c of clusters) {
    clusterById[c.id] = c;
  }

  return {
    articles,
    clusters,
    clusterById,
    articlesByClusterId,
  };
}

/**
 * Matches articles against a user-tracked major event (by linked cluster ID or keywords).
 */
export function matchTrackedEventArticles(
  event: TrackedEvent,
  articles: NewsArticle[]
): NewsArticle[] {
  const kwList = event.keywords
    .map((k) => k.trim().toLowerCase())
    .filter((k) => k.length >= 2);

  return articles
    .filter((a) => {
      if (event.linkedClusterId && a.clusterId === event.linkedClusterId) return true;
      if (kwList.length === 0) return false;
      const hay = `${a.title} ${a.titleZh || ''} ${a.summary} ${a.summaryZh || ''} ${a.tags.join(' ')}`.toLowerCase();
      return kwList.some((kw) => hay.includes(kw));
    })
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function getContentTypeBadge(contentType: NewsArticle['contentType']): {
  label: string;
  tone: 'fact' | 'analysis' | 'opinion';
} {
  switch (contentType) {
    case 'opinion':
      return { label: '评论/专栏', tone: 'opinion' };
    case 'analysis':
      return { label: '深度分析', tone: 'analysis' };
    default:
      return { label: '事实报道', tone: 'fact' };
  }
}
