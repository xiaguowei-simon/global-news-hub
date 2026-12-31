import type { NewsArticle, TranslationMeta, TranslationSettings } from '../types/news';

export interface GlossaryHint {
  term: string;
  zh: string;
}

const GLOSSARY_ENTRIES: Array<[RegExp, string, string]> = [
  [/\bFederal Reserve\b|\bthe Fed\b/i, 'Fed', '美联储'],
  [/\bEuropean Central Bank\b|\bECB\b/i, 'ECB', '欧洲央行'],
  [/\bBank of England\b|\bBoE\b/i, 'BoE', '英格兰银行'],
  [/\bEuropean Union\b|\bEU\b/i, 'EU', '欧盟'],
  [/\bEuropean Commission\b/i, 'EC', '欧盟委员会'],
  [/\bNATO\b/i, 'NATO', '北约'],
  [/\bUnited Nations\b|\bUN\b/i, 'UN', '联合国'],
  [/\bWhite House\b/i, 'White House', '白宫'],
  [/\bCongress\b/i, 'Congress', '美国国会'],
  [/\bSenate\b/i, 'Senate', '参议院'],
  [/\bSupreme Court\b/i, 'Supreme Court', '最高法院'],
  [/\bParliament\b/i, 'Parliament', '议会'],
  [/\bIMF\b/i, 'IMF', '国际货币基金组织'],
  [/\bWorld Bank\b/i, 'World Bank', '世界银行'],
  [/\bWTO\b/i, 'WTO', '世贸组织'],
  [/\bOPEC\b/i, 'OPEC', '欧佩克'],
  [/\bG7\b/i, 'G7', '七国集团'],
  [/\bG20\b/i, 'G20', '二十国集团'],
  [/\bWall Street\b/i, 'Wall Street', '华尔街'],
  [/\bTreasury\b/i, 'Treasury', '财政部/美债'],
  [/\binterest rates?\b/i, 'Interest Rate', '利率'],
  [/\binflation\b/i, 'Inflation', '通胀'],
  [/\btariffs?\b/i, 'Tariff', '关税'],
  [/\bsanctions?\b/i, 'Sanctions', '制裁'],
  [/\bceasefire\b|\bcease-fire\b/i, 'Ceasefire', '停火协议'],
  [/\bsemiconductors?\b|\bchips?\b/i, 'Semiconductor', '芯片/半导体'],
  [/\bartificial intelligence\b|\bAI\b/i, 'AI', '人工智能'],
  [/\bclimate\b/i, 'Climate', '气候政策'],
  [/\brecession\b/i, 'Recession', '经济衰退'],
  [/\belections?\b/i, 'Election', '选举'],
  [/\bantitrust\b/i, 'Antitrust', '反垄断'],
  [/\bcrypto\b|\bbitcoin\b/i, 'Crypto', '加密货币'],
  [/\bIPO\b/i, 'IPO', '首次公开募股'],
  [/\bGDP\b/i, 'GDP', '国内生产总值'],
  [/\bUkraine\b/i, 'Ukraine', '乌克兰'],
  [/\bGaza\b/i, 'Gaza', '加沙'],
  [/\bMiddle East\b/i, 'Middle East', '中东'],
  [/\bChina\b|\bBeijing\b/i, 'China', '中国'],
  [/\bRussia\b|\bKremlin\b|\bMoscow\b/i, 'Russia', '俄罗斯'],
  [/\bGermany\b|\bBerlin\b/i, 'Germany', '德国'],
  [/\bFrance\b|\bParis\b/i, 'France', '法国'],
  [/\bBritain\b|\bUK\b|\bLondon\b/i, 'UK', '英国'],
];

export function extractGlossaryHints(text: string, maxHints = 4): GlossaryHint[] {
  const hints: GlossaryHint[] = [];
  const seen = new Set<string>();
  for (const [pattern, term, zh] of GLOSSARY_ENTRIES) {
    if (pattern.test(text) && !seen.has(zh)) {
      seen.add(zh);
      hints.push({ term, zh });
      if (hints.length >= maxHints) break;
    }
  }
  return hints;
}

export function buildExternalTranslateUrl(
  text: string,
  provider: 'google' | 'deepl' = 'google'
): string {
  const encoded = encodeURIComponent(text);
  if (provider === 'deepl') {
    return `https://www.deepl.com/translator#auto/zh-hans/${encoded}`;
  }
  return `https://translate.google.com/?sl=auto&tl=zh-CN&text=${encoded}&op=translate`;
}

