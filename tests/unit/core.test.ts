import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  clusterArticles,
  parseFeedXml,
  tokenizeHeadline,
} from '../../scripts/fetch-feeds.mjs';
import {
  getContentTypeBadge,
  matchTrackedEventArticles,
  resolveClustersWithOverrides,
} from '../../src/lib/clustering';
import {
  buildExternalTranslateUrl,
  extractGlossaryHints,
  translateHeadlineViaCustomApi,
} from '../../src/lib/translation';
import type { EventCluster, NewsArticle, TrackedEvent } from '../../src/types/news';

describe('Media Catalog Integrity (36 Global Outlets incl. China)', () => {
  const catalogPath = path.resolve(process.cwd(), 'scripts/media-catalog.json');
  const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));

  it('contains all 36 outlets across China (10), US (10), UK (8), Europe (8)', () => {
    expect(catalog.length).toBe(36);
    expect(catalog.filter((s: { region: string }) => s.region === 'china').length).toBe(10);
    expect(catalog.filter((s: { region: string }) => s.region === 'us').length).toBe(10);
    expect(catalog.filter((s: { region: string }) => s.region === 'uk').length).toBe(8);
    expect(catalog.filter((s: { region: string }) => s.region === 'europe').length).toBe(8);
  });

  it('marks unavailable outlets honestly with zero fabricated feeds and valid website URLs', () => {
    for (const s of catalog) {
      expect(s.website).toMatch(/^https:\/\//);
      expect(s.statusReason.length).toBeGreaterThan(5);
      if (s.status === 'unavailable') {
        expect(s.feeds).toEqual([]);
      } else {
        expect(s.feeds.length).toBeGreaterThan(0);
        for (const f of s.feeds) {
          expect(f.url).toMatch(/^https?:\/\//);
        }
      }
    }
  });
});

