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

function formatShortClock(iso, nowMs) {
  const p = getZonedParts(iso);
  if (!p) return '未知';
  const nowP = getZonedParts(nowMs);
  return nowP && nowP.year === p.year
    ? `${p.month}-${p.day} ${p.hour}:${p.minute}`
    : `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function formatRelativeDays(iso, nowMs) {
  const p = getZonedParts(iso);
  if (!p) return '';
  const diffMs = nowMs - p.ms;
  if (diffMs < 0) return '';
  const nowP = getZonedParts(nowMs);
  if (nowP && `${p.year}-${p.month}-${p.day}` === `${nowP.year}-${nowP.month}-${nowP.day}`) {
    const hrs = Math.floor(diffMs / 3600000);
    return hrs < 1 ? '刚刚' : `今日 · ${hrs}小时前`;
  }
  return `${Math.max(1, Math.floor(diffMs / DAY_MS))}天前`;
}

function formatResetType(rt) {
  if (rt === 'banked') return '重置卡';
  if (rt === 'global_and_banked') return '全局 + 重置卡';
  return '全局重置';
}

function resetTypeTone(rt) {
  if (rt === 'banked') return 'blue';
  if (rt === 'global_and_banked') return 'split';
  return 'green';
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

function buildPrerenderedNewsHtml(resetData, buildMs) {
  const cols = [
    ['reset', '重置监控', 'var(--yolk)'],
    ['updates', 'AI 资讯', 'var(--mist)'],
    ['rankings', 'LLM 排行榜', 'var(--lavender)']
  ];

  let resetSummaryInner = '';
  if (resetData?.products?.codex && resetData?.products?.agy) {
    const candidates = [
      resetData.products.codex.sourceGeneratedAt,
      resetData.products.agy.sourceGeneratedAt,
      resetData.syncedAt
    ].map(v => Date.parse(v || '')).filter(Number.isFinite);
    const snapMs = candidates.length ? Math.min(...candidates) : Date.parse(resetData.syncedAt || '');
    const snapStr = Number.isFinite(snapMs) ? formatShortClock(new Date(snapMs).toISOString(), buildMs) : '未知';

    const zonesHtml = ['codex', 'agy'].map(key => {
      const prod = resetData.products[key];
      const latest = prod.latestCompleted || prod.latestGlobal || prod.latestBanked;
      const pending = prod.nextScheduled;
      const pillTone = pending ? 'active' : 'idle';
      const pillLabel = pending ? '有排期预警' : '暂无排期预警';
      const upcomingRowHtml = pending
        ? `<div class="reset-row is-upcoming-active"><span class="reset-row-label">预计下次</span><div class="reset-row-val">已发布排期预告</div></div>`
        : '';

      let latestRowsHtml = `<div class="reset-row"><span class="reset-row-label">最近完成</span><div class="reset-row-val">暂无公开记录</div></div>`;
      if (latest) {
        const rel = formatRelativeDays(latest.time, buildMs);
        const modelLabel = key === 'agy' ? formatModelScope(latest.modelScope, latest.modelIds) : '';
        const planLabel = formatPlans(latest.plans);
        const scopeStr = [modelLabel, planLabel].filter(Boolean).join(' · ') || '未指明';
        latestRowsHtml =
          `<div class="reset-row"><span class="reset-row-label">最近完成</span><div class="reset-row-val"><div class="latest-time-line"><span class="latest-time">${escapeHtml(formatSlashDateTime(latest.time))}</span>${rel ? `<span class="rel-time">（${escapeHtml(rel)}）</span>` : ''}<span class="type-tag is-${resetTypeTone(latest.resetType)}">${escapeHtml(formatResetType(latest.resetType))}</span></div></div></div>` +
          `<div class="reset-row"><span class="reset-row-label">重置范围</span><div class="reset-row-val scope-val">${escapeHtml(scopeStr)}</div></div>`;
      }

      return `<section class="reset-zone is-${key}" aria-label="${escapeHtml(prod.name)} 最新监控状态">` +
        `<div class="reset-zone-head"><span class="reset-product-name">${escapeHtml(prod.name)}</span><span class="alert-pill is-${pillTone}"><span class="alert-dot"></span>${escapeHtml(pillLabel)}</span></div>` +
        `<div class="reset-zone-rows">${upcomingRowHtml}${latestRowsHtml}</div></section>`;
    }).join('');

    resetSummaryInner = `<div class="reset-summary"><div class="reset-zones">${zonesHtml}</div><p class="reset-foot">快照 ${escapeHtml(snapStr)} (UTC+8) · 公开信号，非个人额度</p></div>`;
  }

  const columnsHtml = cols.map(([id, name, accent]) => {
    const summaryBody = id === 'reset' ? resetSummaryInner : '';
    return `<section class="module-column" data-column="${id}" style="--accent:${accent}">` +
      `<div class="overview-card">` +
      `<h2><button class="column-toggle" id="column-news-${id}" aria-controls="detail-news-${id}" aria-expanded="false"><span class="card-title">${escapeHtml(name)}</span><span class="column-rule" aria-hidden="true"></span></button></h2>` +
      `<div class="column-summary" role="region" aria-label="${escapeHtml(name)}简况" data-summary-slot="news/${id}">${summaryBody}</div>` +
      `<div class="column-detail" id="detail-news-${id}" role="region" aria-label="${escapeHtml(name)}详情" data-content-slot="news/${id}" hidden></div>` +
      `</div></section>`;
  }).join('');

  return `<div class="cards news" style="--column-tracks:minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)">${columnsHtml}</div>`;
}

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });

let html = await readFile('index.html', 'utf8');
let headersContent = await readFile('public/_headers', 'utf8');

// Pre-render first-screen cards + embed reset snapshot so initial paint requires zero extra data fetches.
try {
  const resetRaw = await readFile('public/data/reset.json', 'utf8');
  const resetData = JSON.parse(resetRaw);
  const prerendered = buildPrerenderedNewsHtml(resetData, Date.now());
  html = html.replace(
    '<section id="module-panel" class="module-panel" role="tabpanel" aria-labelledby="tab-news" tabindex="-1"></section>',
    `<section id="module-panel" class="module-panel" role="tabpanel" aria-labelledby="tab-news" tabindex="-1">${prerendered}</section>`
  );
  const safeJson = JSON.stringify(resetData).replaceAll('</', '<\\/');
  html = html.replace(
    '<script type="module" src="/app.js"></script>',
    `<script id="reset-snapshot" type="application/json">${safeJson}</script>\n  <script type="module" src="/app.js"></script>`
  );
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}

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
console.log('Built static site in dist/ with pre-rendered first screen');
