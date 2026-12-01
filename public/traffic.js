const HOUR = 3600000;
export function heatLevel(visits) {
  if (!Number.isSafeInteger(visits) || visits < 0) return 'unavailable';
  return visits === 0 ? 'quiet' : visits < 100 ? 'low' : visits < 1000 ? 'warm' : 'high';
}
export function validTraffic(data, now = Date.now(), allowStale = false) {
  if (data?.version !== 1 || data.source !== 'Cloudflare Web Analytics' || data.host !== 'ai-hub.anjing.cc' || data.metric !== 'visits' || data.excludeBots !== true || data.completeHours !== true || data.bucketMinutes !== 60) return false;
  const start = Date.parse(data.windowStart), end = Date.parse(data.windowEnd), generated = Date.parse(data.generatedAt), expires = Date.parse(data.expiresAt);
  if (![start,end,generated,expires].every(Number.isFinite) || end-start !== 24*HOUR || end%HOUR !== 0 || generated < end || generated > now+300000 || expires <= generated || expires-generated > 3*HOUR || (allowStale ? now-generated > 7*24*HOUR : expires <= now || now-generated > 3*HOUR)) return false;
  if (!Number.isSafeInteger(data.totalVisits) || data.totalVisits < 0 || !Array.isArray(data.hourly) || data.hourly.length !== 24) return false;
  return data.hourly.every((h,i)=>Date.parse(h.at) === start+i*HOUR && Number.isSafeInteger(h.visits) && h.visits >= 0) && data.hourly.reduce((sum,h)=>sum+h.visits,0) === data.totalVisits;
}
export function trendPaths(values) {
  if (values.length !== 24 || values.some(v=>!Number.isFinite(v)||v<0)) throw new Error('Expected 24 nonnegative hourly values');
  const max = Math.max(1,...values);
  const points = values.map((v,i)=>[8+i*200/23,72-v/max*56]);
  const line = points.map(([x,y],i)=>`${i?'L':'M'}${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  return {line,area:`${line} L208,76 L8,76 Z`};
}
function initTraffic() {
  const widget = document.querySelector('.traffic-widget');
  if (!widget) return;
  const trigger = widget.querySelector('.traffic-trigger');
  const card = widget.querySelector('.traffic-card');
  const count = widget.querySelector('.traffic-count');
  const chart = widget.querySelector('.traffic-chart');
  const heading = card.querySelector('h2');
  const freshness = widget.querySelector('.traffic-freshness');
  let snapshot = null, loading = false, lastAttempt = -Infinity, renderedKey;
  try { const cached = JSON.parse(localStorage.getItem('ai-hub-traffic-v1')); if (validTraffic(cached,Date.now(),true)) snapshot=cached; } catch {}
  const close = ()=>{trigger.setAttribute('aria-expanded','false');card.hidden=true;};
  const open = ()=>{trigger.setAttribute('aria-expanded','true');card.hidden=false;void refresh();};
  widget.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')open();});
  widget.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!trigger.matches(':focus-visible'))close();});
  widget.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))open();});
  widget.addEventListener('focusout',e=>{if(!widget.contains(e.relatedTarget))close();});
  trigger.addEventListener('click',()=>{if(card.hidden)open();else close();});
  document.addEventListener('pointerdown',e=>{if(!widget.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!card.hidden){trigger.focus();close();}});
  function render() {
    const valid = validTraffic(snapshot);
    const usable = validTraffic(snapshot,Date.now(),true);
    const key = usable ? `${snapshot.generatedAt}:${valid}` : 'unavailable';
    if (key === renderedKey) return;
    renderedKey = key;
    widget.dataset.heat = heatLevel(valid?snapshot.totalVisits:null);
    count.textContent = usable ? new Intl.NumberFormat('zh-CN').format(snapshot.totalVisits) : '—';
    heading.textContent = usable && !valid ? '访问概况 · 最近统计' : '访问概况 · 近24小时';
    freshness.hidden = !usable || valid;
    trigger.setAttribute('aria-label',usable?`访问概况，${valid?'近24小时':'最近统计'}${snapshot.totalVisits}次访问${valid?'':'，更新延迟'}`:'访问概况，统计暂不可用');
    chart.toggleAttribute('hidden', !usable);
    if (!usable) return;
    const paths = trendPaths(snapshot.hourly.map(h=>h.visits));
    chart.querySelector('.traffic-trend-line').setAttribute('d',paths.line);
    chart.querySelector('.traffic-trend-grain').setAttribute('d',paths.line);
    chart.querySelector('.traffic-trend-area').setAttribute('d',paths.area);
    const until = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(snapshot.windowEnd));
    freshness.textContent = `截至 ${until}（北京时间） · 更新延迟`;
    chart.setAttribute('aria-label',`Cloudflare访问趋势，统计截至北京时间${until}，最近24个完整小时；每小时次数依次为${snapshot.hourly.map(h=>h.visits).join('、')}`);
  }
  async function refresh() {
    if (loading || document.hidden || Date.now()-lastAttempt < 60000) return;
    loading = true;
    lastAttempt = Date.now();
    async function read(url) {
      try {
        const response = await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
        if (!response.ok) return false;
        const payload = await response.json();
        const data = payload?.encoding === 'base64' && typeof payload.content === 'string'
          ? JSON.parse(atob(payload.content.replace(/\s/g,''))) : payload;
        if (!validTraffic(data,Date.now(),true)) return false;
        if (!snapshot || Date.parse(data.generatedAt)>=Date.parse(snapshot.generatedAt)) {
          snapshot=data; render();
          try { localStorage.setItem('ai-hub-traffic-v1',JSON.stringify(data)); } catch {}
        }
        return validTraffic(data);
      } catch { return false; }
    }
    try {
      // A real same-origin backup paints quickly while the latest snapshot loads.
      const backup = snapshot ? Promise.resolve(false) : read('/data/traffic.json');
      for (const url of [
        `https://raw.githubusercontent.com/anjing-le/ai-hub/traffic-data/traffic.json?t=${Math.floor(Date.now()/60000)}`,
        `https://api.github.com/repos/anjing-le/ai-hub/contents/traffic.json?ref=traffic-data&t=${Math.floor(Date.now()/60000)}`
      ]) { if (await read(url)) break; }
      await backup;
      render();
    } finally { loading=false; }
  }

  render();
  void refresh();
  setInterval(()=>{if(!document.hidden){render();if(!card.hidden)void refresh();}},60000);
  setInterval(refresh,300000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
  window.addEventListener('online',()=>{lastAttempt=-Infinity;void refresh();});
}
if (typeof document !== 'undefined') initTraffic();
