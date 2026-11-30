import { writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const USER_AGENT = 'ai-hub-reset-sync/0.1 (+https://ai-hub.anjing.cc)';
const SOURCES = [
  {
    id: 'codex',
    name: 'Codex',
    sourceId: 'didcodexreset',
    sourceName: 'Did Codex Reset',
    sourceUrl: 'https://didcodexreset.com/zh.html',
    historyUrl: 'https://didcodexreset.com/zh/history.html',
    apiBase: 'https://didcodexreset.com/openapi/v1',
    allPages: 3,
    scheduledPages: 3,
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
    allPages: 2,
    scheduledPages: 2,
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
    return { plans: ['unknown'], windows: ['unknown'], modelScope: null, modelIds: [] };
  }
  const plans = Array.isArray(scope.plans) && scope.plans.length ? [...scope.plans] : ['unknown'];
  const windows = Array.isArray(scope.windows) && scope.windows.length ? [...scope.windows] : ['unknown'];
  const modelScope = typeof scope.modelScope === 'string' ? scope.modelScope : null;
  const modelIds = Array.isArray(scope.modelIds) ? [...scope.modelIds] : [];
  return { plans, windows, modelScope, modelIds };
}

function mergeScopes(primary, fallback) {
  const a = normalizeScope(primary);
  const b = normalizeScope(fallback);
  const hasKnown = list => list.length > 0 && !(list.length === 1 && list[0] === 'unknown');
  const hasKnownModel = s => s.modelScope && s.modelScope !== 'unknown';
  return {
    plans: hasKnown(a.plans) ? a.plans : b.plans,
    windows: hasKnown(a.windows) ? a.windows : b.windows,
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

// Explicitly strip `text` and `translatedText` so zero original/translated prose enters our snapshot.
function sanitizeRecord(cfg, raw) {
  if (!raw) return null;
  return {
    id: raw.id,
    signalId: raw.signalId ?? null,
    kind: raw.kind,
    resetType: raw.resetType,
    announcedAt: raw.announcedAt ?? null,
    completedAt: raw.completedAt ?? (raw.source?.origin === 'operator' ? raw.effectiveAt ?? null : null),
    scope: normalizeScope(raw.scope),
    origin: raw.source?.origin || 'x',
    handle: raw.source?.handle || raw.author?.handle || null,
    postUrl: raw.source?.url || null,
    detailUrl: resolveDetailUrl(cfg, raw),
    schedulePrecision: raw.schedulePrecision ?? null,
    scheduleConstraint: raw.scheduleConstraint ?? null,
    scheduleWindow: raw.scheduleWindow
      ? { startAt: raw.scheduleWindow.startAt, endAt: raw.scheduleWindow.endAt }
      : null,
    scheduleState: raw.scheduleState ?? null,
    completionRecordId: raw.completionRecordId ?? null,
    fulfillmentOrigin: raw.fulfillmentOrigin ?? null,
    relatedRecordIds: Array.isArray(raw.relatedRecordIds) ? [...raw.relatedRecordIds] : []
  };
}

function recordSortTime(rec) {
  if (rec.kind === 'reset_completed') {
    return rec.announcedAt || rec.completedAt;
  }
  return rec.announcedAt || rec.scheduleWindow?.startAt || rec.completedAt;
}

async function fetchProductData(cfg) {
  const statusRes = await fetchJson(`${cfg.apiBase}/status?lang=zh-CN`);
  const allRecords = [];
  let sourceGeneratedAt = null;

  for (let page = 1; page <= cfg.allPages; page++) {
    const res = await fetchJson(`${cfg.apiBase}/records?kind=all&page=${page}&pageSize=10`);
    if (!sourceGeneratedAt && res.meta?.generatedAt) sourceGeneratedAt = res.meta.generatedAt;
    allRecords.push(...res.data.items);
    if (!res.data.hasNext) break;
  }

  const scheduledRecords = [];
  for (let page = 1; page <= cfg.scheduledPages; page++) {
    const res = await fetchJson(`${cfg.apiBase}/records?kind=reset_scheduled&page=${page}&pageSize=10`);
    if (!sourceGeneratedAt && res.meta?.generatedAt) sourceGeneratedAt = res.meta.generatedAt;
    scheduledRecords.push(...res.data.items);
    if (!res.data.hasNext) break;
  }

  // Deduplicate raw records by id (preferring status detailUrl when available).
  const byId = new Map();
  for (const raw of [...scheduledRecords, ...allRecords]) {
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

  // Pair schedules with completions using completionRecordId and relatedRecordIds.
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
    const linkedSchedules = [...(schedulesForCompletion.get(comp.id)?.values() || [])].sort(
      (a, b) => Date.parse(a.announcedAt || 0) - Date.parse(b.announcedAt || 0)
    );
    let mergedScope = comp.scope;
    for (const s of linkedSchedules) {
      mergedScope = mergeScopes(mergedScope, s.scope);
    }
    const sortTime = recordSortTime(comp);
    events.push({
      eventId: `${cfg.id}:${comp.id}`,
      product: cfg.id,
      productName: cfg.name,
      sourceName: cfg.sourceName,
      state: 'completed',
      resetType: comp.resetType,
      sortTime,
      scope: mergedScope,
      completion: {
        id: comp.id,
        signalId: comp.signalId,
        origin: comp.origin,
        fulfillmentOrigin: comp.fulfillmentOrigin,
        handle: comp.handle,
        postUrl: comp.postUrl,
        detailUrl: comp.detailUrl,
        announcedAt: comp.announcedAt,
        completedAt: comp.completedAt
      },
      schedules: linkedSchedules.map(s => ({
        id: s.id,
        signalId: s.signalId,
        origin: s.origin,
        handle: s.handle,
        postUrl: s.postUrl,
        detailUrl: s.detailUrl,
        announcedAt: s.announcedAt,
        schedulePrecision: s.schedulePrecision,
        scheduleConstraint: s.scheduleConstraint,
        scheduleWindow: s.scheduleWindow,
        scheduleState: s.scheduleState
      }))
    });
  }

  // Remaining unfulfilled schedules (pending / elapsed / unknown).
  let latestElapsedSchedule = null;
  for (const sched of scheduleById.values()) {
    if (consumedScheduleIds.has(sched.id) || sched.scheduleState === 'fulfilled') continue;
    const state = sched.scheduleState === 'elapsed' ? 'elapsed' : 'pending';
    const sortTime = recordSortTime(sched);
    const schedSummary = {
      id: sched.id,
      signalId: sched.signalId,
      origin: sched.origin,
      handle: sched.handle,
      postUrl: sched.postUrl,
      detailUrl: sched.detailUrl,
      announcedAt: sched.announcedAt,
      schedulePrecision: sched.schedulePrecision,
      scheduleConstraint: sched.scheduleConstraint,
      scheduleWindow: sched.scheduleWindow,
      scheduleState: sched.scheduleState,
      resetType: sched.resetType,
      scope: sched.scope
    };
    if (
      state === 'elapsed' &&
      (!latestElapsedSchedule || Date.parse(sortTime || 0) > Date.parse(latestElapsedSchedule.announcedAt || 0))
    ) {
      latestElapsedSchedule = schedSummary;
    }
    events.push({
      eventId: `${cfg.id}:${sched.id}`,
      product: cfg.id,
      productName: cfg.name,
      sourceName: cfg.sourceName,
      state,
      resetType: sched.resetType,
      sortTime,
      scope: sched.scope,
      completion: null,
      schedules: [schedSummary]
    });
  }

  const latestGlobal = sanitizeRecord(cfg, statusRes.data.latestGlobal);
  const latestBanked = sanitizeRecord(cfg, statusRes.data.latestBanked);
  const nextScheduled = sanitizeRecord(cfg, statusRes.data.nextScheduled);

  // Merge scope onto latestGlobal / latestBanked if their own scope was unknown but linked schedule had it.
  for (const topRec of [latestGlobal, latestBanked]) {
    if (!topRec) continue;
    const match = events.find(e => e.completion?.id === topRec.id);
    if (match) topRec.scope = match.scope;
  }

  // For Antigravity, also find the most recent global reset that covered all_models.
  let latestAllModelsGlobal = null;
  if (cfg.id === 'agy') {
    const allModelComp = completedList
      .filter(r => (r.resetType === 'global' || r.resetType === 'global_and_banked') && r.scope.modelScope === 'all_models')
      .sort((a, b) => Date.parse(recordSortTime(b) || 0) - Date.parse(recordSortTime(a) || 0))[0];
    if (allModelComp) latestAllModelsGlobal = allModelComp;
  }

  // Only surface latestElapsedSchedule if it is newer than latest completions.
  if (latestElapsedSchedule) {
    const latestCompMs = Math.max(
      Date.parse(latestGlobal?.announcedAt || latestGlobal?.completedAt || 0) || 0,
      Date.parse(latestBanked?.announcedAt || latestBanked?.completedAt || 0) || 0
    );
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
      latestGlobal,
      latestBanked,
      latestAllModelsGlobal,
      nextScheduled,
      latestElapsedSchedule
    },
    events
  };
}

const syncedAt = new Date().toISOString();
const products = {};
const allEvents = [];

for (const cfg of SOURCES) {
  const { product, events } = await fetchProductData(cfg);
  products[cfg.id] = product;
  allEvents.push(...events);
}

allEvents.sort((a, b) => (Date.parse(b.sortTime || 0) || 0) - (Date.parse(a.sortTime || 0) || 0));

const output = {
  version: 1,
  syncedAt,
  displayTimeZone: 'Asia/Shanghai',
  staleWarnHours: 2,
  staleExpireHours: 6,
  products,
  events: allEvents
};

const serialized = JSON.stringify(output, null, 2) + '\n';
assert.ok(!serialized.includes('"text"'), 'Snapshot must not contain raw text field');
assert.ok(!serialized.includes('"translatedText"'), 'Snapshot must not contain translatedText field');

await writeFile('public/data/reset.json', serialized, 'utf8');
console.log(`Synced public/data/reset.json (${allEvents.length} merged events at ${syncedAt})`);
