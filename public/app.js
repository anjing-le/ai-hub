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

const resetState = {
  status: 'loading',
  data: null,
  filter: 'all',
  visibleCount: 8
};

const DISPLAY_TZ = 'Asia/Shanghai';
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
  business: 'Business'
};

const WINDOW_LABELS = {
  five_hour: '5 小时窗口',
  weekly: '每周窗口'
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

function formatShortTime(iso, nowMs = Date.now()) {
  const p = getZonedParts(iso);
  if (!p) return '时间未指明';
  const nowParts = getZonedParts(nowMs);
  const sameYear = nowParts && nowParts.year === p.year;
  return sameYear ? `${p.month}-${p.day} ${p.hour}:${p.minute}` : `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}

function formatFullTime(iso) {
  const p = getZonedParts(iso);
  return p ? `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}` : '时间未指明';
}

function formatRelative(iso, nowMs) {
  const p = getZonedParts(iso);
  if (!p) return '';
  const diffMs = nowMs - p.ms;
  if (diffMs < 0) return '';
  if (dateKeyInTz(p.ms) === dateKeyInTz(nowMs)) return '今日';
  const days = Math.floor(diffMs / 86400000);
  if (days < 1) return `${Math.max(1, Math.floor(diffMs / 3600000))}小时前`;
  return `${days}天前`;
}

function formatResetType(resetType) {
  if (resetType === 'banked') return '重置卡';
  if (resetType === 'global_and_banked') return '全局重置 + 重置卡';
  return '全局重置';
}

function formatPlans(plans) {
  if (!Array.isArray(plans) || !plans.length) return '套餐未指明';
  if (plans.includes('all')) return '全部套餐';
  const known = plans.filter(p => p && p !== 'unknown').map(p => PLAN_LABELS[p] || p);
  return known.length ? `${known.join(' / ')} 套餐` : '套餐未指明';
}

function formatWindows(windows) {
  if (!Array.isArray(windows) || !windows.length) return '额度窗口未指明';
  const known = windows.filter(w => w && w !== 'unknown').map(w => WINDOW_LABELS[w] || w);
  return known.length ? known.join(' + ') : '额度窗口未指明';
}

function formatModelName(id) {
  if (!id) return '';
  return MODEL_NAMES[id] || (id.charAt(0).toUpperCase() + id.slice(1));
}

function formatModelScope(scope) {
  const ms = scope?.modelScope;
  if (!ms) return '';
  if (ms === 'gemini') return '仅 Gemini 配额';
  if (ms === 'all_models') return '全部模型';
  if (ms === 'third_party') return '第三方模型';
  if (ms === 'named') {
    const names = (scope.modelIds || []).map(formatModelName).filter(Boolean);
    return names.length ? `指定模型：${names.join(' · ')}` : '指定模型';
  }
  return '模型范围未指明';
}

function formatScheduleWindow(sched, nowMs) {
  const win = sched?.scheduleWindow;
  if (!win?.startAt || !win?.endAt) return '未指明具体时段';
  if (sched.schedulePrecision === 'datetime' && sched.scheduleConstraint === 'deadline') {
    return `预计 ${formatShortTime(win.endAt, nowMs)} 前`;
  }
  if (win.startAt === win.endAt) {
    const p = getZonedParts(win.startAt);
    if (sched.schedulePrecision === 'date' && p) return `预计 ${p.month}-${p.day} 当日`;
    return `预计 ${formatShortTime(win.endAt, nowMs)}`;
  }
  return `${formatShortTime(win.startAt, nowMs)} ～ ${formatShortTime(win.endAt, nowMs)}`;
}

function formatConfirmMoment(rec, nowMs) {
  if (!rec) return '暂无记录';
  const ts = rec.origin === 'operator' ? (rec.completedAt || rec.announcedAt) : (rec.announcedAt || rec.completedAt);
  const mode = rec.origin === 'operator' ? '人工确认' : '发帖确认';
  return `${formatShortTime(ts, nowMs)} ${mode}`;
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
  const warnHours = data.staleWarnHours || 2;
  return {
    snapshotMs,
    snapshotIso: Number.isFinite(snapshotMs) ? new Date(snapshotMs).toISOString() : null,
    ageHours,
    isExpired: ageHours >= expireHours,
    isWarn: ageHours >= warnHours && ageHours < expireHours
  };
}

function deriveProductState(product, freshness, nowMs) {
  let activePending = null;
  let activeElapsed = product.latestElapsedSchedule || null;
  if (product.nextScheduled) {
    const endMs = Date.parse(product.nextScheduled.scheduleWindow?.endAt || '');
    if (Number.isFinite(endMs) && nowMs > endMs) {
      activeElapsed = product.nextScheduled;
    } else {
      activePending = product.nextScheduled;
    }
  }
  const todayKey = dateKeyInTz(nowMs);
  const globalTs = product.latestGlobal?.announcedAt || product.latestGlobal?.completedAt;
  const bankedTs = product.latestBanked?.announcedAt || product.latestBanked?.completedAt;
  const globalToday = globalTs && dateKeyInTz(globalTs) === todayKey;
  const bankedToday = bankedTs && dateKeyInTz(bankedTs) === todayKey;

  if (freshness.isExpired) {
    return { code: 'expired', label: '数据已过期', tone: 'peach', activePending, activeElapsed };
  }
  if (activePending) {
    return { code: 'scheduled', label: '有新排期', tone: 'yolk', activePending, activeElapsed };
  }
  if (activeElapsed) {
    return { code: 'elapsed', label: '过窗待确认', tone: 'yolk', activePending, activeElapsed };
  }
  if (globalToday) {
    return { code: 'reset_today', label: '今日已重置', tone: 'sage', activePending, activeElapsed };
  }
  if (bankedToday) {
    return { code: 'banked_today', label: '今日发重置卡', tone: 'lavender', activePending, activeElapsed };
  }
  return { code: 'quiet', label: '暂无新信号', tone: 'neutral', activePending, activeElapsed };
}

function buildEventSummary(event) {
  const plansText = formatPlans(event.scope?.plans);
  const prefix = plansText === '套餐未指明' ? '按公开信号记录，' : `面向${plansText}`;
  const modelScope = event.product === 'agy' ? formatModelScope(event.scope) : '';
  const modelClause = modelScope && modelScope !== '模型范围未指明' ? `（${modelScope}）` : '';

  if (event.state === 'pending') {
    return `${prefix}已发布${formatResetType(event.resetType)}排期预告${modelClause}，尚未确认完成。`;
  }
  if (event.state === 'elapsed') {
    return `${prefix}原定${formatResetType(event.resetType)}排期时段已过${modelClause}，暂未见完成确认信号。`;
  }
  if (event.resetType === 'banked') {
    return `${prefix}发放 1 次重置卡（存入可用次数，当前用量窗口不会自动清零）。`;
  }
  if (event.resetType === 'global_and_banked') {
    return `${prefix}同步执行全局配额重置并发放 1 次重置卡${modelClause}。`;
  }
  if (event.product === 'agy') {
    const ms = event.scope?.modelScope;
    if (ms === 'gemini') return `${prefix}执行全局配额重置，适用范围为仅 Gemini 模型。`;
    if (ms === 'all_models') return `${prefix}执行全部模型配额重置。`;
    if (ms === 'third_party') return `${prefix}执行第三方模型配额重置。`;
    if (ms === 'named') {
      const names = (event.scope?.modelIds || []).map(formatModelName).filter(Boolean).join(' · ') || '指定模型';
      return `${prefix}执行指定模型（${names}）配额重置。`;
    }
    return `${prefix}执行全局配额重置（公开信号未指明具体模型范围）。`;
  }
  return `${prefix}执行全局配额重置，直接刷新适用窗口用量。`;
}

function createFactItem(label, primaryText, relText, subText, highlightSub = false) {
  const li = el('li', 'reset-fact');
  const main = el('div', 'reset-fact-main');
  main.append(el('span', 'reset-fact-label', `${label}：`), el('span', 'reset-fact-val', primaryText));
  if (relText) main.append(el('span', 'rel-time', `（${relText}）`));
  li.append(main);
  if (subText) {
    li.append(el('div', highlightSub ? 'reset-fact-sub is-key' : 'reset-fact-sub', subText));
  }
  return li;
}

function renderResetSummary(container) {
  container.replaceChildren();
  const wrap = el('div', 'reset-summary');

  if (resetState.status === 'loading') {
    wrap.append(el('p', 'reset-placeholder', '正在读取重置快照…'));
    container.append(wrap);
    return;
  }

  if (resetState.status === 'error' || !resetState.data) {
    const head = el('div', 'reset-product-head');
    head.append(el('span', 'reset-product-name', '信号状态'), el('span', 'crayon-pill tone-peach', '暂不可用'));
    const msg = el('p', 'reset-unavailable-msg', '当前未能读取公开重置快照，暂无法判断最新状态。');
    const links = el('div', 'reset-inline-links');
    links.append(
      extLink('Did Codex Reset', 'https://didcodexreset.com/zh.html'),
      el('span', 'link-sep', '·'),
      extLink('Agy Reset', 'https://agyreset.com/zh')
    );
    wrap.append(head, msg, links);
    container.append(wrap);
    return;
  }

  const nowMs = Date.now();
  const { data } = resetState;
  const freshness = evaluateFreshness(data, nowMs);
  const body = el('div', 'reset-summary-body');

  for (const key of ['codex', 'agy']) {
    const prod = data.products[key];
    const st = deriveProductState(prod, freshness, nowMs);
    const block = el('section', 'reset-product-block');
    block.setAttribute('aria-label', `${prod.name} 状态摘要`);

    const head = el('div', 'reset-product-head');
    head.append(
      el('span', 'reset-product-name', prod.name),
      el('span', `crayon-pill tone-${st.tone}`, st.label)
    );
    block.append(head);

    const list = el('ul', 'reset-facts');
    if (st.activePending) {
      list.append(createFactItem(
        '待执行排期',
        formatScheduleWindow(st.activePending, nowMs),
        '',
        `${formatResetType(st.activePending.resetType)} · ${formatPlans(st.activePending.scope?.plans)}`,
        true
      ));
    } else if (st.activeElapsed) {
      list.append(createFactItem(
        '排期状态',
        '原排期时段已过，待确认',
        '',
        `原窗口：${formatScheduleWindow(st.activeElapsed, nowMs)}`,
        true
      ));
    }

    if (key === 'codex') {
      if (prod.latestBanked) {
        const ts = prod.latestBanked.announcedAt || prod.latestBanked.completedAt;
        list.append(createFactItem(
          '最近重置卡',
          formatConfirmMoment(prod.latestBanked, nowMs),
          formatRelative(ts, nowMs),
          `${formatPlans(prod.latestBanked.scope?.plans)} · 存入可用次数，不自动清零`
        ));
      }
      if (prod.latestGlobal) {
        const ts = prod.latestGlobal.announcedAt || prod.latestGlobal.completedAt;
        list.append(createFactItem(
          '最近全局重置',
          formatConfirmMoment(prod.latestGlobal, nowMs),
          formatRelative(ts, nowMs),
          formatPlans(prod.latestGlobal.scope?.plans)
        ));
      }
    } else {
      if (prod.latestGlobal) {
        const ts = prod.latestGlobal.announcedAt || prod.latestGlobal.completedAt;
        const modelLabel = formatModelScope(prod.latestGlobal.scope);
        const planLabel = formatPlans(prod.latestGlobal.scope?.plans);
        list.append(createFactItem(
          '最近全局重置',
          formatConfirmMoment(prod.latestGlobal, nowMs),
          formatRelative(ts, nowMs),
          modelLabel ? `${modelLabel} · ${planLabel}` : planLabel,
          Boolean(modelLabel && modelLabel !== '全部模型')
        ));
      }
      if (prod.latestBanked) {
        const ts = prod.latestBanked.announcedAt || prod.latestBanked.completedAt;
        list.append(createFactItem(
          '最近重置卡',
          formatConfirmMoment(prod.latestBanked, nowMs),
          formatRelative(ts, nowMs),
          `${formatPlans(prod.latestBanked.scope?.plans)} · 存入可用次数`
        ));
      }
    }

    if (!st.activePending && !st.activeElapsed) {
      list.append(createFactItem('下次排期', '暂无公开安排', '', ''));
    }

    block.append(list);
    body.append(block);
  }

  const foot = el('p', freshness.isExpired ? 'reset-summary-foot is-expired' : 'reset-summary-foot');
  const snapText = freshness.snapshotIso ? formatShortTime(freshness.snapshotIso, nowMs) : '未知';
  if (freshness.isExpired) {
    foot.textContent = `旧快照 ${snapText}（距今 ${Math.floor(freshness.ageHours)} 小时） · 公开信号非个人额度`;
  } else if (freshness.isWarn) {
    foot.textContent = `快照 ${snapText} (UTC+8，${Math.floor(freshness.ageHours)}小时前) · 公开信号非个人额度`;
  } else {
    foot.textContent = `快照 ${snapText} (UTC+8) · 公开信号，非个人额度`;
  }

  wrap.append(body, foot);
  container.append(wrap);
}

function createRecordRow(term, rec, nowMs, extraSub, sourceName) {
  const row = el('div', 'reset-kv-row');
  row.append(el('dt', '', term));
  const dd = el('dd', '');
  if (!rec) {
    dd.textContent = '暂无公开记录';
    row.append(dd);
    return row;
  }
  const ts = rec.announcedAt || rec.completedAt;
  const mainLine = el('div', 'reset-kv-main');
  const rel = formatRelative(ts, nowMs);
  mainLine.textContent = `${formatConfirmMoment(rec, nowMs)}${rel ? `（${rel}）` : ''}`;
  dd.append(mainLine);

  if (extraSub) {
    dd.append(el('div', 'reset-kv-sub', extraSub));
  }

  const links = el('div', 'reset-inline-links');
  if (rec.postUrl) {
    links.append(extLink(`原帖 @${rec.handle || 'x'}`, rec.postUrl));
  } else if (rec.origin === 'operator') {
    links.append(el('span', 'provenance-tag', '人工确认·无原帖'));
  }
  if (rec.detailUrl) {
    if (links.childNodes.length) links.append(el('span', 'link-sep', '·'));
    links.append(extLink(`${sourceName} 记录`, rec.detailUrl));
  }
  if (links.childNodes.length) dd.append(links);
  row.append(dd);
  return row;
}

function describeCurrentVerdict(st, nowMs) {
  const todayP = getZonedParts(nowMs);
  const todayLabel = todayP ? `${todayP.month}-${todayP.day}` : '今日';
  if (st.code === 'expired') return '快照已超有效期，以下为上次同步记录，最新状态未确认';
  if (st.code === 'scheduled') return '已有公开排期预告，尚未确认完成';
  if (st.code === 'elapsed') return '原定排期窗口已过，暂未见完成确认（到点不等于已完成）';
  if (st.code === 'reset_today') return `今日（${todayLabel}）已发布全局重置确认信号`;
  if (st.code === 'banked_today') return `今日（${todayLabel}）已发放可用重置卡（非自动全局刷新）`;
  return `今日（${todayLabel}）暂无已完成或待执行的公开信号`;
}

function buildProcessText(event, nowMs) {
  const scheds = event.schedules || [];
  const comp = event.completion;
  if (scheds.length && comp) {
    const first = scheds[0];
    const schedActor = first.origin === 'operator' ? '汇总站登记排期' : '发帖预告';
    const schedPart = `${formatShortTime(first.announcedAt, nowMs)} ${schedActor}（${formatScheduleWindow(first, nowMs)}）`;
    const compTime = comp.origin === 'operator' ? (comp.completedAt || comp.announcedAt) : (comp.announcedAt || comp.completedAt);
    const compActor = comp.origin === 'operator' ? '汇总站人工确认完成' : '发帖确认完成';
    return `过程：${schedPart} → ${formatShortTime(compTime, nowMs)} ${compActor}`;
  }
  if (comp) {
    if (comp.origin === 'operator') {
      return `时间：${formatFullTime(comp.completedAt || comp.announcedAt)} 汇总站人工确认完成`;
    }
    return `时间：${formatFullTime(comp.announcedAt || comp.completedAt)} 发帖确认（未单独公布后台精确生效秒数）`;
  }
  if (scheds.length) {
    const first = scheds[0];
    return `预告于 ${formatFullTime(first.announcedAt)} · 排期窗口：${formatScheduleWindow(first, nowMs)}`;
  }
  return '';
}

function renderTimelineInto(listWrap, data, nowMs) {
  listWrap.replaceChildren();
  const filtered = data.events.filter(ev => resetState.filter === 'all' || ev.product === resetState.filter);
  if (!filtered.length) {
    listWrap.append(el('p', 'reset-placeholder', '当前筛选条件下暂无公开事件记录。'));
    return;
  }

  const visible = filtered.slice(0, resetState.visibleCount);
  const ol = el('ol', 'reset-timeline');

  for (const ev of visible) {
    const item = el('li', 'reset-event');
    const top = el('div', 'reset-event-top');
    const badges = el('div', 'reset-event-badges');

    badges.append(el('span', `crayon-pill is-product is-${ev.product}`, ev.productName));

    let stateText = '已确认';
    let stateTone = 'sage';
    if (ev.state === 'pending') {
      stateText = '待执行排期';
      stateTone = 'yolk';
    } else if (ev.state === 'elapsed') {
      stateText = '过窗待确认';
      stateTone = 'yolk';
    } else if (ev.completion?.origin === 'operator') {
      stateText = '人工确认';
      stateTone = 'neutral';
    } else if (ev.resetType === 'banked') {
      stateTone = 'lavender';
    }
    badges.append(el('span', `crayon-pill tone-${stateTone}`, `${formatResetType(ev.resetType)} · ${stateText}`));

    if (ev.product === 'agy') {
      const msText = formatModelScope(ev.scope);
      if (msText) {
        badges.append(el('span', 'crayon-pill tone-mist', msText));
      }
    }

    const timeNode = el('time', 'reset-event-time', formatFullTime(ev.sortTime));
    if (ev.sortTime) timeNode.dateTime = ev.sortTime;
    top.append(badges, timeNode);

    const summary = el('p', 'reset-event-summary', buildEventSummary(ev));

    const meta = el('div', 'reset-event-meta');
    const winText = formatWindows(ev.scope?.windows);
    const scopeLine = `适用范围：${formatPlans(ev.scope?.plans)} · ${winText}`;
    meta.append(el('div', '', scopeLine));
    const procText = buildProcessText(ev, nowMs);
    if (procText) meta.append(el('div', '', procText));

    const prov = el('div', 'reset-inline-links reset-event-links');
    prov.append(el('span', 'provenance-prefix', '来源追溯：'));
    const hasSchedPosts = (ev.schedules || []).filter(s => s.postUrl);
    let added = false;
    const appendSep = () => {
      if (added) prov.append(el('span', 'link-sep', '·'));
      added = true;
    };

    if (ev.completion?.postUrl) {
      appendSep();
      const label = hasSchedPosts.length
        ? `完成原帖 @${ev.completion.handle || 'x'} (𝕏)`
        : `原帖 @${ev.completion.handle || 'x'} (𝕏)`;
      prov.append(extLink(label, ev.completion.postUrl));
    } else if (ev.completion?.origin === 'operator') {
      appendSep();
      prov.append(el('span', 'provenance-tag', '汇总站人工确认（无确认原帖）'));
    }

    const seenUrls = new Set(ev.completion?.postUrl ? [ev.completion.postUrl] : []);
    for (const s of hasSchedPosts.slice(0, 2)) {
      if (seenUrls.has(s.postUrl)) continue;
      seenUrls.add(s.postUrl);
      appendSep();
      prov.append(extLink(`排期原帖 @${s.handle || 'x'} (𝕏)`, s.postUrl));
    }

    const detailHref = ev.completion?.detailUrl || ev.schedules?.[0]?.detailUrl;
    if (detailHref) {
      appendSep();
      prov.append(extLink(`${ev.sourceName} 记录`, detailHref));
    }

    item.append(top, summary, meta, prov);
    ol.append(item);
  }

  listWrap.append(ol);

  if (filtered.length > resetState.visibleCount) {
    const remain = filtered.length - resetState.visibleCount;
    const moreWrap = el('div', 'reset-more-wrap');
    const moreBtn = el('button', 'reset-more-btn', `展开更早记录（剩余 ${remain} 条）`);
    moreBtn.type = 'button';
    moreBtn.addEventListener('click', () => {
      resetState.visibleCount += 8;
      renderTimelineInto(listWrap, data, Date.now());
    });
    moreWrap.append(moreBtn);
    listWrap.append(moreWrap);
  }
}

function renderResetDetail(container) {
  container.replaceChildren();
  const wrap = el('div', 'reset-detail');

  if (resetState.status === 'loading') {
    wrap.append(el('p', 'reset-placeholder', '正在读取重置详情…'));
    container.append(wrap);
    return;
  }

  if (resetState.status === 'error' || !resetState.data) {
    const notice = el('div', 'reset-notice is-expired');
    notice.append(
      el('strong', '', '数据暂不可用：'),
      document.createTextNode('当前未能读取同源重置快照，不会以空白冒充“暂无新信号”。可直接访问原汇总站核实：')
    );
    const links = el('div', 'reset-inline-links');
    links.append(
      extLink('Did Codex Reset', 'https://didcodexreset.com/zh.html'),
      el('span', 'link-sep', '·'),
      extLink('Agy Reset', 'https://agyreset.com/zh')
    );
    wrap.append(notice, links);
    container.append(wrap);
    return;
  }

  const nowMs = Date.now();
  const { data } = resetState;
  const freshness = evaluateFreshness(data, nowMs);

  const notice = el('div', freshness.isExpired ? 'reset-notice is-expired' : 'reset-notice');
  if (freshness.isExpired) {
    const snapFull = freshness.snapshotIso ? formatFullTime(freshness.snapshotIso) : '未知时间';
    notice.append(
      el('p', 'reset-notice-main', `数据已过期：最近一次快照为 ${snapFull} (UTC+8)，距今约 ${Math.floor(freshness.ageHours)} 小时（尚未启用自动刷新）。下方展示当时记录仅供参考。`),
      el('p', 'reset-notice-sub', '公开公告信号不代表个人账户额度；5 小时 / 每周常规滚动窗口请以客户端为准。')
    );
  } else {
    const snapFull = freshness.snapshotIso ? formatFullTime(freshness.snapshotIso) : '未知';
    notice.append(
      el('p', 'reset-notice-main', '公开公告信号汇总，不代表你的个人账号已重置；常规 5 小时 / 每周用量窗口请以客户端显示为准。'),
      el('p', 'reset-notice-sub', `显示时区：北京时间 (UTC+8) · 来源快照时间：${snapFull}`)
    );
  }
  wrap.append(notice);

  const grid = el('div', 'reset-current-grid');
  for (const key of ['codex', 'agy']) {
    const prod = data.products[key];
    const st = deriveProductState(prod, freshness, nowMs);
    const card = el('section', 'reset-status-card');
    card.setAttribute('aria-label', `${prod.name} 当前情况`);

    const head = el('div', 'reset-status-head');
    head.append(
      el('h3', 'reset-status-title', `${prod.name} 当前情况`),
      el('span', `crayon-pill tone-${st.tone}`, st.label)
    );
    card.append(head);

    const dl = el('dl', 'reset-kv');

    const verdictRow = el('div', 'reset-kv-row');
    verdictRow.append(el('dt', '', '当前结论'), el('dd', '', describeCurrentVerdict(st, nowMs)));
    dl.append(verdictRow);

    const schedRow = el('div', 'reset-kv-row');
    schedRow.append(el('dt', '', '待执行排期'));
    const schedDd = el('dd', '');
    if (st.activePending) {
      schedDd.append(
        el('div', 'reset-kv-main', `${formatScheduleWindow(st.activePending, nowMs)}（无精确秒数，不设倒计时）`),
        el('div', 'reset-kv-sub', `${formatResetType(st.activePending.resetType)} · ${formatPlans(st.activePending.scope?.plans)}`)
      );
    } else if (st.activeElapsed) {
      schedDd.append(
        el('div', 'reset-kv-main', `原窗口（${formatScheduleWindow(st.activeElapsed, nowMs)}）已过，等待公开确认`),
        el('div', 'reset-kv-sub', '排期过窗不代表已完成重置')
      );
    } else {
      schedDd.textContent = '暂无明确公开排期';
    }
    schedRow.append(schedDd);
    dl.append(schedRow);

    if (key === 'codex') {
      dl.append(createRecordRow(
        '最近重置卡',
        prod.latestBanked,
        nowMs,
        prod.latestBanked ? `${formatPlans(prod.latestBanked.scope?.plans)} · 存入可用次数，当前窗口不自动清零` : '',
        prod.sourceName
      ));
      dl.append(createRecordRow(
        '最近全局重置',
        prod.latestGlobal,
        nowMs,
        prod.latestGlobal ? `${formatPlans(prod.latestGlobal.scope?.plans)} · 直接刷新适用窗口` : '',
        prod.sourceName
      ));
    } else {
      const latestModel = prod.latestGlobal ? formatModelScope(prod.latestGlobal.scope) : '';
      dl.append(createRecordRow(
        '最近全局重置',
        prod.latestGlobal,
        nowMs,
        prod.latestGlobal
          ? `${latestModel ? `${latestModel} · ` : ''}${formatPlans(prod.latestGlobal.scope?.plans)}`
          : '',
        prod.sourceName
      ));
      if (prod.latestAllModelsGlobal && prod.latestAllModelsGlobal.id !== prod.latestGlobal?.id) {
        dl.append(createRecordRow(
          '上次全模型重置',
          prod.latestAllModelsGlobal,
          nowMs,
          `全部模型 · ${formatPlans(prod.latestAllModelsGlobal.scope?.plans)}`,
          prod.sourceName
        ));
      } else if (prod.latestBanked) {
        dl.append(createRecordRow(
          '最近重置卡',
          prod.latestBanked,
          nowMs,
          `${formatPlans(prod.latestBanked.scope?.plans)} · 存入可用次数`,
          prod.sourceName
        ));
      }
    }

    card.append(dl);
    grid.append(card);
  }
  wrap.append(grid);

  const timelineSec = el('section', 'reset-timeline-section');
  timelineSec.setAttribute('aria-label', '重置事件时间线与历史记录');

  const bar = el('div', 'reset-timeline-bar');
  bar.append(el('h3', 'reset-timeline-title', '近期事件与历史记录'));

  const filters = el('div', 'reset-filters');
  filters.setAttribute('role', 'group');
  filters.setAttribute('aria-label', '按产品筛选事件');

  const listWrap = el('div', 'reset-timeline-wrap');
  const filterOptions = [
    ['all', '全部'],
    ['codex', 'Codex'],
    ['agy', 'Antigravity']
  ];
  const filterBtns = [];

  for (const [val, label] of filterOptions) {
    const btn = el('button', 'reset-filter-btn', label);
    btn.type = 'button';
    btn.setAttribute('aria-pressed', String(resetState.filter === val));
    btn.addEventListener('click', () => {
      if (resetState.filter === val) return;
      resetState.filter = val;
      resetState.visibleCount = 8;
      filterBtns.forEach(([bVal, bNode]) => bNode.setAttribute('aria-pressed', String(bVal === val)));
      renderTimelineInto(listWrap, data, Date.now());
    });
    filterBtns.push([val, btn]);
    filters.append(btn);
  }

  bar.append(filters);
  renderTimelineInto(listWrap, data, nowMs);
  timelineSec.append(bar, listWrap);
  wrap.append(timelineSec);

  const foot = el('div', 'reset-footnote');
  foot.append(
    document.createTextNode('数据来源：'),
    extLink('Did Codex Reset', data.products.codex.sourceUrl),
    el('span', 'link-sep', '·'),
    extLink('Agy Reset', data.products.agy.sourceUrl),
    document.createTextNode(' 公开接口（第三方整理，与 OpenAI / Google 无关；仅展示结构化事实与来源追溯，不引用任何原文）')
  );
  wrap.append(foot);

  container.append(wrap);
}

function mountResetSlots() {
  const summarySlot = panel.querySelector('[data-summary-slot="news/reset"]');
  const detailSlot = panel.querySelector('[data-content-slot="news/reset"]');
  if (summarySlot) renderResetSummary(summarySlot);
  if (detailSlot) renderResetDetail(detailSlot);
}

async function loadResetSnapshot() {
  try {
    const res = await fetch('/data/reset.json', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    if (!json?.products?.codex || !json?.products?.agy || !Array.isArray(json.events)) {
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
  render();
  window.scrollTo(0, 0);
}
function render() {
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
      active ? (id === active ? 'minmax(0, 2.8fr)' : 'minmax(150px, 1fr)') : 'minmax(0, 1fr)'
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
  panel.classList.remove('enter');
  requestAnimationFrame(() => panel.classList.add('enter'));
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
render();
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
