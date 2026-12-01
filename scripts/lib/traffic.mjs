export const ACCOUNT_ID = '59262453046a2166d1da1e2574a0be86';
export const SITE_ID = 'a090866f0d144347b8bb36fd78c74aa4';
export const HOST = 'ai-hub.anjing.cc';
export const HOUR = 3600000;
export function trafficWindow(now = Date.now()) {
  const end = Math.floor(now / HOUR) * HOUR;
  return { start: end - 24 * HOUR, end };
}
export function createSnapshot(rows, window, now = Date.now()) {
  if (!Array.isArray(rows)) throw new Error('Missing Cloudflare visit series');
  const hourly = Array.from({length:24},(_,i)=>({at:new Date(window.start+i*HOUR).toISOString(),visits:0}));
  let sampled = false;
  for (const row of rows) {
    const at = Date.parse(row.dimensions?.ts);
    const visits = row.sum?.visits;
    if (!Number.isFinite(at) || typeof visits !== 'number' || !Number.isFinite(visits) || visits < 0) throw new Error('Invalid Cloudflare visit row');
    if (at < window.start || at >= window.end) throw new Error('Cloudflare returned data outside the requested window');
    hourly[Math.floor((at-window.start)/HOUR)].visits += visits;
    sampled ||= (row.avg?.sampleInterval || 1) > 1;
  }
  for (const hour of hourly) hour.visits = Math.round(hour.visits);
  return {
    version:1,source:'Cloudflare Web Analytics',host:HOST,metric:'visits',excludeBots:true,
    windowStart:new Date(window.start).toISOString(),windowEnd:new Date(window.end).toISOString(),
    generatedAt:new Date(now).toISOString(),expiresAt:new Date(now+3*HOUR).toISOString(),
    bucketMinutes:60,completeHours:true,sampled,totalVisits:hourly.reduce((sum,h)=>sum+h.visits,0),hourly
  };
}
