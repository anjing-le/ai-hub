import { mkdir, rm, cp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const DISPLAY_TZ = 'Asia/Shanghai';
const DAY_MS = 86400000;
const dtfShanghai = new Intl.DateTimeFormat('zh-CN', {
  timeZone: DISPLAY_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false
});

const PLAN_LABELS = {
  all: '全部套餐',
  free: 'Free',
  plus: 'Plus',
  pro: 'Pro',
  ultra: 'Ultra',
  business: 'Business',
  team: 'Team',
  enterprise: 'Enterprise'
};

const MODEL_NAMES = {
  gemini: 'Gemini',
  argon: 'Argon',
  claude: 'Claude',
  gpt: 'GPT'
};

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function getZonedParts(input) {
  const ms = typeof input === 'number' ? input : Date.parse(input || '');
  if (!Number.isFinite(ms)) return null;
  const map = {};
  for (const part of dtfShanghai.formatToParts(ms)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  if (map.hour === '24') map.hour = '00';
  return { ms, ...map };
}

function formatSlashDateTime(iso) {
  const p = getZonedParts(iso);
  return p ? `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}` : '时间未知';
}

function formatMonthDayClock(iso) {
  const p = getZonedParts(iso);
  return p ? `${p.month}/${p.day} ${p.hour}:${p.minute}` : '时间未知';
}

function formatRelativeDays(iso, nowMs) {
  const p = getZonedParts(iso);
  if (!p) return '';
  const diffMs = nowMs - p.ms;
  if (diffMs < 0) return '今日';
  const nowP = getZonedParts(nowMs);
  if (nowP && `${p.year}-${p.month}-${p.day}` === `${nowP.year}-${nowP.month}-${nowP.day}`) {
    const hrs = Math.floor(diffMs / 3600000);
    return hrs < 1 ? '刚刚' : `今日 · ${hrs}小时前`;
  }
  const days = Math.max(1, Math.floor(diffMs / DAY_MS));
  return `${days}天前`;
}

function formatBriefAgo(iso, nowMs) {
  const p = getZonedParts(iso);
  if (!p) return '';
  const diffMs = nowMs - p.ms;
  if (diffMs < 0) return '今日';
  const nowP = getZonedParts(nowMs);
  if (nowP && `${p.year}-${p.month}-${p.day}` === `${nowP.year}-${nowP.month}-${nowP.day}`) {
    const hrs = Math.floor(diffMs / 3600000);
    return hrs < 1 ? '刚刚' : `${hrs}小时前`;
  }
  const days = Math.max(1, Math.floor(diffMs / DAY_MS));
  return `${days}天前`;
}

function formatResetType(rt) {
  if (rt === 'banked') return '重置卡';
  if (rt === 'global_and_banked') return '全局 + 重置卡';
  return '全局重置';
}

function formatPlans(plans) {
  if (!Array.isArray(plans) || !plans.length) return '';
  if (plans.includes('all')) return '全部套餐';
  const known = plans.filter(p => p && p !== 'unknown').map(p => PLAN_LABELS[p] || p);
  return known.length ? `${known.join('/')} 套餐` : '';
}

function formatModelScope(modelScope, modelIds) {
  if (!modelScope || modelScope === 'unknown') return '';
  if (modelScope === 'gemini') return '仅 Gemini';
  if (modelScope === 'all_models') return '全部模型';
  if (modelScope === 'third_party') return '第三方模型';
  if (modelScope === 'named') {
    const names = (modelIds || []).map(id => MODEL_NAMES[id] || (id ? id[0].toUpperCase() + id.slice(1) : '')).filter(Boolean);
    return names.length ? names.join(' · ') : '指定模型';
  }
  return '';
}

function buildPrerenderedResetHtml(resetData, buildMs) {
  if (!resetData?.products?.codex || !resetData?.products?.agy) return '';
  const zonesHtml = ['codex', 'agy'].map(key => {
    const prod = resetData.products[key];
    const latest = prod.latestCompleted || prod.latestGlobal || prod.latestBanked;
    const pending = prod.nextScheduled;
    const heroTone = pending ? 'active' : 'idle';
    const heroText = pending ? '有排期预警' : '暂无排期预警';

    let factsHtml = `<div class="zone-facts"><div class="zone-fact-line zone-line-muted">上次：暂无公开记录</div></div>`;
    if (latest) {
      const rel = formatRelativeDays(latest.time, buildMs) || '已记录';
      const modelLabel = key === 'agy' ? formatModelScope(latest.modelScope, latest.modelIds) : '';
      const planLabel = formatPlans(latest.plans);
      const scopeStr = [formatResetType(latest.resetType), modelLabel, planLabel].filter(Boolean).join(' · ');
      factsHtml =
        `<div class="zone-facts">` +
        `<div class="zone-fact-line"><span class="zone-line-muted">上次：</span><strong class="zone-line-strong">${escapeHtml(rel)}</strong><span class="zone-line-muted"> · ${escapeHtml(formatSlashDateTime(latest.time))} (UTC+8)</span></div>` +
        `<div class="zone-fact-line"><span class="zone-line-muted">范围：</span><span class="zone-line-body">${escapeHtml(scopeStr)}</span></div>` +
        `</div>`;
    }

    return `<section class="reset-zone is-${key}" aria-label="${escapeHtml(prod.name)} 重置监控">` +
      `<div class="zone-main">` +
      `<div class="reset-zone-head"><span class="product-brand"><img class="product-brand-icon" src="/assets/brands/${key === 'agy' ? 'antigravity' : 'codex'}-crayon-v2.png" width="44" height="44" alt="" decoding="async"><span class="reset-product-name">${escapeHtml(prod.name)}</span></span></div>` +
      `<div class="status-hero is-${heroTone}"><div class="status-hero-line"><span class="status-dot"></span><span class="status-hero-text">${escapeHtml(heroText)}</span></div></div>` +
      `${factsHtml}</div></section>`;
  }).join('');

  return `<div class="reset-summary"><div class="reset-zones">${zonesHtml}</div></div>`;
}

function buildPrerenderedUpdatesHtml(updatesData, buildMs) {
  if (!updatesData?.tracks) return '';
  const { tracks, daily } = updatesData;
  const order = [['hot', 'peach'], ['models', 'mist'], ['products', 'sage']];
  const zonesHtml = order.map(([key, tone]) => {
    const track = tracks[key];
    if (!track) return '';
    const items = track.items || [];
    const lead = items[0];
    const leadTime = lead ? (lead.latestAt || lead.publishedAt) : null;
    const ageHrs = leadTime ? (buildMs - Date.parse(leadTime)) / 3600000 : Infinity;
    const isFresh = ageHrs >= 0 && ageHrs <= 24;
    const heroTone = key === 'hot' ? (daily?.hasMajorNews || isFresh ? 'active' : 'idle') : (isFresh ? 'active' : 'idle');

    const heroInner = lead
      ? `<a class="status-hero-text status-hero-link is-news" href="${escapeHtml(lead.originalUrl || lead.canonicalUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(lead.title)}</a>`
      : `<span class="status-hero-text is-news">暂无近期动态</span>`;

    let factsHtml = '';
    if (key === 'hot') {
      const brief = formatBriefAgo(leadTime, buildMs);
      factsHtml =
        `<div class="zone-facts">` +
        `<div class="zone-fact-line"><span class="zone-line-muted">日报：</span><span class="zone-line-body">${escapeHtml(daily?.headline || '暂无判词')}</span></div>` +
        (lead ? `<div class="zone-fact-line"><span class="zone-line-muted">焦点：</span><strong class="zone-line-strong">${escapeHtml(String(lead.signalCount || 1))} 条信号</strong><span class="zone-line-muted">${brief ? ` · ${escapeHtml(brief)}` : ''} · ${escapeHtml(formatMonthDayClock(leadTime))} (UTC+8)</span></div>` : '') +
        `</div>`;
    } else if (lead) {
      const brief = formatBriefAgo(leadTime, buildMs) || '近期';
      const src = lead.sourceName || '公开信源';
      factsHtml =
        `<div class="zone-facts">` +
        `<div class="zone-fact-line"><span class="zone-line-muted">最新：</span><strong class="zone-line-strong">${escapeHtml(brief)}</strong><span class="zone-line-muted"> · ${escapeHtml(formatMonthDayClock(leadTime))} (UTC+8)</span></div>` +
        `<div class="zone-fact-line"><span class="zone-line-muted">来源：</span><span class="zone-line-body">${escapeHtml(`${src} · 近7日精选 ${items.length} 条`)}</span></div>` +
        `</div>`;
    }

    return `<section class="reset-zone is-${tone}" aria-label="${escapeHtml(track.name)}">` +
      `<div class="zone-main">` +
      `<div class="reset-zone-head"><span class="reset-product-name">${escapeHtml(track.name)}</span></div>` +
      `<div class="status-hero is-${heroTone}"><div class="status-hero-line"><span class="status-dot"></span>${heroInner}</div></div>` +
      `${factsHtml}</div></section>`;
  }).join('');

  return `<div class="reset-summary"><div class="reset-zones is-compact">${zonesHtml}</div></div>`;
}

function buildPrerenderedRankingsHtml(rankingsData) {
  if (!Array.isArray(rankingsData?.tracks)) return '';
  const zonesHtml = rankingsData.tracks.map(track => {
    const items = track.items || [];
    const top1 = items[0];
    const top2 = items[1];
    const top3 = items[2];
    const heroInner = top1
      ? `<a class="status-hero-text status-hero-link is-model" href="${escapeHtml(top1.canonicalUrl || track.sourceUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(top1.name)}</a>`
      : `<span class="status-hero-text is-model">暂无上榜模型</span>`;

    let factsHtml = '';
    if (top1) {
      if (track.metricKind === 'value') {
        const runners = [top2?.name, top3?.name].filter(Boolean).join(' · ') || top1.vendor;
        factsHtml =
          `<div class="zone-facts">` +
          `<div class="zone-fact-line"><span class="zone-line-muted">折算：</span><strong class="zone-line-strong">${escapeHtml(`¥${top1.blendCny}/百万`)}</strong><span class="zone-line-muted">${escapeHtml(` · 综合 ${top1.score} 分 · ${top1.apiPrice}`)}</span></div>` +
          `<div class="zone-fact-line"><span class="zone-line-muted">同档：</span><span class="zone-line-body">${escapeHtml(runners)}</span></div>` +
          `</div>`;
      } else {
        const priceStr = [top1.apiPrice, top1.contextWindow ? `${top1.contextWindow}上下文` : ''].filter(Boolean).join(' · ');
        factsHtml =
          `<div class="zone-facts">` +
          `<div class="zone-fact-line"><span class="zone-line-muted">领先：</span><strong class="zone-line-strong">${escapeHtml(`${top1.score} 分`)}</strong><span class="zone-line-muted">${top2 ? escapeHtml(` · 次席 ${top2.name}`) : ''}</span></div>` +
          `<div class="zone-fact-line"><span class="zone-line-muted">单价：</span><span class="zone-line-body">${escapeHtml(priceStr)}</span></div>` +
          `</div>`;
      }
    }

    return `<section class="reset-zone is-${escapeHtml(track.tone || 'lavender')}" aria-label="${escapeHtml(track.name)}排行榜">` +
      `<div class="zone-main">` +
      `<div class="reset-zone-head"><span class="reset-product-name">${escapeHtml(track.name)}</span></div>` +
      `<div class="status-hero is-active is-model-hero"><div class="status-hero-line"><span class="status-dot"></span>${heroInner}</div></div>` +
      `${factsHtml}</div></section>`;
  }).join('');

  return `<div class="reset-summary"><div class="reset-zones is-compact">${zonesHtml}</div></div>`;
}

function buildPrerenderedNewsHtml(bundle, buildMs) {
  const cols = [
    ['reset', '重置监控', 'var(--yolk)', buildPrerenderedResetHtml(bundle.reset, buildMs)],
    ['updates', 'AI 资讯', 'var(--mist)', buildPrerenderedUpdatesHtml(bundle.updates, buildMs)],
    ['rankings', 'LLM 排行榜', 'var(--lavender)', buildPrerenderedRankingsHtml(bundle.rankings)]
  ];

  const columnsHtml = cols.map(([id, name, accent, summaryBody]) => {
    const ctrlId = `summary-news-${id}`;
    return `<section class="module-column" data-column="${id}" style="--accent:${accent}">` +
      `<div class="overview-card">` +
      `<h2><button class="column-toggle" id="column-news-${id}" aria-controls="${ctrlId}" aria-expanded="false"><span class="card-title">${escapeHtml(name)}</span><span class="column-rule" aria-hidden="true"></span></button></h2>` +
      `<div class="column-summary" id="summary-news-${id}" role="region" aria-label="${escapeHtml(name)}简况" data-summary-slot="news/${id}">${summaryBody}</div>` +
      `<div class="column-detail" id="detail-news-${id}" role="region" aria-label="${escapeHtml(name)}详情" data-content-slot="news/${id}" hidden></div>` +
      `</div></section>`;
  }).join('');

  return `<div class="cards news" style="--column-tracks:minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)">${columnsHtml}</div>`;
}

async function readJsonOptional(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    throw err;
  }
}

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });

