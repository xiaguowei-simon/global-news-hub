import type { EventCluster, NewsArticle } from '../src/types/news';

export function tokenizeHeadline(text: string): string[];
export function clusterArticles(articles: NewsArticle[]): EventCluster[];
export function parseFeedXml(
  xmlText: string,
  source: {
    id: string;
    name: string;
    zhName: string;
    shortName: string;
    country: string;
    countryZh: string;
    region: string;
    language: string;
    paywallType: string;
  },
  feed: { url: string; category: string; label: string },
  nowMs?: number
): NewsArticle[];