/**
 * Browser-side real-time Chinese translation via CORS-enabled Google Translate
 * public endpoint. Used automatically as real-time fallback for any article
 * (e.g. historical archives) that does not yet have a pre-translated Chinese copy.
 */
export async function translateTextLiveToZh(
  text: string,
  sourceLang = 'auto'
): Promise<string> {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  const sl = ['en', 'fr', 'de', 'es'].includes(sourceLang) ? sourceLang : 'auto';
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(
    sl
  )}&tl=zh-CN&dt=t&q=${encodeURIComponent(clean)}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`实时翻译服务返回 HTTP ${res.status}`);
  }
  const data = (await res.json()) as unknown[];
  if (!Array.isArray(data) || !Array.isArray(data[0])) {
    throw new Error('实时翻译返回格式异常');
  }
  const translated = (data[0] as Array<unknown[]>)
    .map((seg) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
    .join('')
    .trim();
  if (!translated) {
    throw new Error('未获取到有效中文译文');
  }
  return translated;
}

/**
 * Translates a single headline via user-configured custom API (LibreTranslate or
 * OpenAI-compatible). Never fabricates translations when unconfigured.
 */
export async function translateHeadlineViaCustomApi(
  article: NewsArticle,
  settings: TranslationSettings
): Promise<{ titleZh: string; summaryZh?: string | null; meta: TranslationMeta }> {
  const endpoint = settings.endpointUrl.trim();
  if (!endpoint) {
    throw new Error(
      '尚未配置自定义翻译接口地址。可在设置中填写自建 LibreTranslate 或兼容接口，或直接使用内置实时中文翻译。'
    );
  }

  if (settings.providerType === 'libretranslate') {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q: article.title,
        source: 'auto',
        target: 'zh',
        format: 'text',
        ...(settings.apiKey.trim() ? { api_key: settings.apiKey.trim() } : {}),
      }),
    });
    if (!res.ok) {
      throw new Error(`翻译接口返回 HTTP ${res.status}`);
    }
    const data = (await res.json()) as { translatedText?: string };
    const translated = data.translatedText?.trim();
    if (!translated) throw new Error('翻译接口未返回有效译文');
    return {
      titleZh: translated,
      meta: {
        provider: 'LibreTranslate (用户自定义)',
        translatedAt: new Date().toISOString(),
      },
    };
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (settings.apiKey.trim()) {
    headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
  }
  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: settings.model.trim() || 'gpt-4o-mini',
      temperature: 0.1,
      messages: [
        {
          role: 'system',
          content:
            '你是专业国际新闻编辑。请将给定新闻标题准确、克制地翻译为简体中文，只输出译文本身，不要添加解释或引号。',
        },
        { role: 'user', content: article.title },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`自定义翻译 API 返回 HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const translated = data.choices?.[0]?.message?.content?.trim();
  if (!translated) throw new Error('自定义翻译 API 未返回有效内容');
  return {
    titleZh: translated,
    meta: {
      provider: `自定义 API (${settings.model || 'LLM'})`,
      translatedAt: new Date().toISOString(),
    },
  };
}

/**
 * Unified real-time article translation: uses custom API when explicitly
 * configured, otherwise calls live Google Translate directly for both title & summary.
 */
export async function translateArticleRealtime(
  article: NewsArticle,
  settings: TranslationSettings
): Promise<{ titleZh: string; summaryZh: string | null; meta: TranslationMeta }> {
  if (settings.mode === 'custom-api' && settings.endpointUrl.trim()) {
    const custom = await translateHeadlineViaCustomApi(article, settings);
    return {
      titleZh: custom.titleZh,
      summaryZh: custom.summaryZh ?? article.summaryZh ?? null,
      meta: custom.meta,
    };
  }

  const [titleZh, summaryZh] = await Promise.all([
    translateTextLiveToZh(article.title, article.language),
    article.summary
      ? translateTextLiveToZh(article.summary, article.language).catch(() => null)
      : Promise.resolve(null),
  ]);

  return {
    titleZh,
    summaryZh,
    meta: {
      provider: 'Google 实时机器翻译（客户端实时）',
      translatedAt: new Date().toISOString(),
    },
  };
}
