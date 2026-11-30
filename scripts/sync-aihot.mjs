import { readFile, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const USER_AGENT = 'ai-hub-sync/0.1 (+https://ai-hub.anjing.cc)';
const ETAG_CACHE_FILE = 'public/data/.aihot-etags.json';

async function loadEtags() {
  try {
    return JSON.parse(await readFile(ETAG_CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

async function fetchAihot(url, expectJson = true) {
  const res = await fetch(url, {
    headers: {
      Accept: expectJson ? 'application/json' : 'text/markdown, text/plain;q=0.9, */*;q=0.8',
      'Accept-Encoding': 'gzip, br',
      'User-Agent': USER_AGENT
    },
    signal: AbortSignal.timeout(20000)
  });
  if (res.status === 429) {
    const retryAfter = res.headers.get('retry-after') || 'unknown';
    throw new Error(`Rate limited (429) on ${url}, retry-after=${retryAfter}`);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${url}`);
  }
  const body = expectJson ? await res.json() : await res.text();
  return { body, etag: res.headers.get('etag') || null };
}

function cleanSourceName(raw = '') {
  return String(raw)
    .replace(/[（(][^）)]*[）)]/g, '')
    .replace(/^X：/, 'X · ')
    .replace(/^公众号：/, '')
    .replace(/自有模型与设计产品$/, '')
    .replace(/模型\s*\/\s*.*$/, '')
    .replace(/官方文章$|应用发布说明$/, '')
    .replace(/：HuggingFace 新模型$/, '')
    .replace(/：Research Feed$/, '')
    .replace(/：Blog$/, '')
    .replace(/·人工智能$/, '')
    .trim();
}

function sanitizeNewsItem(item) {
  return {
    id: item.id,
    title: String(item.title || '').trim(),
    category: item.category || 'general',
    score: typeof item.score === 'number' ? item.score : null,
    publishedAt: item.publishedAt || item.discoveredAt || null,
    discoveredAt: item.discoveredAt || null,
    sourceName: cleanSourceName(item.source?.name || ''),
    originalUrl: item.links?.original || item.links?.aihot || 'https://aihot.news/',
    canonicalUrl: item.links?.aihot || 'https://aihot.news/',
    attribution: item.attribution || { name: 'AIHOT', url: item.links?.aihot || 'https://aihot.news/' }
  };
}

function sanitizeHotItem(item) {
  const rawSource = item.source?.name || item.sourceNames?.[0] || '';
  return {
    rank: item.rank,
    id: item.id,
    storyPublicId: item.storyPublicId || null,
    title: String(item.title || '').trim(),
    latestAt: item.latestAt || null,
    signalCount: Number(item.signalCount || 0),
    sourceCount: Number(item.sourceCount || 1),
    sourceName: cleanSourceName(rawSource),
    originalUrl: item.links?.original || item.links?.story || item.links?.aihot || 'https://aihot.news/',
    storyUrl: item.links?.story || item.links?.aihot || 'https://aihot.news/',
    canonicalUrl: item.links?.aihot || 'https://aihot.news/',
    attribution: { name: 'AIHOT', url: item.links?.story || item.links?.aihot || 'https://aihot.news/' }
  };
}

function extractUsdPricePair(rawPrice = '') {
  const usdMatch = String(rawPrice).match(/[（(]\$?([0-9.]+)\s*\/\s*\$?([0-9.]+)[）)]/);
  if (usdMatch) return `$${usdMatch[1]} / $${usdMatch[2]}`;
  const cnyMatch = String(rawPrice).match(/(¥[0-9.]+\s*\/\s*¥[0-9.]+)/);
  if (cnyMatch) return cnyMatch[1].replace(/\s+/g, ' ');
  return String(rawPrice).replace(/[（(].*?[）)]/g, '').trim() || '未公开';
}

function extractSinglePrice(cell = '') {
  const usd = String(cell).match(/（\$([0-9.]+)）/);
  if (usd) return `$${usd[1]}`;
  return String(cell).replace(/（.*?）/g, '').trim();
}

function parseCategoryLeaderboard(md) {
  const updatedMatch = md.match(/更新：([0-9]{4}-[0-9]{2}-[0-9]{2}\s+[0-9]{2}:[0-9]{2})/);
  const evalMatch = md.match(/评测：([^\n]+)/);
  const rows = [];
  for (const line of md.split('\n')) {
    if (!/^\| \d+ \|/.test(line)) continue;
    const cols = line.split('|').map(s => s.trim());
    const linkMatch = cols[2]?.match(/\[([^\]]+)\]\(([^)]+)\)/);
    const rank = Number(cols[1]);
    const score = Number.parseFloat(cols[4]);
    if (!Number.isFinite(rank) || !Number.isFinite(score)) continue;
    rows.push({
      rank,
      name: linkMatch ? linkMatch[1] : cols[2],
      canonicalUrl: linkMatch ? linkMatch[2] : 'https://aihot.news/leaderboard',
      vendor: cols[3] || '',
      score,
      releasedOn: cols[5] || null,
      apiPrice: extractUsdPricePair(cols[6] || '')
    });
  }
  return {
    updatedText: updatedMatch ? updatedMatch[1] : null,
    evalSummary: evalMatch ? evalMatch[1].trim() : null,
    rows
  };
}

function parsePricesTable(md) {
  const updatedMatch = md.match(/更新：([0-9]{4}-[0-9]{2}-[0-9]{2}\s+[0-9]{2}:[0-9]{2})/);
  const byName = new Map();
  const rows = [];
  for (const line of md.split('\n')) {
    if (!/^\| \d+ \|/.test(line)) continue;
    const cols = line.split('|').map(s => s.trim());
    const linkMatch = cols[2]?.match(/\[([^\]]+)\]\(([^)]+)\)/);
    const name = linkMatch ? linkMatch[1] : cols[2];
    const canonicalUrl = linkMatch ? linkMatch[2] : 'https://aihot.news/leaderboard/prices';
    const vendor = cols[3] || '';
    const inPrice = extractSinglePrice(cols[4] || '');
    const outPrice = extractSinglePrice(cols[5] || '');
    const blendCny = Number.parseFloat(String(cols[7] || '').replace(/[^\d.]/g, ''));
    const contextWindow = cols[8] && cols[8] !== '—' ? cols[8] : null;
    const overallScore = Number.parseFloat(cols[9]);
    const entry = {
      name,
      canonicalUrl,
      vendor,
      apiPrice: inPrice && outPrice ? `${inPrice} / ${outPrice}` : '未公开',
      blendCny: Number.isFinite(blendCny) ? blendCny : null,
      contextWindow,
      overallScore: Number.isFinite(overallScore) ? overallScore : null
    };
    byName.set(name, entry);
    rows.push(entry);
  }
  return { updatedText: updatedMatch ? updatedMatch[1] : null, byName, rows };
}

await loadEtags();

const [
  hotRes,
  dailyRes,
  modelsRes,
  productsRes,
  tipsRes,
  codingRes,
  profRes,
  pricesRes
] = await Promise.all([
  fetchAihot('https://aihot.news/api/v1/hot-topics', true),
  fetchAihot('https://aihot.news/api/v1/dailies/latest', true),
  fetchAihot('https://aihot.news/api/v1/items?mode=selected&category=ai-models&limit=12', true),
  fetchAihot('https://aihot.news/api/v1/items?mode=selected&window=7d&category=ai-products&limit=12', true),
  fetchAihot('https://aihot.news/api/v1/items?mode=selected&window=7d&category=tip&limit=10', true),
  fetchAihot('https://aihot.news/leaderboard/category/coding.md', false),
  fetchAihot('https://aihot.news/leaderboard/category/professional.md', false),
  fetchAihot('https://aihot.news/leaderboard/prices.md', false)
]);

const syncedAt = new Date().toISOString();

// 1. Build compact updates.json (lead #1 on left + #2..#6 on right, zero prose summary/reason fields).
const hotItems = (hotRes.body.items || []).slice(0, 6).map(sanitizeHotItem);

const modelItemsAll = (modelsRes.body.items || [])
  .map(sanitizeNewsItem)
  .sort((a, b) => (Date.parse(b.publishedAt || 0) || 0) - (Date.parse(a.publishedAt || 0) || 0));

const seenUrls = new Set();
const dedupeTop = (list, limit) => {
  const out = [];
  for (const it of list) {
    const key = it.originalUrl || it.id;
    if (seenUrls.has(key)) continue;
    seenUrls.add(key);
    out.push(it);
    if (out.length >= limit) break;
  }
  return out;
};

const modelItems = dedupeTop(modelItemsAll, 6);

const devTipKeywords = /Claude|Codex|Antigravity|Gemini|Cursor|MCP|Agent|Prompt|API|GitHub|SVG|Recraft/i;
const filteredTips = (tipsRes.body.items || []).filter(
  it => devTipKeywords.test(`${it.title || ''} ${it.originalTitle || ''}`) && !/人生意义|SkillPay/.test(it.title || '')
);
const mergedBuilderItems = [...(productsRes.body.items || []), ...filteredTips]
  .map(sanitizeNewsItem)
  .sort((a, b) => (Date.parse(b.publishedAt || 0) || 0) - (Date.parse(a.publishedAt || 0) || 0));
const productItems = dedupeTop(mergedBuilderItems, 6);

const dailyReport = dailyRes.body?.report || {};
const updatesPayload = {
  version: 1,
  syncedAt,
  displayTimeZone: 'Asia/Shanghai',
  sourceId: 'aihot-updates',
  sourceUrl: 'https://aihot.news/',
  attribution: { name: 'AIHOT', url: 'https://aihot.news/' },
  daily: {
    date: dailyReport.date || null,
    generatedAt: dailyReport.generatedAt || null,
    headline: dailyReport.lead?.title || '暂无日报判词',
    hasMajorNews: Array.isArray(dailyReport.sections) && dailyReport.sections.length > 0,
    canonicalUrl: dailyReport.links?.aihot || 'https://aihot.news/daily'
  },
  tracks: {
    hot: {
      id: 'hot',
      name: '热点风向',
      extraTitle: '更多 48 小时热点',
      totalCount: Number(hotRes.body.count || hotItems.length),
      items: hotItems
    },
    models: {
      id: 'models',
      name: '模型发布',
      extraTitle: '更多近期新模型',
      totalCount: (modelsRes.body.items || []).length,
      items: modelItems
    },
    products: {
      id: 'products',
      name: '产品与实战',
      extraTitle: '更多工具与实战',
      totalCount: (productsRes.body.items || []).length + filteredTips.length,
      items: productItems
    }
  }
};

// 2. Build compact rankings.json (Top 8 per track: #1 Crown + #2..#3 on left, #4..#8 expanded on right).
const codingParsed = parseCategoryLeaderboard(codingRes.body);
const profParsed = parseCategoryLeaderboard(profRes.body);
const pricesParsed = parsePricesTable(pricesRes.body);

function enrichTopModels(rows, limit = 8) {
  return rows.slice(0, limit).map(r => {
    const priceInfo = pricesParsed.byName.get(r.name);
    return {
      rank: r.rank,
      name: r.name,
      vendor: r.vendor,
      score: r.score,
      releasedOn: r.releasedOn,
      apiPrice: r.apiPrice || priceInfo?.apiPrice || '未公开',
      blendCny: priceInfo?.blendCny ?? null,
      contextWindow: priceInfo?.contextWindow || null,
      canonicalUrl: r.canonicalUrl
    };
  });
}

// High-value flagship-capable daily drivers: overall score >= 68 sorted by lowest blended usage cost (CNY / 1M tokens).
const valueRows = pricesParsed.rows
  .filter(r => (r.overallScore ?? 0) >= 68 && r.blendCny !== null && r.blendCny > 0)
  .sort((a, b) => a.blendCny - b.blendCny || (b.overallScore - a.overallScore))
  .slice(0, 8)
  .map((r, idx) => ({
    rank: idx + 1,
    name: r.name,
    vendor: r.vendor,
    score: r.overallScore,
    blendCny: r.blendCny,
    apiPrice: r.apiPrice,
    contextWindow: r.contextWindow,
    canonicalUrl: r.canonicalUrl
  }));

const rankingsPayload = {
  version: 1,
  syncedAt,
  displayTimeZone: 'Asia/Shanghai',
  sourceId: 'aihot-leaderboard',
  sourceUrl: 'https://aihot.news/leaderboard',
  updatedText: codingParsed.updatedText || pricesParsed.updatedText || null,
  attribution: { name: 'AIHOT', url: 'https://aihot.news/leaderboard' },
  tracks: [
    {
      id: 'coding',
      name: '编程实测',
      tone: 'lavender',
      metricKind: 'score',
      evalSummary: codingParsed.evalSummary || '11 项评测',
      extraTitle: '第 4 – 8 名 · 更多上榜模型',
      extraHint: '实测分 · 输入/输出单价',
      sourceUrl: 'https://aihot.news/leaderboard/category/coding',
      items: enrichTopModels(codingParsed.rows, 8)
    },
    {
      id: 'professional',
      name: '办公与交付',
      tone: 'yolk',
      metricKind: 'score',
      evalSummary: profParsed.evalSummary || '11 项评测',
      extraTitle: '第 4 – 8 名 · 更多上榜模型',
      extraHint: '实测分 · 输入/输出单价',
      sourceUrl: 'https://aihot.news/leaderboard/category/professional',
      items: enrichTopModels(profParsed.rows, 8)
    },
    {
      id: 'value',
      name: '高性价比主力',
      tone: 'sage',
      metricKind: 'value',
      evalSummary: '综合 ≥68 分 · 按一般用量成本升序',
      extraTitle: '第 4 – 8 名 · 更多高分低价',
      extraHint: '折算成本 · 综合分 · 单价',
      sourceUrl: 'https://aihot.news/leaderboard/prices',
      items: valueRows
    }
  ]
};

const updatesJson = JSON.stringify(updatesPayload) + '\n';
const rankingsJson = JSON.stringify(rankingsPayload) + '\n';

assert.ok(!updatesJson.includes('"summary"'), 'updates.json must not include prose summary');
assert.ok(!updatesJson.includes('"reason"'), 'updates.json must not include editorial reason');
assert.ok(updatesPayload.tracks.hot.items.length >= 6, 'Expected >=6 hot items');
assert.equal(rankingsPayload.tracks.length, 3, 'Expected 3 ranking tracks');
for (const t of rankingsPayload.tracks) {
  assert.ok(t.items.length >= 8, `Track ${t.id} should have at least 8 models`);
}

await writeFile('public/data/updates.json', updatesJson, 'utf8');
await writeFile('public/data/rankings.json', rankingsJson, 'utf8');

console.log(
  `Synced public/data/updates.json (${Buffer.byteLength(updatesJson)} B) & public/data/rankings.json (${Buffer.byteLength(rankingsJson)} B) at ${syncedAt}`
);
