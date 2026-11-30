const modules = {
  news: { name: '实时信息', items: [['reset', '重置监控', 'var(--yolk)'], ['updates', 'AI 资讯', 'var(--mist)'], ['rankings', 'LLM 排行榜', 'var(--lavender)']] },
  library: { name: '经验库', items: [['prompts', '提示词', 'var(--sage)'], ['skills', 'Skill', 'var(--peach)'], ['tools', '工具', 'var(--mist)'], ['opensource', '开源项目', 'var(--lavender)']] }
};
const panel = document.querySelector('#module-panel');
const tabs = [...document.querySelectorAll('[role="tab"]')];
const initialView = readInitialView();
let currentModule = initialView.module;
const expandedColumns = new Map(Object.keys(modules).map(id => [id, null]));
if (initialView.item) expandedColumns.set(currentModule, initialView.item[0]);
if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);

const inlineScript = document.querySelector('#reset-snapshot');
let initialSnapshot = null;
if (inlineScript?.textContent) {
  try { initialSnapshot = JSON.parse(inlineScript.textContent); } catch {}
}

const resetState = {
  status: initialSnapshot ? 'ready' : 'loading',
  data: initialSnapshot,
  lockedDayByProduct: { codex: null, agy: null }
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

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function extLink(label, href, className = 'reset-link') {
  const a = el('a', className, label);
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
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
  if (diffMs < 0) return '';
  if (dateKeyInTz(p.ms) === dateKeyInTz(nowMs)) {
    const hrs = Math.floor(diffMs / 3600000);
    if (hrs < 1) return '刚刚';
    return spaced ? `${hrs} 小时前` : `今日 · ${hrs}小时前`;
  }
  const days = Math.max(1, Math.floor(diffMs / DAY_MS));
  return spaced ? `${days} 天前` : `${days}天前`;
}

function formatResetType(resetType) {
  if (resetType === 'banked') return '重置卡';
  if (resetType === 'global_and_banked') return '全局 + 重置卡';
  return '全局重置';
}

function resetTypeTone(resetType) {
  if (resetType === 'banked') return 'blue';
  if (resetType === 'global_and_banked') return 'split';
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

function formatUpcomingEta(sched, nowMs) {
  const win = sched?.scheduleWindow;
  if (!win?.endAt) return '已发布排期预告';
  const endMs = Date.parse(win.endAt);
  if (!Number.isFinite(endMs)) return '已发布排期预告';
  const remainHrs = Math.max(1, Math.ceil((endMs - nowMs) / 3600000));
  if (sched.schedulePrecision === 'datetime' && sched.scheduleConstraint === 'deadline') {
    return `${formatShortClock(win.endAt, nowMs)} 前（UTC+8 · 约 ${remainHrs} 小时内）`;
  }
  if (dateKeyInTz(win.startAt) === dateKeyInTz(nowMs) || remainHrs <= 24) {
    return `预计今日内（${formatShortClock(win.endAt, nowMs)} 前 · UTC+8）`;
  }
  return `预计 ${formatShortClock(win.startAt, nowMs)} ～ ${formatShortClock(win.endAt, nowMs)}（UTC+8）`;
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
  return {
    snapshotMs,
    snapshotIso: Number.isFinite(snapshotMs) ? new Date(snapshotMs).toISOString() : null,
    ageHours,
    isExpired: ageHours >= expireHours
  };
}

function deriveAlertState(prod, freshness, nowMs) {
  let activePending = null;
  let activeElapsed = prod.latestElapsedSchedule || null;
  if (prod.nextScheduled) {
    const endMs = Date.parse(prod.nextScheduled.scheduleWindow?.endAt || '');
    if (Number.isFinite(endMs) && nowMs > endMs) {
      activeElapsed = prod.nextScheduled;
    } else {
      activePending = prod.nextScheduled;
    }
  }

  const todayKey = dateKeyInTz(nowMs);
  const latest = prod.latestCompleted || prod.latestGlobal || prod.latestBanked;
  const completedToday = latest?.time && dateKeyInTz(latest.time) === todayKey;

  if (freshness.isExpired) {
    return { tone: 'expired', pillText: '快照已过期', activePending, activeElapsed, latest };
  }
  if (activePending) {
    return { tone: 'active', pillText: '有排期预警', activePending, activeElapsed, latest };
  }
  if (completedToday) {
    const label = latest.resetType === 'banked' ? '今日已发卡' : '今日已重置';
    return { tone: 'active', pillText: label, activePending, activeElapsed, latest };
  }
  if (activeElapsed) {
    return { tone: 'warn', pillText: '过点待确认', activePending, activeElapsed, latest };
  }
  return { tone: 'idle', pillText: '暂无排期预警', activePending, activeElapsed, latest };
}

function createAlertBadge(alertState) {
  const pill = el('span', `alert-pill is-${alertState.tone}`);
  pill.append(el('span', 'alert-dot'), document.createTextNode(alertState.pillText));
  return pill;
}

function renderResetSummary(container) {
  container.replaceChildren();
  const wrap = el('div', 'reset-summary');

  if (resetState.status === 'loading') {
    wrap.append(el('p', 'reset-empty-msg', '正在读取监控状态…'));
    container.append(wrap);
    return;
  }

  if (resetState.status === 'error' || !resetState.data) {
    const zone = el('div', 'reset-zone is-codex');
    zone.append(
      el('div', 'reset-empty-msg', '当前未能读取重置快照，暂无法判断最新预警。'),
      el('div', 'reset-inline-links')
    );
    zone.lastChild.append(
      extLink('Did Codex Reset', 'https://didcodexreset.com/zh.html'),
      el('span', 'link-sep', '·'),
      extLink('Agy Reset', 'https://agyreset.com/zh')
    );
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
    zone.setAttribute('aria-label', `${prod.name} 最新监控状态`);

    const head = el('div', 'reset-zone-head');
    head.append(createProductBrand(prod, 'reset-product-name'), createAlertBadge(st));
    zone.append(head);

    const hero = el('div', 'reset-hero');
    const footMeta = el('div', 'reset-zone-meta');

    if (st.activePending) {
      const eyebrow = el('div', 'reset-eyebrow is-upcoming');
      eyebrow.append(
        el('span', '', '预计下次'),
        el('span', `type-tag is-${resetTypeTone(st.activePending.resetType)}`, formatResetType(st.activePending.resetType))
      );
      const winEnd = st.activePending.scheduleWindow?.endAt;
      const remainHrs = winEnd ? Math.max(1, Math.ceil((Date.parse(winEnd) - nowMs) / 3600000)) : null;
      const heroMainText = st.activePending.schedulePrecision === 'datetime' && remainHrs
        ? `约 ${remainHrs} 小时内`
        : '排期进行中';
      hero.append(
        eyebrow,
        el('div', 'reset-hero-primary is-upcoming', heroMainText),
        el('div', 'reset-hero-sub', formatUpcomingEta(st.activePending, nowMs))
      );
      if (st.latest) {
        const lastMetaRow = el('div', 'reset-meta-item');
        lastMetaRow.append(
          el('span', 'reset-meta-label', '上次完成'),
          el('span', 'reset-meta-val', `${formatSlashDateTime(st.latest.time)}（${formatRelativeDays(st.latest.time, nowMs)}）`)
        );
        footMeta.append(lastMetaRow);
      }
      const modelLabel = key === 'agy' ? formatModelScope(st.activePending.modelScope, st.activePending.modelIds) : '';
      const planLabel = formatPlans(st.activePending.plans);
      const scopeParts = [modelLabel, planLabel].filter(Boolean);
      const scopeRow = el('div', 'reset-meta-item');
      scopeRow.append(
        el('span', 'reset-meta-label', '重置范围'),
        el('span', 'reset-meta-val', scopeParts.length ? scopeParts.join(' · ') : '未指明')
      );
      footMeta.append(scopeRow);
    } else if (st.latest) {
      const eyebrow = el('div', 'reset-eyebrow');
      eyebrow.append(
        el('span', 'reset-eyebrow-label', '最近完成'),
        el('span', `type-tag is-${resetTypeTone(st.latest.resetType)}`, formatResetType(st.latest.resetType))
      );
      const relHero = formatRelativeDays(st.latest.time, nowMs, true) || '已记录';
      hero.append(
        eyebrow,
        el('div', 'reset-hero-primary', relHero),
        el('div', 'reset-hero-sub', `${formatSlashDateTime(st.latest.time)}（UTC+8）`)
      );
      if (st.activeElapsed) {
        const elapsedItem = el('div', 'reset-meta-item is-warn');
        elapsedItem.append(
          el('span', 'reset-meta-label', '排期状态'),
          el('span', 'reset-meta-val', '原排期已过点，待公开确认')
        );
        footMeta.append(elapsedItem);
      }
      const modelLabel = key === 'agy' ? formatModelScope(st.latest.modelScope, st.latest.modelIds) : '';
      const planLabel = formatPlans(st.latest.plans);
      const scopeParts = [modelLabel, planLabel].filter(Boolean);
      const scopeItem = el('div', 'reset-meta-item');
      scopeItem.append(
        el('span', 'reset-meta-label', '重置范围'),
        el('span', 'reset-meta-val', scopeParts.length ? scopeParts.join(' · ') : '未指明')
      );
      footMeta.append(scopeItem);
    } else {
      hero.append(el('div', 'reset-hero-sub', '暂无公开记录'));
    }

    zone.append(hero);
    if (footMeta.childNodes.length) zone.append(footMeta);
    zonesWrap.append(zone);
  }

  wrap.append(zonesWrap);
  container.append(wrap);
}

// Compute 53-week calendar grid in Asia/Shanghai (UTC+8, fixed offset +8h, no DST).
function buildHeatmapModel(prod, nowMs) {
  const TZ_OFFSET_MS = 8 * 3600000;
  const shiftedNow = new Date(nowMs + TZ_OFFSET_MS);
  const todayUtcMidnight = Date.UTC(
    shiftedNow.getUTCFullYear(),
    shiftedNow.getUTCMonth(),
    shiftedNow.getUTCDate()
  );
  const todayDow = new Date(todayUtcMidnight).getUTCDay(); // 0=Sun..6=Sat
  const currentWeekSunday = todayUtcMidnight - todayDow * DAY_MS;
  const startSunday = currentWeekSunday - (HEATMAP_WEEKS - 1) * 7 * DAY_MS;

  const fmtKey = utcDayMs => {
    const d = new Date(utcDayMs);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const todayKey = fmtKey(todayUtcMidnight);
  const startKey = fmtKey(startSunday);

  const byDate = new Map();
  let signalCountInWindow = 0;

  for (const ev of prod.events || []) {
    const key = dateKeyInTz(ev.time);
    if (!key) continue;
    if (key >= startKey && key <= todayKey && ev.state === 'completed') {
      signalCountInWindow++;
    }
    if (!byDate.has(key)) byDate.set(key, []);
    byDate.get(key).push(ev);
  }

  const cells = [];
  const monthMarkers = [];
  let prevMonth = -1;

  for (let col = 0; col < HEATMAP_WEEKS; col++) {
    for (let row = 0; row < 7; row++) {
      const utcDayMs = startSunday + (col * 7 + row) * DAY_MS;
      const d = new Date(utcDayMs);
      const key = fmtKey(utcDayMs);
      const isFuture = utcDayMs > todayUtcMidnight;
      const dayEvents = byDate.get(key) || [];

      if (row === 0) {
        // Place month marker on the week containing the 1st of a month, avoiding right-edge clipping.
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
        if (completed.length) {
          const hasGlobal = completed.some(e => e.resetType === 'global' || e.resetType === 'global_and_banked');
          const hasBanked = completed.some(e => e.resetType === 'banked' || e.resetType === 'global_and_banked');
          if (hasGlobal && hasBanked) cellKind = 'split';
          else if (hasBanked) cellKind = 'banked';
          else cellKind = 'global';
          intensity = completed.length >= 2 ? 2 : 1;
        } else if (pending.length) {
          cellKind = 'scheduled';
          intensity = 1;
        }
      } else if (isFuture) {
        cellKind = 'future';
      }

      cells.push({ key, col, row, isFuture, cellKind, intensity, events: dayEvents });
    }
  }

  return { cells, monthMarkers, signalCountInWindow };
}

function renderInspectStrip(stripNode, prod, dayKey, events, isDefaultLatest, nowMs) {
  stripNode.replaceChildren();
  if (!events || !events.length) {
    stripNode.append(el('span', 'inspect-muted', '暂无重置记录'));
    return;
  }

  const primary = events[0];
  const prefix = isDefaultLatest ? '最近：' : `${dayKey}：`;
  stripNode.append(el('span', 'inspect-prefix', prefix));
  stripNode.append(el('span', 'inspect-time', formatSlashDateTime(primary.time)));

  const rel = formatRelativeDays(primary.time, nowMs);
  stripNode.append(el('span', 'rel-time', rel && isDefaultLatest ? `（${rel} · UTC+8）` : '（UTC+8）'));

  stripNode.append(
    el('span', `type-tag is-${primary.state !== 'completed' ? 'purple' : resetTypeTone(primary.resetType)}`, formatResetType(primary.resetType))
  );

  if (events.length > 1) {
    stripNode.append(el('span', 'inspect-extra', `当日共 ${events.length} 条`));
  }

  const modelLabel = prod.id === 'agy' ? formatModelScope(primary.modelScope, primary.modelIds) : '';
  const planLabel = formatPlans(primary.plans);
  const scopeStr = [modelLabel, planLabel].filter(Boolean).join(' · ');
  stripNode.append(el('span', 'scope-note', `重置范围：${scopeStr || '未指明'}`));

  const links = el('span', 'inspect-links');
  const postHref = primary.postUrl || primary.schedulePostUrl;
  if (postHref) {
    links.append(extLink('𝕏 原帖', postHref));
  } else if (primary.origin === 'operator') {
    links.append(el('span', 'inspect-muted', '人工确认'));
  }
  if (primary.detailUrl) {
    if (links.childNodes.length) links.append(el('span', 'link-sep', '·'));
    links.append(extLink('记录', primary.detailUrl));
  }
  if (links.childNodes.length) stripNode.append(links);
}

function createProductBrand(prod, nameClass) {
  const brand = el('span', 'product-brand');
  const icon = el('img', 'product-brand-icon');
  icon.src = `/assets/brands/${prod.id === 'agy' ? 'antigravity' : 'codex'}-crayon-v1.png`;
  icon.alt = '';
  icon.width = 36;
  icon.height = 36;
  icon.decoding = 'async';
  brand.append(icon, el('span', nameClass, prod.name));
  return brand;
}

function renderProductHeatmapZone(prod, freshness, nowMs) {
  const st = deriveAlertState(prod, freshness, nowMs);
  const model = buildHeatmapModel(prod, nowMs);
  const zone = el('section', `reset-zone reset-heatmap-zone is-${prod.id}`);
  zone.setAttribute('aria-label', `${prod.name} 重置热力图`);

  const head = el('div', 'heatmap-head');
  const titleWrap = el('h3', 'heatmap-title');
  titleWrap.append(
    createProductBrand(prod, 'heatmap-brand'),
    el('span', 'heatmap-sub', '重置热力图')
  );
  head.append(titleWrap, createAlertBadge(st));
  zone.append(head);

  const boardScroll = el('div', 'heatmap-scroll');
  const board = el('div', 'heatmap-board');

  // Month header row
  const monthRow = el('div', 'heatmap-months');
  for (const m of model.monthMarkers) {
    const lbl = el('span', 'heatmap-month', m.label);
    lbl.style.gridColumnStart = String(m.col + 1);
    monthRow.append(lbl);
  }

  // Weekday labels + 53x7 cells
  const bodyRow = el('div', 'heatmap-body');
  const weekdays = el('div', 'heatmap-weekdays');
  weekdays.setAttribute('aria-hidden', 'true');
  for (const label of ['', '一', '', '三', '', '五', '']) {
    weekdays.append(el('span', '', label));
  }

  const grid = el('div', 'heatmap-grid');
  const strip = el('div', 'heatmap-inspect');

  const defaultDayCell = [...model.cells].reverse().find(c => c.events.length > 0) || null;
  let activeLockedNode = null;

  const showDefaultOrLocked = () => {
    const lockedKey = resetState.lockedDayByProduct[prod.id];
    const lockedCell = lockedKey ? model.cells.find(c => c.key === lockedKey && c.events.length) : null;
    if (lockedCell) {
      renderInspectStrip(strip, prod, lockedCell.key, lockedCell.events, false, nowMs);
    } else if (defaultDayCell) {
      renderInspectStrip(strip, prod, defaultDayCell.key, defaultDayCell.events, true, nowMs);
    } else {
      renderInspectStrip(strip, prod, '', [], true, nowMs);
    }
  };

  for (const cell of model.cells) {
    const hasEvents = cell.events.length > 0;
    const node = el(
      hasEvents ? 'button' : 'span',
      `hm-cell is-${cell.cellKind}${cell.intensity === 2 ? ' is-strong' : ''}`
    );
    if (hasEvents) {
      node.type = 'button';
      const kindText = formatResetType(cell.events[0].resetType);
      node.title = `${cell.key} · ${kindText}`;
      node.setAttribute('aria-label', `${cell.key} ${kindText}`);
      if (resetState.lockedDayByProduct[prod.id] === cell.key) {
        node.classList.add('is-selected');
        activeLockedNode = node;
      }
      node.addEventListener('pointerenter', () => {
        if (!resetState.lockedDayByProduct[prod.id]) {
          renderInspectStrip(strip, prod, cell.key, cell.events, false, nowMs);
        }
      });
      node.addEventListener('pointerleave', () => {
        if (!resetState.lockedDayByProduct[prod.id]) {
          showDefaultOrLocked();
        }
      });
      node.addEventListener('focus', () => {
        renderInspectStrip(strip, prod, cell.key, cell.events, false, nowMs);
      });
      node.addEventListener('blur', () => {
        showDefaultOrLocked();
      });
      node.addEventListener('click', () => {
        if (resetState.lockedDayByProduct[prod.id] === cell.key) {
          resetState.lockedDayByProduct[prod.id] = null;
          node.classList.remove('is-selected');
          activeLockedNode = null;
        } else {
          if (activeLockedNode) activeLockedNode.classList.remove('is-selected');
          resetState.lockedDayByProduct[prod.id] = cell.key;
          node.classList.add('is-selected');
          activeLockedNode = node;
        }
        showDefaultOrLocked();
      });
    }
    grid.append(node);
  }

  showDefaultOrLocked();
  bodyRow.append(weekdays, grid);
  board.append(monthRow, bodyRow);
  boardScroll.append(board);
  zone.append(boardScroll, strip);

  requestAnimationFrame(() => {
    if (boardScroll.scrollWidth > boardScroll.clientWidth) {
      boardScroll.scrollLeft = boardScroll.scrollWidth;
    }
  });

  return zone;
}

function renderResetDetail(container) {
  container.replaceChildren();
  const wrap = el('div', 'reset-detail');

  if (resetState.status === 'loading') {
    wrap.append(el('p', 'reset-empty-msg', '正在读取热力图数据…'));
    container.append(wrap);
    return;
  }

  if (resetState.status === 'error' || !resetState.data) {
    wrap.append(el('p', 'reset-empty-msg', '当前未能读取热力图快照，请稍后重试或访问原汇总站。'));
    container.append(wrap);
    return;
  }

  const nowMs = Date.now();
  const { data } = resetState;
  const freshness = evaluateFreshness(data, nowMs);

  const zones = el('div', 'reset-heatmap-stack');
  zones.append(
    renderProductHeatmapZone(data.products.codex, freshness, nowMs),
    renderProductHeatmapZone(data.products.agy, freshness, nowMs)
  );

  const bottom = el('div', 'heatmap-footer');
  const legend = el('div', 'heatmap-legend');
  const legendItems = [
    ['is-global', '全局重置'],
    ['is-banked', '重置卡'],
    ['is-split', '全局 + 重置卡'],
    ['is-scheduled', '计划']
  ];
  for (const [cls, text] of legendItems) {
    const item = el('span', 'legend-item');
    item.append(el('span', `hm-swatch ${cls}`), document.createTextNode(text));
    legend.append(item);
  }

  bottom.append(legend);
  wrap.append(zones, bottom);
  container.append(wrap);
}

function mountResetSlots() {
  const summarySlot = panel.querySelector('[data-summary-slot="news/reset"]');
  const detailSlot = panel.querySelector('[data-content-slot="news/reset"]');
  if (summarySlot) renderResetSummary(summarySlot);
  if (detailSlot) renderResetDetail(detailSlot);
}

async function loadResetSnapshot() {
  if (resetState.status === 'ready' && resetState.data) return;
  try {
    const res = await fetch('/data/reset.json', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json?.products?.codex || !json?.products?.agy) {
      throw new Error('Invalid reset snapshot');
    }
    resetState.data = json;
    resetState.status = 'ready';
  } catch {
    resetState.status = 'error';
  }
  mountResetSlots();
}

function readInitialView() {
  const [module, item, ...rest] = location.hash.slice(1).split('/');
  const selected = Object.hasOwn(modules, module) ? module : 'news';
  const match = !rest.length && modules[selected].items.find(([id]) => id === item);
  return { module: selected, item: match || null };
}
function navigate(module) {
  currentModule = Object.hasOwn(modules, module) ? module : 'news';
  render(true);
  window.scrollTo(0, 0);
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
    const active = expandedColumns.get(module);
    columns.style.setProperty('--column-tracks', modules[module].items.map(([id]) =>
      active ? (id === active ? 'minmax(0, 3.1fr)' : 'minmax(155px, 1fr)') : 'minmax(0, 1fr)'
    ).join(' '));
    columns.querySelectorAll('.module-column').forEach(column => {
      const open = column.dataset.column === active;
      column.classList.toggle('expanded', open);
      column.querySelector('.column-toggle').setAttribute('aria-expanded', String(open));
      column.querySelector('.column-summary').hidden = open;
      column.querySelector('.column-detail').hidden = !open;
    });
  }
  modules[currentModule].items.forEach(([id, name, accent]) => {
    const column = document.createElement('section');
    column.className = 'module-column';
    column.dataset.column = id;
    column.style.setProperty('--accent', accent);
    const heading = document.createElement('h2');
    const toggle = document.createElement('button');
    toggle.className = 'column-toggle';
    toggle.id = `column-${currentModule}-${id}`;
    toggle.setAttribute('aria-controls', `detail-${currentModule}-${id}`);
    const title = document.createElement('span');
    title.className = 'card-title';
    title.textContent = name;
    const line = document.createElement('span');
    line.className = 'column-rule';
    line.setAttribute('aria-hidden', 'true');
    toggle.append(title, line);
    heading.append(toggle);
    const preview = document.createElement('div');
    preview.className = 'overview-card';
    const summary = document.createElement('div');
    summary.className = 'column-summary';
    summary.setAttribute('role', 'region');
    summary.setAttribute('aria-label', `${name}简况`);
    summary.dataset.summarySlot = `${currentModule}/${id}`;
    const detail = document.createElement('div');
    detail.className = 'column-detail';
    detail.id = `detail-${currentModule}-${id}`;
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
  updateExpansion();
  panel.replaceChildren(columns);
  mountResetSlots();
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
loadResetSnapshot();

// Hover is optional: keyboard focus and touch/click expose the same information.
const contactItems = [...document.querySelectorAll('.contact-item')];
function showContact(item, visible) {
  item.querySelector('.contact-trigger').setAttribute('aria-expanded', String(visible));
  item.querySelector('.contact-card').hidden = !visible;
}
function openContact(item) {
  contactItems.forEach(other => showContact(other, other === item));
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
  trigger.addEventListener('click', event => {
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
