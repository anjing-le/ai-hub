import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const USER_AGENT = 'ai-hub-reset-sync/0.2 (+https://ai-hub.anjing.cc)';
const MAX_PAGES = 15;

const SOURCES = [
  {
    id: 'codex',
    name: 'Codex',
    sourceId: 'didcodexreset',
    sourceName: 'Did Codex Reset',
    sourceUrl: 'https://didcodexreset.com/zh.html',
    historyUrl: 'https://didcodexreset.com/zh/history.html',
    apiBase: 'https://didcodexreset.com/openapi/v1',
    buildDetailUrl: ms => `https://didcodexreset.com/zh/history/${ms}.html`
  },
  {
    id: 'agy',
    name: 'Antigravity',
    sourceId: 'agyreset',
    sourceName: 'Agy Reset',
    sourceUrl: 'https://agyreset.com/zh',
    historyUrl: 'https://agyreset.com/zh/history',
    apiBase: 'https://agyreset.com/openapi/v1',
    buildDetailUrl: ms => `https://agyreset.com/zh/history/${ms}`
  }
];

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': USER_AGENT
    },
    signal: AbortSignal.timeout(15000)
  });
  if (res.status === 429) {
    const retryAfter = res.headers.get('retry-after') || 'unknown';
    throw new Error(`Rate limited (429) on ${url}, retry-after=${retryAfter}`);
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} on ${url}`);
  }
  const body = await res.json();
  if (!body?.ok) {
    throw new Error(`API error on ${url}: ${body?.error || 'unknown'}`);
  }
  return body;
}

function normalizeScope(scope) {
  if (!scope) {
    return { plans: ['unknown'], modelScope: null, modelIds: [] };
  }
  const plans = Array.isArray(scope.plans) && scope.plans.length ? [...scope.plans] : ['unknown'];
  const modelScope = typeof scope.modelScope === 'string' ? scope.modelScope : null;
  const modelIds = Array.isArray(scope.modelIds) ? [...scope.modelIds] : [];
  return { plans, modelScope, modelIds };
}

function mergeScopes(primary, fallback) {
  const a = normalizeScope(primary);
  const b = normalizeScope(fallback);
  const hasKnown = list => list.length > 0 && !(list.length === 1 && list[0] === 'unknown');
  const hasKnownModel = s => s.modelScope && s.modelScope !== 'unknown';
  return {
    plans: hasKnown(a.plans) ? a.plans : b.plans,
    modelScope: hasKnownModel(a) ? a.modelScope : (b.modelScope ?? a.modelScope),
    modelIds: a.modelIds.length ? a.modelIds : b.modelIds
  };
}

function resolveDetailUrl(cfg, raw) {
  if (typeof raw.detailUrl === 'string' && raw.detailUrl.startsWith('https://')) {
    try {
      const u = new URL(raw.detailUrl);
      u.search = '';
      return u.toString();
    } catch {
      // fall through
    }
  }
  const ts = raw.announcedAt || raw.completedAt || raw.effectiveAt;
  const ms = ts ? Date.parse(ts) : NaN;
  return Number.isFinite(ms) ? cfg.buildDetailUrl(ms) : cfg.historyUrl;
}

// Strip `text` and `translatedText` completely so zero original/translated prose enters our snapshot.
function sanitizeRecord(cfg, raw) {
  if (!raw) return null;
  return {
    id: raw.id,
    kind: raw.kind,
    resetType: raw.resetType,
    announcedAt: raw.announcedAt ?? null,
    completedAt: raw.completedAt ?? (raw.source?.origin === 'operator' ? raw.effectiveAt ?? null : null),
    scope: normalizeScope(raw.scope),
    origin: raw.source?.origin || 'x',
    handle: raw.source?.handle || raw.author?.handle || null,
    postUrl: raw.source?.url || null,
    detailUrl: resolveDetailUrl(cfg, raw),
    confidence: Number.isFinite(raw.confidence) && raw.confidence >= 0 && raw.confidence <= 1 ? raw.confidence : null,
    schedulePrecision: raw.schedulePrecision ?? null,
    scheduleConstraint: raw.scheduleConstraint ?? null,
    scheduleWindow: raw.scheduleWindow
      ? { startAt: raw.scheduleWindow.startAt, endAt: raw.scheduleWindow.endAt }
      : null,
    scheduleState: raw.scheduleState ?? null,
    completionRecordId: raw.completionRecordId ?? null,
    relatedRecordIds: Array.isArray(raw.relatedRecordIds) ? [...raw.relatedRecordIds] : []
  };
}

function recordSortTime(rec) {
  if (rec.kind === 'reset_completed') {
    return rec.announcedAt || rec.completedAt;
  }
  return rec.scheduleWindow?.startAt || rec.announcedAt || rec.completedAt;
}

function compactSummaryRecord(rec) {
  if (!rec) return null;
  return {
    id: rec.id,
    resetType: rec.resetType,
    time: rec.origin === 'operator' ? (rec.completedAt || rec.announcedAt) : (rec.announcedAt || rec.completedAt),
    announcedAt: rec.announcedAt,
    origin: rec.origin,
    plans: rec.scope.plans,
    modelScope: rec.scope.modelScope,
    modelIds: rec.scope.modelIds,
    postUrl: rec.postUrl,
    detailUrl: rec.detailUrl,
    ...(rec.kind === 'reset_scheduled' ? {confidence: rec.confidence} : {}),
    schedulePrecision: rec.schedulePrecision,
    scheduleConstraint: rec.scheduleConstraint,
    scheduleWindow: rec.scheduleWindow
  };
}

async function fetchAllPages(apiBase, kind) {
  const items = [];
  let generatedAt = null;
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res = await fetchJson(`${apiBase}/records?kind=${kind}&page=${page}&pageSize=10`);
    if (!generatedAt && res.meta?.generatedAt) generatedAt = res.meta.generatedAt;
    items.push(...res.data.items);
    if (!res.data.hasNext) break;
  }
  return { items, generatedAt };
}

async function fetchProductData(cfg) {
  const statusRes = await fetchJson(`${cfg.apiBase}/status?lang=zh-CN`);
  const allRes = await fetchAllPages(cfg.apiBase, 'all');
  const schedRes = await fetchAllPages(cfg.apiBase, 'reset_scheduled');
  const sourceGeneratedAt = allRes.generatedAt || schedRes.generatedAt;

  const byId = new Map();
  for (const raw of [...schedRes.items, ...allRes.items]) {
    byId.set(raw.id, sanitizeRecord(cfg, raw));
  }
  for (const key of ['latestGlobal', 'latestBanked', 'nextScheduled']) {
    const stRec = statusRes.data[key];
    if (stRec) byId.set(stRec.id, sanitizeRecord(cfg, stRec));
  }

  const completedList = [];
  const scheduleById = new Map();
  for (const rec of byId.values()) {
    if (rec.kind === 'reset_completed') completedList.push(rec);
    else if (rec.kind === 'reset_scheduled') scheduleById.set(rec.id, rec);
  }

  const consumedScheduleIds = new Set();
  const schedulesForCompletion = new Map();

  for (const comp of completedList) {
    const linked = new Map();
    for (const relId of comp.relatedRecordIds) {
      const sched = scheduleById.get(relId);
      if (sched) {
        linked.set(sched.id, sched);
        consumedScheduleIds.add(sched.id);
      }
    }
    schedulesForCompletion.set(comp.id, linked);
  }

  for (const sched of scheduleById.values()) {
    if (sched.completionRecordId && schedulesForCompletion.has(sched.completionRecordId)) {
      schedulesForCompletion.get(sched.completionRecordId).set(sched.id, sched);
      consumedScheduleIds.add(sched.id);
    }
  }

  const events = [];
  for (const comp of completedList) {
    const linkedSchedules = [...(schedulesForCompletion.get(comp.id)?.values() || [])];
    let mergedScope = comp.scope;
    for (const s of linkedSchedules) {
      mergedScope = mergeScopes(mergedScope, s.scope);
    }
    const time = comp.origin === 'operator' ? (comp.completedAt || comp.announcedAt) : (comp.announcedAt || comp.completedAt);
    const fallbackPostUrl = comp.postUrl || linkedSchedules.find(s => s.postUrl)?.postUrl || null;
    events.push({
      id: comp.id.startsWith('manual:cl_') ? `manual:${time}` : comp.id,
      product: cfg.id,
      state: 'completed',
      resetType: comp.resetType,
      time,
      origin: comp.origin,
      plans: mergedScope.plans,
      modelScope: mergedScope.modelScope,
      modelIds: mergedScope.modelIds,
      postUrl: comp.postUrl,
      schedulePostUrl: !comp.postUrl ? fallbackPostUrl : null,
      detailUrl: comp.detailUrl
    });
  }

  let latestElapsedSchedule = null;
  for (const sched of scheduleById.values()) {
    if (consumedScheduleIds.has(sched.id) || sched.scheduleState === 'fulfilled') continue;
    const state = sched.scheduleState === 'elapsed' ? 'elapsed' : 'pending';
    const time = sched.scheduleConstraint === 'deadline' ? sched.scheduleWindow?.endAt || recordSortTime(sched) : recordSortTime(sched);
    if (
      state === 'elapsed' &&
      (!latestElapsedSchedule || Date.parse(time || 0) > Date.parse(latestElapsedSchedule.announcedAt || 0))
    ) {
      latestElapsedSchedule = sched;
    }
    events.push({
      id: sched.id,
      product: cfg.id,
      state,
      resetType: sched.resetType,
      time,
      origin: sched.origin,
      plans: sched.scope.plans,
      modelScope: sched.scope.modelScope,
      modelIds: sched.scope.modelIds,
      postUrl: sched.postUrl,
      detailUrl: sched.detailUrl,
      schedulePrecision: sched.schedulePrecision,
      scheduleConstraint: sched.scheduleConstraint,
      scheduleWindow: sched.scheduleWindow
    });
  }

  events.sort((a, b) => (Date.parse(b.time || 0) || 0) - (Date.parse(a.time || 0) || 0));

  const latestGlobal = sanitizeRecord(cfg, statusRes.data.latestGlobal);
  const latestBanked = sanitizeRecord(cfg, statusRes.data.latestBanked);
  const candidate = sanitizeRecord(cfg, statusRes.data.nextScheduled);
  const nextScheduled = candidate?.kind === 'reset_scheduled' &&
    (!candidate.scheduleState || candidate.scheduleState === 'pending') &&
    !candidate.completionRecordId && !consumedScheduleIds.has(candidate.id) ? candidate : null;

  for (const topRec of [latestGlobal, latestBanked]) {
    if (!topRec) continue;
    const match = events.find(e => e.id === topRec.id);
    if (match) {
      topRec.scope = { plans: match.plans, modelScope: match.modelScope, modelIds: match.modelIds };
    }
  }

  // Latest completed signal across global or banked:
  const latestCompleted = [latestGlobal, latestBanked]
    .filter(Boolean)
    .sort((a, b) => (Date.parse(b.announcedAt || b.completedAt || 0) || 0) - (Date.parse(a.announcedAt || a.completedAt || 0) || 0))[0] || null;

  if (latestElapsedSchedule) {
    const latestCompMs = Date.parse(latestCompleted?.announcedAt || latestCompleted?.completedAt || 0) || 0;
    const elapsedMs = Date.parse(latestElapsedSchedule.announcedAt || latestElapsedSchedule.scheduleWindow?.endAt || 0) || 0;
    if (elapsedMs <= latestCompMs) latestElapsedSchedule = null;
  }

  return {
    product: {
      id: cfg.id,
      name: cfg.name,
      sourceId: cfg.sourceId,
      sourceName: cfg.sourceName,
      sourceUrl: cfg.sourceUrl,
      historyUrl: cfg.historyUrl,
      sourceGeneratedAt,
      latestCompleted: compactSummaryRecord(latestCompleted),
      latestGlobal: compactSummaryRecord(latestGlobal),
      latestBanked: compactSummaryRecord(latestBanked),
      nextScheduled: compactSummaryRecord(nextScheduled),
      latestElapsedSchedule: compactSummaryRecord(latestElapsedSchedule),
      events
    }
  };
}

const syncedAt = new Date().toISOString();
const products = {};
let totalEvents = 0;

for (const cfg of SOURCES) {
  const { product } = await fetchProductData(cfg);
  products[cfg.id] = product;
  totalEvents += product.events.length;
}

const output = {
  version: 2,
  syncedAt,
  displayTimeZone: 'Asia/Shanghai',
  staleExpireHours: 6,
  products
};

const serialized = JSON.stringify(output) + '\n';
assert.ok(!serialized.includes('"text"'), 'Snapshot must not contain raw text field');
assert.ok(!serialized.includes('"translatedText"'), 'Snapshot must not contain translatedText field');

await writeFile('public/data/reset.json', serialized, 'utf8');
console.log(`Synced public/data/reset.json (${totalEvents} full-year events, ${Buffer.byteLength(serialized)} bytes at ${syncedAt})`);
