import {text} from './curation.mjs';
const validDate=s=>s&&Number.isFinite(Date.parse(s));
export function originalPublication(html) {
  const meta=[...html.matchAll(/<meta\b[^>]*>/gi)].map(x=>x[0]);
  let value=meta.find(x=>/(?:property|name)=["']article:published_time["']/i.test(x))?.match(/content=["']([^"']+)/i)?.[1];
  value ||= html.match(/"datePublished"\s*:\s*"([^"<>]+)"/i)?.[1];
  if(value&&validDate(value)){
    if(/^\d{4}-\d{2}-\d{2}$/.test(value))return {publishedAt:null,dateLabel:value,timePrecision:'original_day'};
    if(/T00:00:00(?:\.000)?Z$/.test(value))return {publishedAt:null,dateLabel:value.slice(0,10),timePrecision:'original_day'};
    if(/T.*(?:Z|[+-]\d\d:\d\d)$/.test(value))return {publishedAt:new Date(value).toISOString(),dateLabel:null,timePrecision:'original_instant'};
  }
  const day=html.match(/<time[^>]*datetime=["'](\d{4}-\d{2}-\d{2})["']/i)?.[1];
  if(day&&validDate(day))return {publishedAt:null,dateLabel:day,timePrecision:'original_day'};
  // Ignore navigation, scripts and unrelated recommended-post dates when reading visible dates.
  const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'');
  const heading=visible.search(/<\/h1>/i);
  const plain=heading>=0?text(visible.slice(heading+5)).slice(0,700):'';
  const cn=plain.match(/日期\s*(\d{4}-\d{2}-\d{2})/);
  const en=plain.match(/\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),\s+(20\d{2})\b/);
  const fallback=cn?.[1]||(en?new Date(`${en[1]} ${en[2]}, ${en[3]} GMT`).toISOString().slice(0,10):null);
  return fallback?{publishedAt:null,dateLabel:fallback,timePrecision:'original_day'}:null;
}
export function selectRecent(items,nowMs=Date.now(),limit=6,maxAgeHours=48){
 return items.map(item=>{
  const exact=item.publishedAt&&Date.parse(item.publishedAt);
  const day=item.dateLabel&&Date.parse(item.dateLabel+'T00:00:00+08:00');
  const stamp=exact||day; const age=stamp?nowMs-stamp:Infinity;
  const eligible=age>=-300000&&age<=maxAgeHours*3600000;
  const verified=item.timePrecision?.startsWith('original_');
  return {item,stamp,eligible,verified};
 }).filter(x=>x.eligible).sort((a,b)=>{
   // Known original publication within 24h comes first, then remaining 48h, then dated collection.
   const bucket=x=>x.verified?(nowMs-x.stamp<=24*3600000?0:1):2;
   return bucket(a)-bucket(b)||b.stamp-a.stamp||((a.item.sourceRank||99)-(b.item.sourceRank||99));
 }).slice(0,limit).map(x=>x.item);
}
export function classifyHeadline(title){
 if(/(?:release|launch|发布|推出|上线|open.?source|开源).*(?:model|模型)|(?:model|模型).*(?:release|launch|发布)|Nemotron|Seed TTS|Step\s?5|Sophon-Realtime/i.test(title))return 'models';
 if(/GitHub|Copilot|Cursor|Grok Build|tool|工具|Agent|代码|实战|教程|How to|Auto Ontology|SDK|API|plugin|插件|workflow/i.test(title))return 'products';
 return 'hot';
}
export function selectModelReleases(items,nowMs,limit=6,maxAgeDays=14){
 const eligible=selectRecent(items,nowMs,Infinity,maxAgeDays*24);
 const secondary=x=>x.releaseKind==='provider_availability'||/评测|登顶.*指数|benchmark|evaluation/i.test(x.title)?1:0;
 const time=x=>Date.parse(x.publishedAt||x.dateLabel+'T00:00:00+08:00')||0;
 return eligible.sort((a,b)=>secondary(a)-secondary(b)||time(b)-time(a)).slice(0,limit);
}
