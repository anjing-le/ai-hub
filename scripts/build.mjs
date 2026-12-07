import { rankingTracks } from '../public/rankings-layout.js';
import { deriveAlertState } from '../public/reset-status.js';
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
    const isExpired = buildMs - Date.parse(resetData.syncedAt) >= (resetData.staleExpireHours || 6) * 3600000;
    const {tone:heroTone, heroText, heroNote} = deriveAlertState(prod, {isExpired}, buildMs);

    let factsHtml = `<div class="zone-facts"><div class="zone-fact-line zone-line-muted">上次：暂无公开记录</div></div>`;
    if (latest) {
      const rel = formatRelativeDays(latest.time, buildMs) || '已记录';
      const modelLabel = key === 'agy' ? formatModelScope(latest.modelScope, latest.modelIds) : '';
      const planLabel = formatPlans(latest.plans);
      const scopeStr = [formatResetType(latest.resetType), modelLabel, planLabel].filter(Boolean).join(' · ');
      factsHtml =
        `<div class="zone-facts">` +
        `<div class="zone-fact-line"><span class="zone-line-muted">上次：</span><strong class="zone-line-strong">${escapeHtml(rel)}</strong><span class="zone-line-muted"> · ${escapeHtml(formatSlashDateTime(latest.time))} (北京时间)</span></div>` +
        `<div class="zone-fact-line"><span class="zone-line-muted">范围：</span><span class="zone-line-body">${escapeHtml(scopeStr)}</span></div>` +
        `</div>`;
    }

    return `<section class="reset-zone is-${key}" data-product="${key}" aria-label="${escapeHtml(prod.name)} 重置监控">` +
      `<div class="zone-main">` +
      `<div class="reset-zone-head"><span class="product-brand"><img class="product-brand-icon" src="/assets/brands/${key === 'agy' ? 'antigravity' : 'codex'}-crayon-v2.png" width="44" height="44" alt="" decoding="async"><span class="reset-product-name">${escapeHtml(prod.name)}</span></span></div>` +
      `<div class="status-hero is-${heroTone}"><div class="status-hero-line"><span class="status-dot"></span><span class="status-hero-text">${escapeHtml(heroText)}</span></div><div class="status-hero-note"${heroNote ? '' : ' hidden'}>${escapeHtml(heroNote)}</div></div>` +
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
    const leadTime = lead ? lead.publishedAt : null;
    const ageHrs = leadTime ? (buildMs - Date.parse(leadTime)) / 3600000 : Infinity;
    const isFresh = ageHrs >= 0 && ageHrs <= 24;
    const heroTone = key === 'hot' ? (daily?.hasMajorNews || isFresh ? 'active' : 'idle') : (isFresh ? 'active' : 'idle');

    let destination = null;
    try { const u = new URL(lead?.destinationUrl); if (u.protocol === 'https:' && !u.username && !u.password) destination = u.href; } catch {}
    const tag = destination ? 'a' : 'span';
    const linkAttrs = destination ? ` href="${escapeHtml(destination)}" target="_blank" rel="noopener noreferrer"` : '';
    const heroInner = lead
      ? `<${tag} class="status-hero-text is-news" data-news-id="${escapeHtml(lead.id)}"${linkAttrs}>${escapeHtml(lead.title)}</${tag}>`
      : `<span class="status-hero-text is-news">暂未收录近期动态</span>`;

    let factsHtml = '';
    if (lead) {
      const brief = formatBriefAgo(leadTime, buildMs) || (lead.timePrecision === 'original_day' ? '发布于' : '收录于');
      const timeHtml = leadTime ? `<strong class="news-time-relative">${escapeHtml(brief)}</strong><span> · ${escapeHtml(formatMonthDayClock(leadTime))} (北京时间)</span>` : `<strong class="news-time-relative">${escapeHtml(lead.dateLabel ? `${lead.dateLabel.slice(5).replace('-', '/')} ${lead.timePrecision === 'original_day' ? '发布' : '收录'}` : '时间待核实')}</strong>`;
      factsHtml = `<div class="zone-facts"><div class="zone-fact-line news-time-line">${timeHtml}</div></div>`;
    }

    return `<section class="reset-zone is-${tone}" aria-label="${escapeHtml(track.name)}">` +
      `<div class="zone-main">` +
      `<div class="reset-zone-head"><span class="reset-product-name">${escapeHtml(track.name)}</span></div>` +
      `<div class="status-hero is-${heroTone}"><div class="status-hero-line"><span class="status-dot"></span>${heroInner}</div></div>` +
      `${factsHtml}</div></section>`;
  }).join('');

  return `<div class="reset-summary"><div class="reset-zones is-compact">${zonesHtml}</div></div>`;
}