let html = await readFile('index.html', 'utf8');
let headersContent = await readFile('public/_headers', 'utf8');

const bundle = {
  reset: await readJsonOptional('public/data/reset.json'),
  updates: await readJsonOptional('public/data/updates.json'),
  rankings: await readJsonOptional('public/data/rankings.json')
};

const prerendered = buildPrerenderedNewsHtml(bundle, Date.now());
html = html.replace(
  '<section id="module-panel" class="module-panel" role="tabpanel" aria-labelledby="tab-news" tabindex="-1"></section>',
  `<section id="module-panel" class="module-panel" role="tabpanel" aria-labelledby="tab-news" tabindex="-1">${prerendered}</section>`
);
const safeJson = JSON.stringify(bundle).replaceAll('</', '<\\/');
html = html.replace(
  '<script type="module" src="/app.js"></script>',
  `<script id="hub-snapshots" type="application/json">${safeJson}</script>\n  <script type="module" src="/app.js"></script>`
);

const immutableAssets = [];
for (const file of ['app.css', 'app.js', 'analytics.js']) {
  const content = await readFile(`public/${file}`);
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 12);
  const [name, extension] = file.split('.');
  const versioned = `${name}.${hash}.${extension}`;
  await writeFile(`dist/${versioned}`, content);
  await rm(`dist/${file}`);
  html = html.replaceAll(`/${file}`, `/${versioned}`);
  immutableAssets.push(`/${versioned}`);
}

for (const assetPath of immutableAssets) {
  headersContent += `\n${assetPath}\n  Cache-Control: public, max-age=31536000, immutable\n`;
}
await writeFile('dist/_headers', headersContent);
await writeFile('dist/index.html', html);

let commit = process.env.CF_PAGES_COMMIT_SHA || process.env.GITHUB_SHA;
if (!commit) {
  try {
    commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    commit = 'local';
  }
}
await writeFile('dist/build-info.json', JSON.stringify({ project: 'ai-hub', commit, builtAt: new Date().toISOString() }, null, 2) + '\n');
console.log('Built static site in dist/ with pre-rendered 3-column first screen');
