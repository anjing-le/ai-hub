import { rankingTracks } from './rankings-layout.js';
import { deriveAlertState } from './reset-status.js';
const modules = {
  news: { name: '实时资讯', items: [['reset', '重置监控', 'var(--yolk)'], ['updates', 'AI 资讯', 'var(--mist)'], ['rankings', 'LLM 排行榜', 'var(--lavender)']] },
  library: { name: '经验库', items: [['prompts', '提示词', 'var(--sage)'], ['skills', 'Skill', 'var(--peach)'], ['tools', '工具', 'var(--mist)'], ['opensource', '开源项目', 'var(--lavender)']] }
};
const panel = document.querySelector('#module-panel');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const initialView = readInitialView();
let currentModule = initialView.module;
const expandedColumns = new Map(Object.keys(modules).map(id => [id, null]));
if (initialView.item) expandedColumns.set(currentModule, initialView.item[0]);
if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);

function readEmbeddedJson(id) {
  const node = document.querySelector(`#${id}`);
  if (!node?.textContent) return null;
  try { return JSON.parse(node.textContent); } catch { return null; }
}

const embeddedBundle = readEmbeddedJson('hub-snapshots');
const legacyReset = readEmbeddedJson('reset-snapshot');

const resetState = {
  status: (embeddedBundle?.reset || legacyReset) ? 'ready' : 'loading',
  data: embeddedBundle?.reset || legacyReset || null,
  lockedDayByProduct: { codex: null, agy: null }
};

const updatesState = {
  status: embeddedBundle?.updates ? 'ready' : 'loading',
  data: embeddedBundle?.updates || null
};

const rankingsState = {
  status: embeddedBundle?.rankings ? 'ready' : 'loading',
  data: embeddedBundle?.rankings || null
};

const DISPLAY_TZ = 'Asia/Shanghai';
const HEATMAP_WEEKS = 53;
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