function renderRankIconHtml(rank) {
  if (rank === 1) {
    return `<svg class="rank-medal-icon is-rank-1" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
      `<path d="M3.0 16.8L2.1 6.8L7.9 11.3L12.0 3.8L16.2 11.2L21.9 6.6L20.8 16.8C15.1 17.6 8.8 17.6 3.0 16.8Z" fill="#FFDF55" stroke="#302D29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
      `<path d="M3.5 16.8C9.1 17.5 14.9 17.5 20.5 16.8L20.1 19.6C14.7 20.3 9.3 20.3 3.9 19.6Z" fill="#F2BE32" stroke="#302D29" stroke-width="1.7" stroke-linejoin="round"/></svg>`;
  }
  const palette = rank === 2
    ? { strapL: '#78AAD9', strapR: '#578EC4', disc: '#DCE4EC', sheen: '#F7FAFD' }
    : { strapL: '#78AAD9', strapR: '#578EC4', disc: '#E39D6B', sheen: '#F8CAA4' };
  const numPath = rank === 2
    ? 'M10.1 13.4C10.5 12.1 11.7 11.8 12.8 12.1C13.9 12.4 14.1 13.6 13.2 14.6L10.0 17.9L14.2 17.9'
    : 'M10.2 12.5C11.0 11.8 13.5 11.8 13.7 13.2C13.9 14.3 12.6 14.8 11.7 14.9C12.9 15.0 14.1 15.7 13.8 17.0C13.5 18.2 11.1 18.3 10.1 17.5';
  return `<svg class="rank-medal-icon is-rank-${rank}" viewBox="0 0 24 24" fill="none" aria-hidden="true">` +
    `<path d="M4.8 2.1L9.2 2.1L12.7 9.1L9.1 9.4Z" fill="${palette.strapL}" stroke="#302D29" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M19.2 2.1L14.8 2.1L11.0 9.3L14.9 9.3Z" fill="${palette.strapR}" stroke="#302D29" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M12.0 8.3C16.0 8.2 19.0 11.2 18.9 15.1C18.8 19.1 15.8 22.0 11.9 21.9C8.0 21.8 5.0 18.9 5.1 15.0C5.2 11.1 8.1 8.4 12.0 8.3Z" fill="${palette.disc}" stroke="#302D29" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="M7.8 11.8C8.6 10.6 9.9 9.9 11.3 9.8" stroke="${palette.sheen}" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="${numPath}" stroke="#302D29" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

function renderPricePairHtml(apiPrice) {
  const raw = String(apiPrice || '').trim();
  const parts = raw.split(/\s*\/\s*/);
  if (parts.length === 2) {
    return `<span class="price-pair"><span class="price-in">${escapeHtml(parts[0])}</span><span class="price-sep">/</span><span class="price-out">${escapeHtml(parts[1])}</span></span>`;
  }
  return `<span class="price-pair"><span class="price-single">${escapeHtml(raw || '—')}</span></span>`;
}

function buildPrerenderedRankingsHtml(rankingsData) {
  if (!Array.isArray(rankingsData?.tracks)) return '';
  const zonesHtml = rankingTracks(rankingsData).map(track => {
    if (track.id === 'creative') {
      const lanes = track.groups.map(group => {
        const top1 = group.items[0];
        const cell = top1
          ? `<div class="creative-cell is-place-1">${renderRankIconHtml(1)}<span class="creative-name">${escapeHtml(top1.name)}</span></div>`
          : '';
        return `<div class="creative-lane"><span class="creative-lane-label">${escapeHtml(group.name)}</span>${cell}</div>`;
      }).join('');
      return `<section class="reset-zone is-yolk creative-zone" aria-label="内容创作排行榜"><div class="zone-main creative-main"><div class="reset-zone-head"><span class="reset-product-name">内容创作${track.mock ? ' · Mock' : ''}</span></div><div class="creative-rows">${lanes}</div></div></section>`;
    }
    if (!track.items.length) return `<section class="reset-zone is-${track.tone} ranking-pending"><div class="zone-main"><div class="reset-zone-head"><span class="reset-product-name">${escapeHtml(track.name)}</span></div><p class="ranking-pending-note">榜单待补充</p></div></section>`;
    const podiumItems = (track.items || []).slice(0, 3);
    const rowsHtml = podiumItems.map((m, idx) => {
      const place = idx + 1;
      return `<div class="podium-row is-place-${place} ${place === 1 ? 'is-top1' : 'is-runner'}">` +
        `${renderRankIconHtml(place)}` +
        `<span class="podium-name">${escapeHtml(m.name)}</span>` +
        `${renderPricePairHtml(m.apiPrice)}</div>`;
    }).join('');

    return `<section class="reset-zone is-${escapeHtml(track.tone || 'lavender')}" aria-label="${escapeHtml(track.name)}排行榜">` +
      `<div class="zone-main">` +
      `<div class="reset-zone-head ranking-head"><span class="reset-product-name">${escapeHtml(track.name)}${track.mock ? ' · Mock' : ''}</span><span class="zone-col-hint rank-price-heading">输入/输出单价</span></div>` +
      `<div class="podium-list">${rowsHtml}</div></div></section>`;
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
      `<h2><button class="column-toggle" id="column-news-${id}" aria-controls="${ctrlId}" aria-expanded="false"><span class="column-toggle-row"><span class="card-title">${escapeHtml(name)}</span><span class="column-toggle-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M12 5.5v13M5.5 12h13"/></svg></span></span><span class="column-rule" aria-hidden="true"></span></button></h2>` +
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
  updates: await readJsonOptional('public/data/updates-curated.json') || await readJsonOptional('public/data/updates.json'),
  rankings: await readJsonOptional('public/data/rankings-curated.json') || await readJsonOptional('public/data/rankings-llmstats.json') || await readJsonOptional('public/data/rankings.json')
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
let resetStatusAsset, rankingsLayoutAsset;
for (const file of ['reset-status.js', 'rankings-layout.js', 'app.css', 'app.js', 'analytics.js', 'traffic.js']) {
  let content = await readFile(`public/${file}`);
  if (file === 'app.js') content = Buffer.from(content.toString().replace('./reset-status.js', `./${resetStatusAsset}`).replace('./rankings-layout.js', `./${rankingsLayoutAsset}`));
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 12);
  const [name, extension] = file.split('.');
  const versioned = `${name}.${hash}.${extension}`;
  if (file === 'reset-status.js') resetStatusAsset = versioned;
  if (file === 'rankings-layout.js') rankingsLayoutAsset = versioned;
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