describe('RSS / Atom / RDF Feed Parser', () => {
  const mockSource = {
    id: 'bbc',
    name: 'BBC News',
    zhName: '英国广播公司',
    shortName: 'BBC',
    country: 'UK',
    countryZh: '英国',
    region: 'uk',
    language: 'en',
    paywallType: 'free',
  };

  it('parses RSS 2.0 items, strips HTML, classifies opinion vs news, and drops stale items', () => {
    const now = Date.parse('2026-12-28T12:00:00Z');
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
        <channel>
          <item>
            <title>ECB signals steady rates amid European inflation cooling</title>
            <link>https://www.bbc.com/news/world-europe-123</link>
            <description><![CDATA[<p>Central bank policymakers kept rates unchanged.</p>]]></description>
            <pubDate>Mon, 28 Dec 2026 10:00:00 GMT</pubDate>
            <media:thumbnail url="https://ichef.bbci.co.uk/news/1024/sample.jpg" />
          </item>
          <item>
            <title>Opinion: Why European fiscal rules need reform</title>
            <link>https://www.bbc.com/news/opinion/fiscal-rules</link>
            <description>Editorial commentary.</description>
            <pubDate>Mon, 28 Dec 2026 09:00:00 GMT</pubDate>
          </item>
          <item>
            <title>Stale 2023 Headline That Must Be Excluded</title>
            <link>https://www.bbc.com/news/old-2023</link>
            <pubDate>Wed, 05 Apr 2023 10:00:00 GMT</pubDate>
          </item>
        </channel>
      </rss>`;

    const items = parseFeedXml(
      xml,
      mockSource,
      { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'world', label: 'World' },
      now
    );

    expect(items.length).toBe(2);
    expect(items[0].summary).toBe('Central bank policymakers kept rates unchanged.');
    expect(items[0].imageUrl).toBe('https://ichef.bbci.co.uk/news/1024/sample.jpg');
    expect(items[0].contentType).toBe('news');
    expect(items[0].titleZh).toBeNull(); // Never fakes AI translation!
    expect(items[1].contentType).toBe('opinion');
  });

  it('parses RDF 1.0 feeds (used by Deutsche Welle)', () => {
    const now = Date.parse('2026-12-28T12:00:00Z');
    const rdf = `<?xml version="1.0" encoding="UTF-8"?>
      <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns:dc="http://purl.org/dc/elements/1.1/">
        <item>
          <title>Germany unveils winter energy grid investment</title>
          <link>https://www.dw.com/en/germany-grid/a-999</link>
          <description>Grid expansion plan announced in Berlin.</description>
          <dc:date>2026-12-28T11:00:00Z</dc:date>
        </item>
      </rdf:RDF>`;

    const items = parseFeedXml(
      rdf,
      { ...mockSource, id: 'dw', name: 'Deutsche Welle', shortName: 'DW' },
      { url: 'https://rss.dw.com/rdf/rss-en-eu', category: 'europe', label: 'Europe' },
      now
    );
    expect(items.length).toBe(1);
    expect(items[0].title).toContain('Germany unveils');
  });
});

describe('Multi-Outlet Event Clustering & Manual Overrides', () => {
  const baseArticle = (overrides: Partial<NewsArticle>): NewsArticle => ({
    id: 'a1',
    sourceId: 'nyt',
    sourceName: 'The New York Times',
    sourceShortName: 'NYT',
    sourceZhName: '纽约时报',
    country: 'US',
    countryZh: '美国',
    region: 'us',
    language: 'en',
    paywallType: 'metered',
    title: 'Singapore charges Megaspeed executives in Nvidia semiconductor diversion case',
    titleZh: null,
    translationMeta: null,
    summary: '',
    url: 'https://example.com/1',
    imageUrl: null,
    author: null,
    publishedAt: '2026-12-28T10:00:00Z',
    category: 'tech',
    feedLabel: 'Tech',
    tags: [],
    contentType: 'news',
    angleLabel: 'Tech · 新闻报道',
    isBreaking: false,
    clusterId: null,
    ...overrides,
  });

  it('clusters same-event articles from distinct outlets without grouping unrelated stories', () => {
    const articles = [
      baseArticle({ id: 'a1', sourceId: 'nyt', title: 'Singapore charges Megaspeed in Nvidia chip diversion case' }),
      baseArticle({ id: 'a2', sourceId: 'ft', title: 'Megaspeed charged in Singapore over Nvidia chip diversion probe' }),
      baseArticle({ id: 'a3', sourceId: 'bbc', title: 'London symphony orchestra announces spring concert season' }),
    ];

    const clusters = clusterArticles(articles);
    expect(clusters.length).toBe(1);
    expect(clusters[0].sourceCount).toBe(2);
    expect(clusters[0].articleIds.sort()).toEqual(['a1', 'a2']);
    expect(tokenizeHeadline('Fed cuts rates')).toContain('fed');
  });

  it('supports manual detach, rename, and custom cluster assignment', () => {
    const a1 = baseArticle({ id: 'a1', sourceId: 'nyt', clusterId: 'evt-1' });
    const a2 = baseArticle({ id: 'a2', sourceId: 'ft', clusterId: 'evt-1' });
    const a3 = baseArticle({ id: 'a3', sourceId: 'bbc', clusterId: null });

    const autoCluster: EventCluster = {
      id: 'evt-1',
      title: 'Auto Event',
      titleZh: null,
      keywords: ['nvidia', 'singapore'],
      category: 'tech',
      articleIds: ['a1', 'a2'],
      sourceIds: ['nyt', 'ft'],
      sourceCount: 2,
      updatedAt: '2026-12-28T10:00:00Z',
      isMajor: false,
    };

    const resolved = resolveClustersWithOverrides([a1, a2, a3], [autoCluster], {
      articleAssignments: { a2: null, a3: 'custom-1' },
      renamedClusters: { 'custom-1': 'Custom Research Event' },
      customClusters: [
        {
          id: 'custom-1',
          title: 'Initial Name',
          category: 'world',
          keywords: ['custom'],
          createdAt: '2026-12-28T11:00:00Z',
        },
      ],
    });

    // evt-1 had a2 detached so <2 members left -> dissolved automatically
    expect(resolved.clusterById['evt-1']).toBeUndefined();
    expect(resolved.clusterById['custom-1'].title).toBe('Custom Research Event');
    expect(resolved.articlesByClusterId['custom-1'].map((x) => x.id)).toEqual(['a3']);
  });

  it('matches tracked events by linked cluster or keyword', () => {
    const a1 = baseArticle({ id: 'a1', title: 'Federal Reserve holds interest rates steady' });
    const a2 = baseArticle({ id: 'a2', title: 'Museum opens winter sculpture show' });
    const ev: TrackedEvent = {
      id: 'trk-1',
      title: 'Fed Policy',
      keywords: ['Federal Reserve', 'interest rates'],
      linkedClusterId: null,
      notes: '',
      createdAt: '2026-12-28T10:00:00Z',
    };
    const matched = matchTrackedEventArticles(ev, [a1, a2]);
    expect(matched.map((x) => x.id)).toEqual(['a1']);
    expect(getContentTypeBadge('opinion').tone).toBe('opinion');
  });
});

describe('Honest Chinese Reading Assistance', () => {
  it('extracts offline bilingual terminology hints cleanly', () => {
    const hints = extractGlossaryHints('Federal Reserve and ECB discuss AI and tariffs');
    const zhTerms = hints.map((h) => h.zh);
    expect(zhTerms).toContain('美联储');
    expect(zhTerms).toContain('欧洲央行');
    expect(zhTerms).toContain('人工智能');
  });

  it('refuses to fabricate translations when custom endpoint is not configured', async () => {
    const dummyArticle = { title: 'Test headline' } as NewsArticle;
    await expect(
      translateHeadlineViaCustomApi(dummyArticle, {
        mode: 'custom-api',
        providerType: 'libretranslate',
        endpointUrl: '',
        apiKey: '',
        model: '',
      })
    ).rejects.toThrow(/尚未配置自定义翻译接口/);

    expect(buildExternalTranslateUrl('Hello world', 'google')).toContain('translate.google.com');
  });

  it('ensures 100% of live snapshot and demo snapshot articles have real Chinese titles', () => {
    const latestPath = path.resolve(process.cwd(), 'public/data/latest.json');
    const latest = JSON.parse(fs.readFileSync(latestPath, 'utf8'));
    expect(latest.articles.length).toBeGreaterThan(0);
    const missingLive = latest.articles.filter(
      (a: { titleZh?: string | null }) => !a.titleZh || !a.titleZh.trim()
    );
    expect(missingLive.length).toBe(0);

    const demoPath = path.resolve(process.cwd(), 'public/data/demo.json');
    const demo = JSON.parse(fs.readFileSync(demoPath, 'utf8'));
    const missingDemo = demo.articles.filter(
      (a: { titleZh?: string | null; summaryZh?: string | null }) => !a.titleZh || !a.summaryZh
    );
    expect(missingDemo.length).toBe(0);
  });
});
