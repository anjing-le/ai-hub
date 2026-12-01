const HOUR = 3600000;
export function heatLevel(visits) {
  if (!Number.isSafeInteger(visits) || visits < 0) return 'unavailable';
  return visits === 0 ? 'quiet' : visits < 100 ? 'low' : visits < 1000 ? 'warm' : 'high';
}
export function validTraffic(data, now = Date.now()) {
  if (data?.version !== 1 || data.source !== 'Cloudflare Web Analytics' || data.host !== 'ai-hub.anjing.cc' || data.metric !== 'visits' || data.excludeBots !== true || data.completeHours !== true || data.bucketMinutes !== 60) return false;
  const start = Date.parse(data.windowStart), end = Date.parse(data.windowEnd), generated = Date.parse(data.generatedAt), expires = Date.parse(data.expiresAt);
  if (![start,end,generated,expires].every(Number.isFinite) || end-start !== 24*HOUR || end%HOUR !== 0 || generated < end || generated > now+300000 || expires <= now || expires-generated > 3*HOUR || now-generated > 3*HOUR) return false;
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
  let snapshot = null, loading = false;
  const close = ()=>{trigger.setAttribute('aria-expanded','false');card.hidden=true;};
  const open = ()=>{trigger.setAttribute('aria-expanded','true');card.hidden=false;};
  widget.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')open();});
  widget.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!trigger.matches(':focus-visible'))close();});
  widget.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))open();});
  widget.addEventListener('focusout',e=>{if(!widget.contains(e.relatedTarget))close();});
  trigger.addEventListener('click',()=>{if(card.hidden)open();else close();});
  document.addEventListener('pointerdown',e=>{if(!widget.contains(e.target))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!card.hidden){trigger.focus();close();}});
  function render() {
    const valid = validTraffic(snapshot);
    widget.dataset.heat = heatLevel(valid?snapshot.totalVisits:null);
    count.textContent = valid ? new Intl.NumberFormat('zh-CN').format(snapshot.totalVisits) : '—';
    trigger.setAttribute('aria-label',valid?`访问概况，近24小时${snapshot.totalVisits}次访问`:'访问概况，统计暂不可用或已过期');
    chart.hidden = !valid;
    if (!valid) return;
    const paths = trendPaths(snapshot.hourly.map(h=>h.visits));
    chart.querySelector('.traffic-trend-line').setAttribute('d',paths.line);
    chart.querySelector('.traffic-trend-grain').setAttribute('d',paths.line);
    chart.querySelector('.traffic-trend-area').setAttribute('d',paths.area);
    const until = new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(snapshot.windowEnd));
    chart.setAttribute('aria-label',`Cloudflare访问趋势，统计截至北京时间${until}，最近24个完整小时；每小时次数依次为${snapshot.hourly.map(h=>h.visits).join('、')}`);
  }
  async function refresh() {
    if (loading || document.hidden) return;
    loading = true;
    const urls = ['https://raw.githubusercontent.com/anjing-le/ai-hub/traffic-data/traffic.json','/data/traffic.json'];
    try {
      for (const url of urls) {
        try {
          const response = await fetch(url,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(8000)});
          if (!response.ok) continue;
          const data = await response.json();
          if (!validTraffic(data)) continue;
          if (!snapshot || Date.parse(data.generatedAt)>=Date.parse(snapshot.generatedAt)) snapshot=data;
          break;
        } catch { /* Keep a previously validated snapshot only until its expiry. */ }
      }
      render();
    } finally { loading=false; }
  }
  render();
  void refresh();
  setInterval(()=>{if(!document.hidden)render();},60000);
  setInterval(refresh,300000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refresh();});
}
if (typeof document !== 'undefined') initTraffic();