function createRankIcon(rank) {
  const svgNs = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('class', `rank-medal-icon is-rank-${rank}`);
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('aria-hidden', 'true');

  const path = (d, attrs = {}) => {
    const p = document.createElementNS(svgNs, 'path');
    p.setAttribute('d', d);
    for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v);
    return p;
  };

  if (rank === 1) {
    // Hand-drawn Gold Crown (#1)
    svg.append(
      path('M3.0 16.8L2.1 6.8L7.9 11.3L12.0 3.8L16.2 11.2L21.9 6.6L20.8 16.8C15.1 17.6 8.8 17.6 3.0 16.8Z', {
        fill: '#FFDF55',
        stroke: '#302D29',
        'stroke-width': '1.8',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round'
      }),
      path('M3.5 16.8C9.1 17.5 14.9 17.5 20.5 16.8L20.1 19.6C14.7 20.3 9.3 20.3 3.9 19.6Z', {
        fill: '#F2BE32',
        stroke: '#302D29',
        'stroke-width': '1.7',
        'stroke-linejoin': 'round'
      })
    );
    return svg;
  }

  // Classic hanging sports medals with top V-ribbon (🥈 #2 Silver, 🥉 #3 Bronze)
  const palette = rank === 2
    ? { strapL: '#78AAD9', strapR: '#578EC4', disc: '#DCE4EC', sheen: '#F7FAFD' }
    : { strapL: '#78AAD9', strapR: '#578EC4', disc: '#E39D6B', sheen: '#F8CAA4' };

  const numPath = rank === 2
    ? 'M10.1 13.4C10.5 12.1 11.7 11.8 12.8 12.1C13.9 12.4 14.1 13.6 13.2 14.6L10.0 17.9L14.2 17.9'
    : 'M10.2 12.5C11.0 11.8 13.5 11.8 13.7 13.2C13.9 14.3 12.6 14.8 11.7 14.9C12.9 15.0 14.1 15.7 13.8 17.0C13.5 18.2 11.1 18.3 10.1 17.5';

  svg.append(
    // Top-left & top-right V-lanyard straps converging into top of medal
    path('M4.8 2.1L9.2 2.1L12.7 9.1L9.1 9.4Z', {
      fill: palette.strapL,
      stroke: '#302D29',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    path('M19.2 2.1L14.8 2.1L11.0 9.3L14.9 9.3Z', {
      fill: palette.strapR,
      stroke: '#302D29',
      'stroke-width': '1.6',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    // Hanging round silver / bronze medal disc
    path('M12.0 8.3C16.0 8.2 19.0 11.2 18.9 15.1C18.8 19.1 15.8 22.0 11.9 21.9C8.0 21.8 5.0 18.9 5.1 15.0C5.2 11.1 8.1 8.4 12.0 8.3Z', {
      fill: palette.disc,
      stroke: '#302D29',
      'stroke-width': '1.8',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }),
    path('M7.8 11.8C8.6 10.6 9.9 9.9 11.3 9.8', {
      stroke: palette.sheen,
      'stroke-width': '1.6',
      'stroke-linecap': 'round'
    }),
    path(numPath, {
      stroke: '#302D29',
      'stroke-width': '1.75',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    })
  );
  return svg;
}

function createPricePairNode(apiPrice) {
  const wrap = el('span', 'price-pair');
  const raw = String(apiPrice || '').trim();
  const parts = raw.split(/\s*\/\s*/);
  if (parts.length === 2) {
    wrap.append(
      el('span', 'price-in', parts[0]),
      el('span', 'price-sep', '/'),
      el('span', 'price-out', parts[1])
    );
  } else {
    wrap.append(el('span', 'price-single', raw || '—'));
  }
  return wrap;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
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

function dateKeyInTz(input) {
  const p = getZonedParts(input);
  return p ? `${p.year}-${p.month}-${p.day}` : '';
}

function formatSlashDateTime(iso) {
  const p = getZonedParts(iso);
  return p ? `${p.year}/${p.month}/${p.day} ${p.hour}:${p.minute}` : '时间未知';
}

function formatMonthDayClock(iso) {
  const p = getZonedParts(iso);
  return p ? `${p.month}/${p.day} ${p.hour}:${p.minute}` : '时间未知';
}

function formatShortClock(iso, nowMs = Date.now()) {
  const p = getZonedParts(iso);
  if (!p) return '未知';
  const nowP = getZonedParts(nowMs);
  return nowP && nowP.year === p.year
    ? `${p.month}-${p.day} ${p.hour}:${p.minute}`
    : `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function formatRelativeDays(iso, nowMs, spaced = false) {
  const p = getZonedParts(iso);
  if (!p) return '';
  const diffMs = nowMs - p.ms;
  if (diffMs < 0) return '今日';
  if (dateKeyInTz(p.ms) === dateKeyInTz(nowMs)) {
    const hrs = Math.floor(diffMs / 3600000);
    if (hrs < 1) return '刚刚';
    return spaced ? `${hrs} 小时前` : `今日 · ${hrs}小时前`;
  }
  const days = Math.max(1, Math.floor(diffMs / DAY_MS));
  return spaced ? `${days} 天前` : `${days}天前`;
}

function formatBriefAgo(iso, nowMs) {
  const p = getZonedParts(iso);
  if (!p) return '';
  const diffMs = nowMs - p.ms;
  if (diffMs < 0) return '今日';
  if (dateKeyInTz(p.ms) === dateKeyInTz(nowMs)) {
    const hrs = Math.floor(diffMs / 3600000);
    return hrs < 1 ? '刚刚' : `${hrs}小时前`;
  }
  const days = Math.max(1, Math.floor(diffMs / DAY_MS));
  return `${days}天前`;
}

function formatResetType(resetType) {
  if (resetType === 'banked') return '重置卡';
  if (resetType === 'global_and_banked') return '全局 + 重置卡';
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

function evaluateFreshness(data, nowMs) {
  const candidates = [
    data.products?.codex?.sourceGeneratedAt,
    data.products?.agy?.sourceGeneratedAt,
    data.syncedAt
  ].map(v => Date.parse(v || '')).filter(Number.isFinite);
  const snapshotMs = candidates.length ? Math.min(...candidates) : Date.parse(data.syncedAt || '');
  const ageHours = Number.isFinite(snapshotMs) ? Math.max(0, (nowMs - snapshotMs) / 3600000) : Infinity;
  const expireHours = data.staleExpireHours || 6;
  return { isExpired: ageHours >= expireHours };
}

function createProductBrand(prod) {
  const brand = el('span', 'product-brand');
  const icon = el('img', 'product-brand-icon');
  icon.src = `/assets/brands/${prod.id === 'agy' ? 'antigravity' : 'codex'}-crayon-v2.png`;
  icon.alt = '';
  icon.width = 44;
  icon.height = 44;
  icon.decoding = 'async';
  brand.append(icon, el('span', 'reset-product-name', prod.name));
  return brand;
}

// Compute 53-week calendar grid in Asia/Shanghai (北京时间).
function buildHeatmapModel(prod, nowMs) {
  const TZ_OFFSET_MS = 8 * 3600000;
  const shiftedNow = new Date(nowMs + TZ_OFFSET_MS);
  const todayUtcMidnight = Date.UTC(
    shiftedNow.getUTCFullYear(),
    shiftedNow.getUTCMonth(),
    shiftedNow.getUTCDate()
  );
  const todayDow = new Date(todayUtcMidnight).getUTCDay();
  const currentWeekSunday = todayUtcMidnight - todayDow * DAY_MS;
  const startSunday = currentWeekSunday - (HEATMAP_WEEKS - 1) * 7 * DAY_MS;

  const fmtKey = utcDayMs => {
    const d = new Date(utcDayMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const byDate = new Map();
  for (const ev of prod.events || []) {
    const key = dateKeyInTz(ev.time);
    if (!key) continue;
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key).push(ev);
  }

  const cells = [];
  const monthMarkers = [];
  let prevMonth = -1;

  for (let col = 0; col < HEATMAP_WEEKS; col++) {
    for (let row = 0; row < 7; row++) {
      const utcDayMs = startSunday + (col * 7 + row) * DAY_MS;
      const key = fmtKey(utcDayMs);
      const isFuture = utcDayMs > todayUtcMidnight;
      const dayEvents = byDate.get(key) || [];

      if (row === 0) {
        let firstOfMonth = null;
        for (let offset = 0; offset < 7; offset++) {
          const candMs = utcDayMs + offset * DAY_MS;
          if (candMs > todayUtcMidnight) break;
          const cd = new Date(candMs);
          if (cd.getUTCDate() === 1) {
            firstOfMonth = cd.getUTCMonth();
            break;
          }
        }
        if (firstOfMonth !== null && firstOfMonth !== prevMonth && col <= HEATMAP_WEEKS - 3) {
          if (!monthMarkers.length || col - monthMarkers.at(-1).col >= 3) {
            monthMarkers.push({ col, label: `${firstOfMonth + 1}月` });
          }
          prevMonth = firstOfMonth;
        }
      }

      let cellKind = 'empty';
      let intensity = 0;
      if (dayEvents.length) {
        const completed = dayEvents.filter(e => e.state === 'completed');
        const pending = dayEvents.filter(e => e.state !== 'completed');
        if (pending.length) {
          cellKind = 'scheduled';
          intensity = 1;
        } else if (completed.length) {
          const hasGlobal = completed.some(e => e.resetType === 'global' || e.resetType === 'global_and_banked');
          const hasBanked = completed.some(e => e.resetType === 'banked' || e.resetType === 'global_and_banked');
          if (hasGlobal && hasBanked) cellKind = 'split';
          else if (hasBanked) cellKind = 'banked';
          else cellKind = 'global';
          intensity = completed.length >= 2 ? 2 : 1;
        }
      } else if (isFuture) {
        cellKind = 'future';
      }

      cells.push({ key, col, row, isFuture, cellKind, intensity, events: dayEvents });
    }
  }

  return { cells, monthMarkers };
}

function renderExtraInspect(stripNode, prod, events, isComplementary, complementaryLabel, nowMs) {
  stripNode.replaceChildren();
  if (!events || !events.length) {
    stripNode.append(el('span', 'zone-line-muted', '悬停或点选色块查看当日记录'));
    return;
  }
  const primary = events[0];
  if (isComplementary) {
    const rel = formatRelativeDays(primary.time, nowMs);
    const line = el('div', 'zone-fact-line');
    line.append(
      el('span', 'zone-line-muted', `${complementaryLabel}：`),
      el('strong', 'zone-line-strong', rel || ''),
      el('span', 'zone-line-muted', `${rel ? ' · ' : ''}${formatSlashDateTime(primary.time)} (北京时间)`)
    );
    stripNode.append(line);
    return;
  }

  stripNode.append(el('strong', 'heatmap-inspect-count', `${events.length} 条重置信号`));
  for (const event of events) {
    const stateLabel = event.state === 'completed' ? '已完成' : '已排期';
    const line = el('div', 'zone-fact-line');
    line.append(
      el('span', 'zone-line-muted', `${formatResetType(event.resetType)} · ${stateLabel} · `),
      el('strong', 'zone-line-strong', `${formatSlashDateTime(event.time)} (北京时间)`)
    );
    stripNode.append(line);
  }
}

function buildZoneMain(key, prod, st, nowMs) {
  const main = el('div', 'zone-main');

  const head = el('div', 'reset-zone-head');
  head.append(createProductBrand(prod));
  main.append(head);

  const hero = el('div', `status-hero is-${st.tone}`);
  const heroLine = el('div', 'status-hero-line');
  heroLine.append(
    el('span', 'status-dot'),
    el('span', 'status-hero-text', st.heroText)
  );
  hero.append(heroLine);
  const note = el('div', 'status-hero-note', st.heroNote);
  note.hidden = !st.heroNote;
  hero.append(note);
  main.append(hero);

  const facts = el('div', 'zone-facts');
  if (st.latest) {
    const rel = formatRelativeDays(st.latest.time, nowMs);
    const timeLine = el('div', 'zone-fact-line');
    timeLine.append(
      el('span', 'zone-line-muted', '上次：'),
      el('strong', 'zone-line-strong', rel || '已记录'),
      el('span', 'zone-line-muted', ` · ${formatSlashDateTime(st.latest.time)} (北京时间)`)
    );

    const modelLabel = key === 'agy' ? formatModelScope(st.latest.modelScope, st.latest.modelIds) : '';
    const planLabel = formatPlans(st.latest.plans);
    const scopeParts = [formatResetType(st.latest.resetType), modelLabel, planLabel].filter(Boolean);
    const scopeLine = el('div', 'zone-fact-line');
    scopeLine.append(
      el('span', 'zone-line-muted', '范围：'),
      el('span', 'zone-line-body', scopeParts.join(' · '))
    );

    facts.append(timeLine, scopeLine);
  } else {
    facts.append(el('div', 'zone-fact-line zone-line-muted', '上次：暂无公开记录'));
  }

  main.append(facts);
  return main;
}

function buildZoneExtra(key, prod, st, nowMs, isOpen) {
  const extra = el('div', 'zone-extra');
  extra.inert = !isOpen;
  extra.setAttribute('aria-hidden', String(!isOpen));

  const extraHead = el('div', 'zone-extra-head');
  extraHead.append(el('span', 'zone-extra-title', '近一年分布'));

  const legend = el('div', 'heatmap-legend');
  const legendItems = key === 'codex'
    ? [['is-global', '全局重置'], ['is-banked', '重置卡'], ['is-split', '全局+卡'], ['is-scheduled', '计划']]
    : [['is-global', '全局重置'], ['is-scheduled', '计划']];
  for (const [cls, text] of legendItems) {
    const item = el('span', 'legend-item');
    item.append(el('span', `hm-swatch ${cls}`), document.createTextNode(text));
    legend.append(item);
  }
  extraHead.append(legend);

  const model = buildHeatmapModel(prod, nowMs);
  const boardScroll = el('div', 'heatmap-scroll');
  boardScroll.setAttribute('role', 'region');
  boardScroll.setAttribute('aria-label', `${prod.name} 近一年重置分布`);
  const board = el('div', 'heatmap-board');

  const monthRow = el('div', 'heatmap-months');
  for (const m of model.monthMarkers) {
    const lbl = el('span', 'heatmap-month', m.label);
    lbl.style.gridColumnStart = String(m.col + 1);
    monthRow.append(lbl);
  }

  const bodyRow = el('div', 'heatmap-body');
  const weekdays = el('div', 'heatmap-weekdays');
  weekdays.setAttribute('aria-hidden', 'true');
  for (const label of ['', '一', '', '三', '', '五', '']) {
    weekdays.append(el('span', '', label));
  }

  const grid = el('div', 'heatmap-grid');
  const strip = el('div', 'zone-extra-foot');
  const tooltip = el('div', 'heatmap-tooltip');
  tooltip.id = `heatmap-tooltip-${prod.id}`;
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  const showTooltip = events => {
    renderExtraInspect(tooltip, prod, events, false, '', nowMs);
    tooltip.hidden = false;
  };

  let compRecord = null;
  let compLabel = '';
  if (key === 'codex' && st.latest?.resetType === 'banked' && prod.latestGlobal) {
    compRecord = prod.latestGlobal;
    compLabel = '上次全局重置';
  } else if (key === 'agy' && st.latest?.modelScope !== 'all_models') {
    const allModelsEv = (prod.events || []).find(e => e.state === 'completed' && e.modelScope === 'all_models');
    if (allModelsEv) {
      compRecord = allModelsEv;
      compLabel = '上次全模型重置';
    }
  }

  let activeLockedNode = null;
  const refreshStrip = () => {
    const lockedKey = resetState.lockedDayByProduct[prod.id];
    const lockedCell = lockedKey ? model.cells.find(c => c.key === lockedKey && c.events.length) : null;
    if (lockedCell) {
      renderExtraInspect(strip, prod, lockedCell.events, false, '', nowMs);
    } else if (compRecord) {
      renderExtraInspect(strip, prod, [compRecord], true, compLabel, nowMs);
    } else {
      renderExtraInspect(strip, prod, [], false, '', nowMs);
    }
  };

  for (const cell of model.cells) {
    const hasEvents = cell.events.length > 0;
    const node = el(
      hasEvents ? 'button' : 'span',
      `hm-cell is-${cell.cellKind}${cell.intensity === 2 ? ' is-strong' : ''}`
    );
    node.dataset.date = cell.key;
    if (hasEvents) {
      node.type = 'button';
      node.setAttribute('aria-pressed', String(resetState.lockedDayByProduct[prod.id] === cell.key));
      const descriptions = cell.events.map(event => `${formatResetType(event.resetType)} · ${event.state === 'completed' ? '已完成' : '已排期'} · ${formatSlashDateTime(event.time)} (北京时间)`);
      node.setAttribute('aria-label', `${cell.key}，${cell.events.length} 条重置信号：${descriptions.join('；')}`);
      node.setAttribute('aria-describedby', tooltip.id);
      if (resetState.lockedDayByProduct[prod.id] === cell.key) {
        node.classList.add('is-selected');
        activeLockedNode = node;
      }
      node.addEventListener('pointerenter', () => {
        showTooltip(cell.events);
      });
      node.addEventListener('pointerleave', () => {
        tooltip.hidden = true;
      });
      node.addEventListener('focus', () => {
        showTooltip(cell.events);
      });
      node.addEventListener('blur', () => {
        tooltip.hidden = true;
        refreshStrip();
      });
      node.addEventListener('click', () => {
        if (resetState.lockedDayByProduct[prod.id] === cell.key) {
          resetState.lockedDayByProduct[prod.id] = null;
          node.classList.remove('is-selected');
          node.setAttribute('aria-pressed', 'false');
          activeLockedNode = null;
        } else {
          if (activeLockedNode) { activeLockedNode.classList.remove('is-selected'); activeLockedNode.setAttribute('aria-pressed', 'false'); }
          resetState.lockedDayByProduct[prod.id] = cell.key;
          node.classList.add('is-selected');
          node.setAttribute('aria-pressed', 'true');
          activeLockedNode = node;
        }
        refreshStrip();
      });
    }
    grid.append(node);
  }

  refreshStrip();
  bodyRow.append(weekdays, grid);
  board.append(monthRow, bodyRow);
  boardScroll.append(board, tooltip);
  extra.append(extraHead, boardScroll, strip);
  return extra;
}

function renderResetUnified(container, isOpen) {
  container.replaceChildren();
  const wrap = el('div', 'reset-summary');

  if (resetState.status === 'loading') {
    wrap.append(el('p', 'reset-empty-msg', '正在读取监控状态…'));
    container.append(wrap);
    return;
  }

  if (resetState.status === 'error' || !resetState.data) {
    const zone = el('div', 'reset-zone is-codex');
    zone.append(el('div', 'reset-empty-msg', '当前未能读取重置快照，暂无法判断最新预警。'));
    wrap.append(zone);
    container.append(wrap);
    return;
  }

  const nowMs = Date.now();
  const { data } = resetState;
  const freshness = evaluateFreshness(data, nowMs);
  const zonesWrap = el('div', 'reset-zones');

  for (const key of ['codex', 'agy']) {
    const prod = data.products[key];
    const st = deriveAlertState(prod, freshness, nowMs);
    const zone = el('section', `reset-zone is-${key}`);
    zone.setAttribute('aria-label', `${prod.name} 重置监控`);
    zone.dataset.product = key;
    zone.append(
      buildZoneMain(key, prod, st, nowMs),
      buildZoneExtra(key, prod, st, nowMs, isOpen)
    );
    zonesWrap.append(zone);
  }

  wrap.append(zonesWrap);
  container.append(wrap);
}

/* ================= AI 资讯 (news/updates) ================= */
function newsElement(item, className, includeTitle = true) {
  const raw = item.destinationUrl;
  let url;
  try { const parsed = new URL(raw); if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) url = parsed.href; } catch {}
  const node = el(url ? 'a' : 'span', className, includeTitle ? item.title : undefined);
  if (url) { node.href = url; node.target = '_blank'; node.rel = 'noopener noreferrer'; }
  return node;
}
function buildUpdatesZone(trackKey, track, daily, toneClass, nowMs, isOpen) {
  const zone = el('section', `reset-zone is-${toneClass}`);
  zone.setAttribute('aria-label', track.name);

  const items = track.items || [];
  const lead = items[0];
  const leadTime = lead ? lead.publishedAt : null;
  const ageHrs = leadTime ? (nowMs - Date.parse(leadTime)) / 3600000 : Infinity;
  const isFresh = ageHrs >= 0 && ageHrs <= 24;

  const main = el('div', 'zone-main');
  const head = el('div', 'reset-zone-head');
  head.append(el('span', 'reset-product-name', track.name));
  main.append(head);

  const heroTone = trackKey === 'hot'
    ? (daily?.hasMajorNews || isFresh ? 'active' : 'idle')
    : (isFresh ? 'active' : 'idle');
  const hero = el('div', `status-hero is-${heroTone}`);
  const heroLine = el('div', 'status-hero-line');
  heroLine.append(el('span', 'status-dot'));
  if (lead) {
    const link = newsElement(lead, 'status-hero-text is-news');
    link.dataset.newsId = lead.id;
    heroLine.append(link);
  } else {
    heroLine.append(el('span', 'status-hero-text is-news', '暂未收录近期动态'));
  }
  hero.append(heroLine);
  main.append(hero);

  const facts = el('div', 'zone-facts');
  if (lead) {
    const brief = formatBriefAgo(leadTime, nowMs) || (lead.timePrecision === 'original_day' ? '发布于' : '收录于');
    const timeLine = el('div', 'zone-fact-line news-time-line');
    if (leadTime) timeLine.append(el('strong', 'news-time-relative', brief),el('span', '', ` · ${formatMonthDayClock(leadTime)} (北京时间)`));
    else timeLine.append(el('strong', 'news-time-relative', lead.dateLabel ? `${lead.dateLabel.slice(5).replace('-', '/')} ${lead.timePrecision === 'original_day' ? '发布' : '收录'}` : '时间待核实'));
    facts.append(timeLine);
  }
  main.append(facts);

  // Right-side revealed Top 5 list
  const extra = el('div', 'zone-extra');
  extra.inert = !isOpen;
  extra.setAttribute('aria-hidden', String(!isOpen));

  const list = el('div', 'extra-list');
  const extraItems = items.length > 1 ? items.slice(1, 6) : items;
  extraItems.forEach((item, idx) => {
    const rankNum = items.length > 1 ? idx + 2 : idx + 1;
    const row = newsElement(item, 'extra-row', false);
    row.dataset.newsId = item.id;
    const ts = item.publishedAt;
    const ago = formatBriefAgo(ts, nowMs);
    const metaText = ago || (item.dateLabel ? `${item.dateLabel.slice(5).replace('-', '/')} ${item.timePrecision === 'original_day' ? '发布' : '收录'}` : '时间未知');
    row.append(
      el('span', 'extra-rank', String(rankNum).padStart(2, '0')),
      el('span', 'extra-row-title', item.title),
      el('span', 'extra-row-meta', metaText)
    );
    list.append(row);
  });

  extra.append(list);
  zone.append(main, extra);
  return zone;
}

function renderUpdatesUnified(container, isOpen) {
  container.replaceChildren();
  const wrap = el('div', 'reset-summary');

  if (updatesState.status === 'loading') {
    wrap.append(el('p', 'reset-empty-msg', '正在读取 AI 资讯…'));
    container.append(wrap);
    return;
  }

  if (updatesState.status === 'error' || !updatesState.data?.tracks) {
    const zone = el('div', 'reset-zone is-peach');
    zone.append(el('div', 'reset-empty-msg', '当前未能读取资讯快照。'));
    wrap.append(zone);
    container.append(wrap);
    return;
  }

  const nowMs = Date.now();
  const { tracks, daily } = updatesState.data;
  const zonesWrap = el('div', 'reset-zones is-compact');
  const order = [
    ['hot', 'peach'],
    ['models', 'mist'],
    ['products', 'sage']
  ];
  for (const [key, tone] of order) {
    if (tracks[key]) {
      zonesWrap.append(buildUpdatesZone(key, tracks[key], daily, tone, nowMs, isOpen));
    }
  }
  wrap.append(zonesWrap);
  container.append(wrap);
}

/* ================= LLM 排行榜 (news/rankings) ================= */
function buildRankingsZone(track, isOpen) {
  const zone = el('section', `reset-zone is-${track.tone || 'lavender'}`);
  zone.setAttribute('aria-label', `${track.name}排行榜`);

  const items = track.items || [];
  const podiumItems = items.slice(0, 3);
  const moreItems = items.slice(3, 8);

  const main = el('div', 'zone-main');
  const head = el('div', 'reset-zone-head ranking-head');
  head.append(
    el('span', 'reset-product-name', track.name + (track.mock ? ' · Mock' : '')),
    el('span', 'zone-col-hint rank-price-heading', '输入/输出单价')
  );
  main.append(head);

  const podium = el('div', 'podium-list');
  podiumItems.forEach((m, idx) => {
    const place = idx + 1;
    const row = el('div', `podium-row is-place-${place}${place === 1 ? ' is-top1' : ' is-runner'}`);
    row.append(
      createRankIcon(place),
      el('span', 'podium-name', m.name),
      createPricePairNode(m.apiPrice)
    );
    podium.append(row);
  });
  main.append(podium);

  // Right-side revealed #4..#8 models ("展开更多")
  const extra = el('div', 'zone-extra ranking-extra');
  extra.inert = !isOpen;
  extra.setAttribute('aria-hidden', String(!isOpen));

  const list = el('div', 'extra-list');
  moreItems.forEach((m, idx) => {
    const rankNum = m.rank || (idx + 4);
    const row = el('div', 'extra-row is-ranking-row');
    row.append(
      el('span', 'extra-rank', String(rankNum).padStart(2, '0')),
      el('span', 'extra-model-name', m.name),
      createPricePairNode(m.apiPrice)
    );
    list.append(row);
  });

  extra.append(list);
  zone.append(main, extra);
  return zone;
}

function buildCreativeZone(track, isOpen) {
  const zone = el('section', 'reset-zone is-yolk creative-zone');
  zone.setAttribute('aria-label', '内容创作排行榜');

  const main = el('div', 'zone-main creative-main');
  const head = el('div', 'reset-zone-head');
  head.append(el('span', 'reset-product-name', track.name + (track.mock ? ' · Mock' : '')));

  const mainRows = el('div', 'creative-rows');
  track.groups.forEach(group => {
    const lane = el('div', 'creative-lane');
    lane.append(el('span', 'creative-lane-label', group.name));
    const top1 = group.items[0];
    if (top1) {
      const cell = el('div', 'creative-cell is-place-1');
      cell.append(createRankIcon(1), el('span', 'creative-name', top1.name));
      lane.append(cell);
    }
    mainRows.append(lane);
  });

  main.append(head, mainRows);
  zone.append(main);

  const maxExtra = Math.max(0, ...track.groups.map(g => Math.min(2, Math.max(0, g.items.length - 1))));
  if (maxExtra > 0) {
    const extra = el('div', 'zone-extra creative-extra');
    extra.inert = !isOpen;
    extra.setAttribute('aria-hidden', String(!isOpen));

    const spacer = el('div', 'reset-zone-head creative-extra-spacer');
    spacer.setAttribute('aria-hidden', 'true');
    spacer.append(el('span', 'reset-product-name', track.name));

    const moreRows = el('div', 'creative-rows is-more');
    moreRows.style.setProperty('--creative-more-cols', String(Math.max(2, maxExtra)));
    track.groups.forEach(group => {
      const moreItems = group.items.slice(1, 3);
      const lane = el('div', `creative-lane is-more${moreItems.length ? '' : ' is-empty-lane'}`);
      const mobileLbl = el('span', 'creative-lane-label creative-mobile-label', group.name);
      lane.append(mobileLbl);
      moreItems.forEach((item, i) => {
        const place = i + 2;
        const cell = el('div', `creative-cell is-more is-place-${place}`);
        cell.append(createRankIcon(place), el('span', 'creative-name', item.name));
        lane.append(cell);
      });
      moreRows.append(lane);
    });

    extra.append(spacer, moreRows);
    zone.append(extra);
  }
  return zone;
}

function renderRankingsUnified(container, isOpen) {
  container.replaceChildren();
  const wrap = el('div', 'reset-summary');

  if (rankingsState.status === 'loading') {
    wrap.append(el('p', 'reset-empty-msg', '正在读取模型排行榜…'));
    container.append(wrap);
    return;
  }

  if (rankingsState.status === 'error' || !Array.isArray(rankingsState.data?.tracks)) {
    const zone = el('div', 'reset-zone is-lavender');
    zone.append(el('div', 'reset-empty-msg', '当前未能读取排行榜快照。'));
    wrap.append(zone);
    container.append(wrap);
    return;
  }

  const zonesWrap = el('div', 'reset-zones is-compact');
  for (const track of rankingTracks(rankingsState.data)) {
    if (track.id === 'creative') zonesWrap.append(buildCreativeZone(track, isOpen));
    else if (track.items.length) zonesWrap.append(buildRankingsZone(track, isOpen));
    else {
      const zone = el('section', `reset-zone is-${track.tone} ranking-pending`);
      const main = el('div', 'zone-main');
      const head = el('div', 'reset-zone-head');
      head.append(el('span', 'reset-product-name', track.name));
      main.append(head,el('p', 'ranking-pending-note', '榜单待补充'));
      zone.append(main);zonesWrap.append(zone);
    }
  }
  wrap.append(zonesWrap);
  container.append(wrap);
}

function mountNewsSlots() {
  const activeNewsCol = expandedColumns.get('news');
  const resetSlot = panel.querySelector('[data-summary-slot="news/reset"]');
  if (resetSlot) renderResetUnified(resetSlot, activeNewsCol === 'reset');

  const updatesSlot = panel.querySelector('[data-summary-slot="news/updates"]');
  if (updatesSlot) renderUpdatesUnified(updatesSlot, activeNewsCol === 'updates');

  const rankingsSlot = panel.querySelector('[data-summary-slot="news/rankings"]');
  if (rankingsSlot) renderRankingsUnified(rankingsSlot, activeNewsCol === 'rankings');
}

async function loadAllSnapshots() {
  const tasks = [];
  if (!(resetState.status === 'ready' && resetState.data)) {
    tasks.push(
      fetch('/data/reset.json', { headers: { Accept: 'application/json' } })
        .then(r => { if (!r.ok) throw new Error(); return r.json(); })
        .then(json => {
          if (!json?.products?.codex || !json?.products?.agy) throw new Error();
          resetState.data = json;
          resetState.status = 'ready';
        })
        .catch(() => { resetState.status = 'error'; })
    );
  }
  if (!(updatesState.status === 'ready' && updatesState.data)) {
    tasks.push(
      fetch('/data/updates-curated.json', { headers: { Accept: 'application/json' } })
        .then(r => { if (!r.ok) throw new Error(); return r.json(); })
        .then(json => {
          if (!json?.tracks) throw new Error();
          updatesState.data = json;
          updatesState.status = 'ready';
        })
        .catch(() => { updatesState.status = 'error'; })
    );
  }
  if (!(rankingsState.status === 'ready' && rankingsState.data)) {
    tasks.push(
      fetch('/data/rankings-curated.json', { headers: { Accept: 'application/json' } })
        .then(r => { if (!r.ok) throw new Error(); return r.json(); })
        .then(json => {
          if (!Array.isArray(json?.tracks)) throw new Error();
          rankingsState.data = json;
          rankingsState.status = 'ready';
        })
        .catch(() => { rankingsState.status = 'error'; })
    );
  }
  if (tasks.length) {
    await Promise.all(tasks);
    mountNewsSlots();
  }
}

function readInitialView() {
  const [module, item, ...rest] = location.hash.slice(1).split('/');
  let savedModule;
  try { savedModule = sessionStorage.getItem('ai-hub:selected-module'); } catch {}
  const selected = Object.hasOwn(modules, module) ? module : Object.hasOwn(modules, savedModule) ? savedModule : 'news';
  const match = !rest.length && modules[selected].items.find(([id]) => id === item);
  return { module: selected, item: match || null };
}
function navigate(module) {
  currentModule = Object.hasOwn(modules, module) ? module : 'news';
  try { sessionStorage.setItem('ai-hub:selected-module', currentModule); } catch {}
  render(true);
  window.scrollTo(0, 0);
}
// Layout preview only: entries, icons and prominence tiers are editorial mock data.
const LIBRARY_ICON_SVGS = {
  bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3Z"/></svg>',
  ask: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19l1.2-4.2A7.5 7.5 0 1 1 20 11.5Z"/><path d="M10.2 9.5a2 2 0 1 1 2.9 1.8c-.7.4-1.1.9-1.1 1.7M12 15.8h.01"/></svg>',
  plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="6" cy="6" r="2.2"/><circle cx="18" cy="7" r="2.2"/><circle cx="18" cy="17" r="2.2"/><path d="M8.2 6.5h7.6M7.5 7.7l8.7 8"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H12v16H6.5A2.5 2.5 0 0 0 4 22V6.5ZM20 6.5A2.5 2.5 0 0 0 17.5 4H12v16h5.5a2.5 2.5 0 0 1 2.5 2V6.5Z"/></svg>',
  pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18.5 4.5a2.8 2.8 0 0 1 0 4L9 18l-4.5 1.2L5.7 14.7 15.2 5.2a2.8 2.8 0 0 1 3.3-.7Z"/><path d="M13.5 6.8l3.7 3.7"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4M11 8.2v3.3M11 14h.01"/></svg>',
  compass: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><polygon points="15.2 8.8 13.4 13.4 8.8 15.2 10.6 10.6 15.2 8.8" fill="currentColor" fill-opacity=".2"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6-5.6-1.9 5.6-1.9L12 3Z"/><path d="M18.5 16.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"/></svg>',
  puzzle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 4h4v2.2a1.8 1.8 0 1 0 0 3.6V12h2.2a1.8 1.8 0 1 1 3.6 0V14h-2.2a1.8 1.8 0 1 0 0 3.6V20h-4v-2.2a1.8 1.8 0 1 0-3.6 0V20H6v-4h2.2a1.8 1.8 0 1 0 0-3.6H6V8h4V4Z"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z"/><circle cx="12" cy="12" r="2.6"/></svg>',
  scales: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v16M5 8h14M8 20h8M5 8l-2.5 5h5L5 8ZM19 8l-2.5 5h5L19 8Z"/></svg>',
  git: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7" cy="6" r="2.2"/><circle cx="7" cy="18" r="2.2"/><circle cx="17" cy="10" r="2.2"/><path d="M7 8.2v7.6M17 12.2a4.5 4.5 0 0 1-4.5 4.5H9.2"/></svg>',
  cursor: '<svg viewBox="0 0 24 24" fill="none"><polygon points="12,3 20,7.6 20,16.4 12,21 4,16.4 4,7.6" fill="#2b2b2b"/><polygon points="12,3 20,7.6 12,12.2 4,7.6" fill="#4f4f4f"/><polygon points="12,12.2 20,7.6 20,16.4 12,21" fill="#181818"/><polygon points="12,6.4 16.6,9.2 12,17.2 11.4,12.4 7.4,9.2" fill="#f7f5ef"/></svg>',
  notebooklm: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#e8f0fe"/><path d="M6.5 15.5a5.5 5.5 0 0 1 11 0M8.8 15.5a3.2 3.2 0 0 1 6.4 0M11 15.5a1 1 0 0 1 2 0" stroke="#2f5bea" stroke-width="1.9" stroke-linecap="round"/></svg>',
  excalidraw: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#edeaff"/><path d="M8 16.2 15.6 7.8M13.5 7.5l2.8 2.5M7.2 16.8l2.5-.6-1.9-1.8-.6 2.4Z" stroke="#6965db" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  raycast: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#ffeceb"/><path d="M7.5 16.5 16.5 7.5M10.8 7.5h5.7v5.7M7.5 11.8v4.7h4.7" stroke="#ff6363" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  dify: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#e7f0ff"/><path d="M8.5 7.5h3.8a4.5 4.5 0 0 1 0 9H8.5v-9Z" stroke="#155eef" stroke-width="2" stroke-linejoin="round"/><circle cx="11.2" cy="12" r="1.4" fill="#155eef"/></svg>',
  openwebui: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#eceae4"/><circle cx="10" cy="12" r="3.6" stroke="#2c2a26" stroke-width="1.9"/><path d="M16.2 8.4v7.2" stroke="#2c2a26" stroke-width="2.1" stroke-linecap="round"/></svg>',
  n8n: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#ffecee"/><circle cx="7.5" cy="12" r="2" fill="#ea4b71"/><circle cx="16.5" cy="8.5" r="2" fill="#ea4b71"/><circle cx="16.5" cy="15.5" r="2" fill="#ea4b71"/><path d="M9.4 11.4 14.6 9.1M9.4 12.6l5.2 2.3" stroke="#ea4b71" stroke-width="1.7"/></svg>',
  browseruse: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#e6f5f0"/><rect x="6" y="7" width="12" height="10" rx="2" stroke="#1b8a6b" stroke-width="1.7"/><path d="M6 10h12M12.5 12.2l3.8 2.2-1.7.7-.7 1.7-1.4-4.6Z" stroke="#1b8a6b" stroke-width="1.5" stroke-linejoin="round"/></svg>',
  markitdown: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#eaf1f8"/><path d="M6.5 15.5v-7l3.2 3.8 3.2-3.8v7M16.8 8.8v6.4m0 0-2-2m2 2 2-2" stroke="#31689e" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  repomix: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="18" height="18" rx="5" fill="#f1ebfa"/><path d="M12 6.5 17.5 9.5v5L12 17.5 6.5 14.5v-5L12 6.5Z" stroke="#7552b5" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 12v5.5M12 12l5.5-2.5M12 12 6.5 9.5" stroke="#7552b5" stroke-width="1.5"/></svg>'
};

const LIBRARY_MOCK_DATA = {
  prompts: [
    {title:'把复杂知识讲成人话',intro:'用生活例子讲清难懂概念，不堆术语。',heat:3,icon:'bulb',content:'请向一个没有相关背景的人解释【概念】。先用一句话说明它解决什么问题，再用一个贴近生活的类比解释原理，并说明类比的边界。最后给一个具体例子。使用自然、简洁的中文，不堆术语；不确定的地方明确说明。'},
    {title:'让 AI 先问清楚再动手',intro:'先补齐目标和限制条件，减少来回返工。',heat:3,icon:'ask',content:'我想完成【任务】。请先检查目标、输入、限制与交付形式是否清楚。只问会真正影响结果的问题，每次最多三个；不要重复询问已提供的信息。条件明确后，先复述你的理解，再执行。无法确认的信息请标明，不要猜成事实。'},
    {title:'把零散想法整理成方案',intro:'从一堆碎念里理出目标、边界和下一步。',heat:2,icon:'plan',content:'下面是我的零散想法：【粘贴内容】。请保留原意，整理成目标、已知条件、待确认问题和下一步行动。区分我明确说过的内容与合理推测，不擅自添加需求。用简洁中文，让每个行动都有明确的产出。'},
    {title:'文章精读与行动清单',intro:'拆出观点与证据，留下三条可落地的动作。',heat:2,icon:'book',content:'请精读这篇文章：【文章】。概括作者的核心问题、主要结论和支撑证据，区分事实与观点；指出证据不足或值得质疑的地方。最后整理三条可执行的实践建议，不为了凑数编造内容。'},
    {title:'给文案减掉 AI 味',intro:'删掉套话与空泛形容，保留原本的语气。',heat:1,icon:'pen',content:'请修改以下文案：【文案】。保留原意和我的语气，删除套话、重复和空泛形容，用具体、自然的中文表达。不要增加未经证实的事实、数字或承诺。先给修改后的版本，再简短说明关键修改。'},
    {title:'帮我找出方案的漏洞',intro:'从反例和失败场景切入，提前排查隐患。',heat:1,icon:'search',content:'请审查我的方案：【方案】。不要默认认同。找出错误前提、逻辑跳跃、缺失条件和可能失败的场景。每个问题都给出理由、具体反例和可行修改；明确区分已确认的问题与仍需验证的风险。'}
  ],
  skills: [
    {title:'项目冷启动摸底',intro:'盘清仓库结构、命令与规范，生成项目手册。',heat:3,icon:'compass',filename:'project-bootstrap-SKILL.md',content:'---\nname: project-bootstrap\ndescription: 快速盘清仓库目录、构建测试命令与核心约束，输出项目 AGENTS.md。\n---\n\n1. 先检查目录结构、package.json / Makefile 与最近提交记录。\n2. 列出构建、测试、运行方式及关键目录职责。\n3. 输出简洁的项目规范文件，不猜测未验证的命令。'},
    {title:'周报与文档润色',intro:'把零散流水账改写成重点清晰、无黑话的汇报。',heat:3,icon:'sparkle',filename:'doc-polish-SKILL.md',content:'---\nname: doc-polish\ndescription: 润色中文周报、会议纪要、方案说明或邮件。\n---\n\n1. 先说结论，再按逻辑分点说明。\n2. 删除空话、套话与重复表达，保留原意和语气。\n3. 不编造未经提供的数字、进度或承诺。'},
    {title:'需求拆解与反问',intro:'先查现状再追问关键边界，避免需求模糊返工。',heat:2,icon:'puzzle',filename:'grilling-SKILL.md',content:'---\nname: grilling\ndescription: 在动手前对方案和需求做压力测试，暴露隐含假设与边界。\n---\n\n1. 先调查现有代码和文档事实，不问可自行查到的问题。\n2. 每次聚焦真正影响架构或返工的 1-3 个决策点。\n3. 达成一致后再给精简执行方案。'},
    {title:'前端视觉走查',intro:'自动检查桌面与手机视口截断、重叠与留白。',heat:2,icon:'eye',filename:'ui-visual-qa-SKILL.md',content:'---\nname: ui-visual-qa\ndescription: 在多视口下检查页面溢出、截断、对比度并留存截图。\n---\n\n1. 覆盖 1440x900 桌面端与 390x844 移动端视口。\n2. 验证零横向溢出、交互状态切换与控制台零报错。\n3. 发现视觉问题直接定位样式并复测截图。'},
    {title:'结构化竞品调研',intro:'按统一维度横向对比工具与方案，区分事实与推测。',heat:1,icon:'scales',filename:'structured-research-SKILL.md',content:'---\nname: structured-research\ndescription: 系统调研并对比技术框架、工具或产品方案。\n---\n\n1. 明确评估维度：能力、成本、风险、迁移代价。\n2. 严格区分已验证事实与合理推测，附来源链接。\n3. 给出面向当前场景的推荐结论。'},
    {title:'提交记录整理',intro:'按改动语义梳理变更摘要与验证范围。',heat:1,icon:'git',filename:'commit-review-SKILL.md',content:'---\nname: commit-review\ndescription: 提交前自查 diff，整理清晰提交信息与验证范围。\n---\n\n1. 检查工作区 diff，确认无遗漏调试代码或误改文件。\n2. 列出已运行的构建与测试结果，诚实说明未验证范围。\n3. 生成简洁、准确的提交说明。'}
  ],
  tools: [
    {title:'Codex',intro:'OpenAI 编程智能体，擅长多文件代码理解与自动化任务。',heat:3,img:'/assets/brands/codex-crayon-v2.png',url:'https://openai.com/codex/'},
    {title:'Antigravity',intro:'Google 推出的智能体协同开发环境，内置浏览器与工作流。',heat:3,img:'/assets/brands/antigravity-crayon-v2.png',url:'https://antigravity.google/'},
    {title:'Cursor',intro:'深度集成大模型的 AI 代码编辑器，跨文件重构流畅。',heat:2,icon:'cursor',url:'https://www.cursor.com/'},
    {title:'NotebookLM',intro:'把文档和视频变成可溯源问答的个人知识库。',heat:2,icon:'notebooklm',url:'https://notebooklm.google.com/'},
    {title:'Excalidraw',intro:'手绘风格在线白板，画架构图和草图极快且耐看。',heat:1,icon:'excalidraw',url:'https://excalidraw.com/'},
    {title:'Raycast',intro:'快捷键驱动的 Mac 效率启动器，随时呼出常用 AI 指令。',heat:1,icon:'raycast',url:'https://www.raycast.com/'}
  ],
  opensource: [
    {title:'Dify',intro:'可视化 LLM 应用与 Agent 工作流编排平台。',heat:3,icon:'dify',meta:'★ 90k+',url:'https://github.com/langgenius/dify'},
    {title:'Open WebUI',intro:'界面清爽的自托管大模型对话前端，兼容 Ollama。',heat:3,icon:'openwebui',meta:'★ 85k+',url:'https://github.com/open-webui/open-webui'},
    {title:'n8n',intro:'可自部署的自动化工作流引擎，内置丰富 AI 节点。',heat:2,icon:'n8n',meta:'★ 75k+',url:'https://github.com/n8n-io/n8n'},
    {title:'Browser Use',intro:'让大模型像人一样操作真实浏览器完成任务。',heat:2,icon:'browseruse',meta:'★ 55k+',url:'https://github.com/browser-use/browser-use'},
    {title:'MarkItDown',intro:'微软开源的多格式文档转 Markdown 预处理工具。',heat:1,icon:'markitdown',meta:'★ 45k+',url:'https://github.com/microsoft/markitdown'},
    {title:'Repomix',intro:'一键把代码仓库打包成对 AI 友好的单文件上下文。',heat:1,icon:'repomix',meta:'★ 15k+',url:'https://github.com/yamadashy/repomix'}
  ]
};

function showLibraryToast(message) {
  const status = document.querySelector('.contact-copy-status');
  if (!status) return;
  clearTimeout(copyStatusTimer);
  status.textContent = message;
  status.classList.add('visible');
  copyStatusTimer = setTimeout(() => status.classList.remove('visible'), 2500);
}

function triggerSkillDownload(filename, content) {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildLibraryIcon(colId, item) {
  const wrap = el('span', `library-icon is-${colId}${item.img ? ' is-img' : ''}`);
  wrap.setAttribute('aria-hidden', 'true');
  if (item.img) {
    const img = document.createElement('img');
    img.src = item.img;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    wrap.append(img);
  } else if (item.icon && LIBRARY_ICON_SVGS[item.icon]) {
    wrap.innerHTML = LIBRARY_ICON_SVGS[item.icon];
  }
  return wrap;
}

function renderLibraryColumn(colId, container) {
  const raw = LIBRARY_MOCK_DATA[colId];
  if (!Array.isArray(raw) || !raw.length) return;
  container.classList.add('library-column-body', `is-${colId}`);
  const list = el('div', 'library-list');
  const isPrompt = colId === 'prompts';
  const isSkill = colId === 'skills';
  const isButton = isPrompt || isSkill;
  const items = [...raw].sort((a, b) => (b.heat || 0) - (a.heat || 0));

  items.forEach(item => {
    const level = Math.min(3, Math.max(1, item.heat || 1));
    const row = el(isButton ? 'button' : 'a', `library-row is-heat-${level}`);
    const cueDefault = isPrompt ? '点击复制' : isSkill ? '下载 MD' : '前往 ↗';
    const cueEl = el('span', 'library-row-cue', cueDefault);

    if (isPrompt) {
      row.type = 'button';
      row.setAttribute('aria-label', `${item.title}，点击复制提示词`);
      let resetTimer = null;
      row.addEventListener('click', async () => {
        clearTimeout(resetTimer);
        try {
          await navigator.clipboard.writeText(item.content);
          cueEl.textContent = '✓ 已复制';
          row.classList.add('is-done');
          showLibraryToast(`已复制提示词：${item.title}`);
        } catch {
          showLibraryToast('未能复制提示词，请再试一次');
        }
        resetTimer = setTimeout(() => {
          cueEl.textContent = cueDefault;
          row.classList.remove('is-done');
        }, 1800);
      });
    } else if (isSkill) {
      row.type = 'button';
      row.setAttribute('aria-label', `${item.title}，点击下载 Skill 文件`);
      let resetTimer = null;
      row.addEventListener('click', () => {
        clearTimeout(resetTimer);
        triggerSkillDownload(item.filename || `${item.title}.md`, item.content);
        cueEl.textContent = '✓ 已下载';
        row.classList.add('is-done');
        showLibraryToast(`已下载 ${item.filename || 'SKILL.md'}`);
        resetTimer = setTimeout(() => {
          cueEl.textContent = cueDefault;
          row.classList.remove('is-done');
        }, 1800);
      });
    } else {
      row.href = item.url;
      row.target = '_blank';
      row.rel = 'noopener noreferrer';
      row.setAttribute('aria-label', `${item.title}，新标签跳转`);
    }

    const main = el('span', 'library-row-main');
    const titleWrap = el('span', 'library-row-title-wrap');
    titleWrap.append(el('span', 'library-row-title', item.title));
    main.append(buildLibraryIcon(colId, item), titleWrap);
    if (item.meta) main.append(el('span', 'library-meta is-stars', item.meta));

    const drawer = el('span', 'library-row-drawer');
    const drawerInner = el('span', 'library-row-drawer-inner');
    drawerInner.append(el('span', 'library-row-intro', item.intro), cueEl);
    drawer.append(drawerInner);

    row.append(main, drawer);
    list.append(row);
  });
  container.append(list);
}

function render(animateSwitch = false) {
  document.querySelector('.hub').dataset.module = currentModule;
  tabs.forEach(tab => {
    const selected = tab.dataset.module === currentModule;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
  });
  panel.setAttribute('aria-labelledby', `tab-${currentModule}`);
  const columns = document.createElement('div');
  columns.className = `cards ${currentModule}`;
  const module = currentModule;
  function updateExpansion() {
    if (module !== 'news') return;
    const active = expandedColumns.get(module);
    columns.style.setProperty('--column-tracks', modules[module].items.map(([id]) =>
      active ? (id === active ? 'minmax(0, 3.6fr)' : 'minmax(150px, 1fr)') : 'minmax(0, 1fr)'
    ).join(' '));
    columns.querySelectorAll('.module-column').forEach(column => {
      const colId = column.dataset.column;
      const open = colId === active;
      column.classList.toggle('expanded', open);
      column.querySelector('.column-toggle').setAttribute('aria-expanded', String(open));
      if (module === 'news') {
        column.querySelector('.column-summary').hidden = false;
        column.querySelector('.column-detail').hidden = true;
        column.querySelectorAll('.zone-extra').forEach(extraNode => {
          extraNode.inert = !open;
          extraNode.setAttribute('aria-hidden', String(!open));
        });
      } else {
        column.querySelector('.column-summary').hidden = open;
        column.querySelector('.column-detail').hidden = !open;
      }
    });
  }
  modules[currentModule].items.forEach(([id, name, accent]) => {
    const column = document.createElement('section');
    column.className = 'module-column';
    column.dataset.column = id;
    column.style.setProperty('--accent', accent);
    const heading = document.createElement('h2');
    if (module === 'library') {
      heading.id = `heading-library-${id}`;
      heading.className = 'library-heading';
      const title = el('span', 'card-title', name);
      const line = el('span', 'column-rule');
      line.setAttribute('aria-hidden', 'true');
      heading.append(title, line);
      const content = el('div', 'library-content');
      content.setAttribute('role', 'region');
      content.setAttribute('aria-labelledby', heading.id);
      content.dataset.contentSlot = `library/${id}`;
      renderLibraryColumn(id, content);
      const card = el('div', 'overview-card');
      card.append(heading, content);
      column.append(card);
      columns.append(column);
      return;
    }
    const toggle = document.createElement('button');
    toggle.className = 'column-toggle';
    toggle.id = `column-${currentModule}-${id}`;
    const summaryId = `summary-${currentModule}-${id}`;
    const detailId = `detail-${currentModule}-${id}`;
    toggle.setAttribute('aria-controls', currentModule === 'news' ? summaryId : detailId);
    const titleRow = document.createElement('span');
    titleRow.className = 'column-toggle-row';
    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = name;
    const toggleIcon = document.createElement('span');
    toggleIcon.className = 'column-toggle-icon';
    toggleIcon.setAttribute('aria-hidden', 'true');
    toggleIcon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M12 5.5v13M5.5 12h13"/></svg>';
    titleRow.append(title, toggleIcon);
    const line = document.createElement('span');
    line.className = 'column-rule';
    line.setAttribute('aria-hidden', 'true');
    toggle.append(titleRow, line);
    heading.append(toggle);
    const preview = document.createElement('div');
    preview.className = 'overview-card';
    const summary = document.createElement('div');
    summary.className = 'column-summary';
    summary.id = summaryId;
    summary.setAttribute('role', 'region');
    summary.setAttribute('aria-label', `${name}简况`);
    summary.dataset.summarySlot = `${currentModule}/${id}`;
    const detail = document.createElement('div');
    detail.className = 'column-detail';
    detail.id = detailId;
    detail.setAttribute('role', 'region');
    detail.setAttribute('aria-label', `${name}详情`);
    detail.dataset.contentSlot = `${currentModule}/${id}`;
    toggle.addEventListener('click', () => {
      expandedColumns.set(module, expandedColumns.get(module) === id ? null : id);
      updateExpansion();
    });
    preview.append(heading, summary, detail);
    column.append(preview);
    columns.append(column);
  });
  panel.replaceChildren(columns);
  mountNewsSlots();
  updateExpansion();
  if (animateSwitch) {
    panel.classList.remove('enter');
    requestAnimationFrame(() => panel.classList.add('enter'));
  }
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => navigate(tab.dataset.module));
  tab.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus();
    navigate(tabs[next].dataset.module);
  });
});
render(false);
loadAllSnapshots();

// Hover is optional: keyboard focus and touch/click expose the same information.
const contactItems = [...document.querySelectorAll('.contact-item')];
function showContact(item, visible) {
  item.querySelector('.contact-trigger').setAttribute('aria-expanded', String(visible));
  item.querySelector('.contact-card').hidden = !visible;
}
function openContact(item) {
  contactItems.forEach(other => showContact(other, other === item));
}
let copyStatusTimer;
async function copyContactId(item) {
  const id = item.dataset.copyId;
  if (!id) return;
  const label = item.dataset.copyLabel || '账号';
  const status = document.querySelector('.contact-copy-status');
  clearTimeout(copyStatusTimer);
  try {
    await navigator.clipboard.writeText(id);
    status.textContent = `${label}已复制`;
  } catch {
    status.textContent = `未能复制${label}，请再试一次`;
  }
  status.classList.add('visible');
  copyStatusTimer = setTimeout(() => status.classList.remove('visible'), 3000);
}
contactItems.forEach(item => {
  const trigger = item.querySelector('.contact-trigger');
  item.addEventListener('pointerenter', event => {
    if (event.pointerType === 'mouse') openContact(item);
  });
  item.addEventListener('pointerleave', event => {
    if (event.pointerType === 'mouse' && !item.querySelector(':focus-visible')) showContact(item, false);
  });
  item.addEventListener('focusin', event => {
    if (event.target.matches(':focus-visible')) openContact(item);
  });
  item.addEventListener('focusout', event => {
    if (!item.contains(event.relatedTarget)) showContact(item, false);
  });
  item.querySelector('[data-copy-contact]')?.addEventListener('click', () => { void copyContactId(item); });
  trigger.addEventListener('click', event => {
    if (item.dataset.copyId) {
      openContact(item);
      void copyContactId(item);
      return;
    }
    const open = trigger.getAttribute('aria-expanded') === 'true';
    if (event.detail > 0 && matchMedia('(hover: hover)').matches) openContact(item);
    else if (open) showContact(item, false);
    else openContact(item);
  });
});
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('.contact-rail')) contactItems.forEach(item => showContact(item, false));
});
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  const active = contactItems.find(item => item.querySelector('.contact-trigger').getAttribute('aria-expanded') === 'true');
  if (active) {
    active.querySelector('.contact-trigger').focus();
    showContact(active, false);
  }
});

// Use one instant with explicit Beijing and UTC zones. Hidden tabs do not tick.
const clockRows = [...document.querySelectorAll('.clock-row')].map(row => {
  const format = new Intl.DateTimeFormat('en-GB', {timeZone:row.dataset.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
  const digits = row.querySelector('.clock-digits');
  for (let i=0;i<8;i++) {
    const slot=document.createElement('span');
    slot.className=i===2||i===5?'clock-colon':'clock-digit';
    slot.setAttribute('aria-hidden','true');
    if(i===2||i===5)slot.textContent=':';
    digits.append(slot);
  }
  return {row,format,digits,previous:''};
});
let clockTimer;
function updateWorldClocks(animate=true) {
  const now=new Date();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  for(const clock of clockRows) {
    const parts=Object.fromEntries(clock.format.formatToParts(now).map(p=>[p.type,p.value]));
    const text=`${parts.hour}:${parts.minute}:${parts.second}`;
    const date=`${parts.year}-${parts.month}-${parts.day}`;
    const dateNode=clock.row.querySelector('.clock-date');
    dateNode.textContent=`${parts.month}/${parts.day}`;dateNode.dateTime=date;dateNode.title=date;
    clock.digits.dateTime=`${date}T${text}${clock.row.dataset.zone==='UTC'?'Z':'+08:00'}`;
    clock.digits.setAttribute('aria-label',`${clock.row.dataset.zone==='UTC'?'UTC':'北京时间'} ${date} ${text}`);
    [...text].forEach((digit,i)=>{
      if(i===2||i===5||clock.previous[i]===digit)return;
      const slot=clock.digits.children[i];slot.replaceChildren();
      const next=document.createElement('span');next.textContent=digit;
      if(animate&&!reduced&&clock.previous) {
        const old=document.createElement('span');old.textContent=clock.previous[i];old.className='digit-leave';
        old.addEventListener('animationend',()=>old.remove(),{once:true});slot.append(old);next.className='digit-enter';
      }
      slot.append(next);
    });
    clock.previous=text;
  }
  clearTimeout(clockTimer);
  if(!document.hidden)clockTimer=setTimeout(updateWorldClocks,1000-Date.now()%1000+10);
}
document.addEventListener('visibilitychange',()=>{clearTimeout(clockTimer);if(!document.hidden)updateWorldClocks(false)});
updateWorldClocks(false);

// Plain-language clock explanations: hover, keyboard and touch share one popover.
const clockGroup = document.querySelector('.world-clock');
const clockHelpRows = [...document.querySelectorAll('.clock-row')];
function closeClockHelp() {
  clockHelpRows.forEach(row=>{
    row.querySelector('.clock-help').hidden=true;
    row.querySelector('.clock-help-trigger').setAttribute('aria-expanded','false');
  });
}
function openClockHelp(row) {
  closeClockHelp();
  row.querySelector('.clock-help').hidden=false;
  row.querySelector('.clock-help-trigger').setAttribute('aria-expanded','true');
}
clockHelpRows.forEach(row=>{
  const trigger=row.querySelector('.clock-help-trigger');
  row.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')openClockHelp(row);});
  trigger.addEventListener('focus',()=>{if(trigger.matches(':focus-visible'))openClockHelp(row);});
  trigger.addEventListener('click',()=>{if(row.querySelector('.clock-help').hidden)openClockHelp(row);else closeClockHelp();});
});
clockGroup?.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!clockGroup.querySelector(':focus-visible'))closeClockHelp();});
clockGroup?.addEventListener('focusout',e=>{if(!clockGroup.contains(e.relatedTarget))closeClockHelp();});
document.addEventListener('pointerdown',e=>{if(!clockGroup?.contains(e.target))closeClockHelp();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeClockHelp();});

// Update only the status text; preserve expansion, heatmap selection and focus.
function tickResetCountdown() {
  if (document.hidden || !resetState.data) return;
  const now = Date.now();
  const freshness = evaluateFreshness(resetState.data, now);
  for (const zone of panel.querySelectorAll('.reset-zone[data-product]')) {
    const prod = resetState.data.products[zone.dataset.product];
    if (!prod) continue;
    const state = deriveAlertState(prod, freshness, now);
    const hero = zone.querySelector('.status-hero');
    const text = hero.querySelector('.status-hero-text');
    const note = hero.querySelector('.status-hero-note');
    hero.className = `status-hero is-${state.tone}`;
    if (text.textContent !== state.heroText) text.textContent = state.heroText;
    if (note.textContent !== state.heroNote) note.textContent = state.heroNote;
    note.hidden = !state.heroNote;
  }
}
setInterval(tickResetCountdown, 1000);
document.addEventListener('visibilitychange', tickResetCountdown);

let resetRefreshing = false;
async function refreshResetSnapshot() {
  if (document.hidden || resetRefreshing) return;
  resetRefreshing = true;
  try {
    const response = await fetch('/data/reset.json', {cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!response.ok) return;
    const data = await response.json();
    if (!data?.products?.codex || !data.products.agy || !(Date.parse(data.syncedAt) > Date.parse(resetState.data?.syncedAt || 0))) return;
    resetState.data = data;
    resetState.status = 'ready';
    const slot = panel.querySelector('[data-summary-slot="news/reset"]');
    if (slot) renderResetUnified(slot, expandedColumns.get('news') === 'reset');
  } catch { /* Keep the last successful snapshot and its freshness warning. */ }
  finally { resetRefreshing = false; }
}
setInterval(refreshResetSnapshot, 300000);
document.addEventListener('visibilitychange', () => {if (!document.hidden) void refreshResetSnapshot();});

let updatesRefreshing = false;
async function refreshUpdatesSnapshot() {
  if (document.hidden || updatesRefreshing) return;
  updatesRefreshing = true;
  try {
    const response = await fetch('/data/updates-curated.json', {cache:'no-store',signal:AbortSignal.timeout(8000)});
    if (!response.ok) return;
    const data = await response.json();
    if (!['hot','models','products'].every(key => Array.isArray(data?.tracks?.[key]?.items))) return;
    const nextTime = Date.parse(data.syncedAt);
    const previousTime = Date.parse(updatesState.data?.syncedAt);
    if (!Number.isFinite(nextTime) || (Number.isFinite(previousTime) && nextTime < previousTime)) return;
    if (JSON.stringify(data) === JSON.stringify(updatesState.data)) return;
    updatesState.data = data;
    updatesState.status = 'ready';
    const slot = panel.querySelector('[data-summary-slot="news/updates"]');
    if (slot) renderUpdatesUnified(slot, expandedColumns.get('news') === 'updates');
  } catch { /* Retain the last valid news snapshot on network or parsing failure. */ }
  finally { updatesRefreshing = false; }
}
void refreshUpdatesSnapshot();
setInterval(refreshUpdatesSnapshot, 300000);
document.addEventListener('visibilitychange', () => {if (!document.hidden) void refreshUpdatesSnapshot();});

// Align newly rendered icons with the existing page-wide beat, rather than
// restarting their animation when a tab, snapshot or expansion changes.
function syncIconMotion() {
  for (const animation of document.getAnimations()) {
    if (animation.animationName === 'column-hint-nudge' || animation.animationName === 'hub-icon-nudge') {
      if (animation.startTime !== 0) animation.startTime = 0;
    }
  }
}
syncIconMotion();
new MutationObserver(syncIconMotion).observe(panel, {
  childList:true,subtree:true,attributes:true,attributeFilter:['aria-expanded']
});

// GPU-composited custom cursor on fine-pointer desktops to avoid macOS CSS cursor:url() flicker during animations.
(function initCustomCursor() {
  if (!window.matchMedia?.('(hover: hover) and (pointer: fine)').matches) return;
  const cursor = el('div', 'site-cursor');
  cursor.setAttribute('aria-hidden', 'true');
  const defaultImg = document.createElement('img');
  defaultImg.src = '/assets/cursors/richfree-cursor-20.png';
  defaultImg.alt = '';
  const pointerImg = document.createElement('img');
  pointerImg.className = 'is-pointer';
  pointerImg.src = '/assets/cursors/richfree-pointer-20.png';
  pointerImg.alt = '';
  cursor.append(defaultImg, pointerImg);
  document.body.append(cursor);

  const interactiveSel = 'a[href],button,[role="button"],[role="tab"],summary';
  const hide = () => cursor.classList.remove('is-visible');
  window.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    if (!(defaultImg.complete && defaultImg.naturalWidth > 0)) return;
    document.documentElement.classList.add('has-custom-cursor');
    cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    const hit = e.target?.closest?.(interactiveSel);
    const isPointer = Boolean(hit && !hit.disabled && hit.getAttribute('aria-disabled') !== 'true');
    cursor.classList.toggle('is-pointer', isPointer);
    cursor.classList.add('is-visible');
  }, { passive: true });
  document.addEventListener('pointerleave', hide);
  window.addEventListener('blur', hide);
})();
