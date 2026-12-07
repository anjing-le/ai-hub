import { createHash } from 'node:crypto';
export const text = s => String(s).replace(/<[^>]*>/g,' ').replace(/&#(?:x([0-9a-f]+)|(\d+));/gi,(_,h,d)=>String.fromCodePoint(parseInt(h||d,h?16:10))).replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/\s+/g,' ').trim();
export const idFor = s => createHash('sha256').update(s).digest('hex').slice(0,20);
export function cleanUrl(raw) {
  try {const u=new URL(raw); if(u.protocol!=='https:'||u.username||u.password)return null;
    for(const k of [...u.searchParams.keys()])if(/^utm_|^(trk|sc_channel|ref)$/i.test(k))u.searchParams.delete(k);
    u.hash='';return u.href;
  }catch{return null;}
}
export function primaryUrl(raw) {
  const s=cleanUrl(raw);if(!s)return null;const h=new URL(s).hostname;
  return /(^|\.)(aihot\.news|aibase\.com|tldr\.tech|llm-stats\.com|bit\.ly|t\.co|typeform\.com)$/.test(h)?null:s;
}
export function parseTldr(html, issueUrl) {
  return [...html.matchAll(/<article\b[^>]*>([\s\S]*?)<\/article>/gi)].flatMap(([,body],i)=>{
    const m=body.match(/<a\b[^>]*href="([^"]+)"[^>]*>\s*<h3[^>]*>([\s\S]*?)<\/h3>/i);
    if(!m||/sponsor|register|founding member|webinar/i.test(text(m[2])))return [];
    const url=cleanUrl(text(m[1]));if(!primaryUrl(url))return [];
    return [{id:`tldr-${idFor(url)}`,title:text(m[2]).replace(/\s*\([^()]+(?:read|Repo|form)\)\s*$/i,''),originalUrl:url,canonicalUrl:issueUrl,sourceId:'tldr-ai',sourceRank:i+1,publishedAt:null,dateLabel:issueUrl.slice(-10),timePrecision:'issue_day'}];
  });
}
export function parseAibase(html, issueUrl) {
  const match=html.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i);
  if(!match)throw Error('AIBase: missing public article data');
  const arr=JSON.parse(match[1]);const obj=arr.find(x=>x&&typeof x==='object'&& !Array.isArray(x)&&'summary'in x&&'createTime'in x&&'title'in x);
  if(!obj)throw Error('AIBase: article schema changed');
  const body=arr[obj.summary], day=String(arr[obj.createTime]).slice(0,10);
  return [...body.matchAll(/<strong>(\d+)\.\s*([\s\S]*?)<\/strong>/gi)].map(([,rank,title])=>({id:`aibase-${idFor(issueUrl+'#'+rank)}`,title:text(title),originalUrl:null,canonicalUrl:issueUrl,sourceId:'aibase-daily',sourceRank:Number(rank),publishedAt:null,dateLabel:day,timePrecision:'issue_day'}));
}
// Current public index exposes issue titles/dates even when article payloads fail.
export function parseAibaseIndex(html) {
  const raw=html.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if(!raw)throw Error('AIBase: missing public index data');
  const data=JSON.parse(raw);
  const issues=data.filter(x=>x&&typeof x==='object'&&!Array.isArray(x)&&'oid'in x&&'timestamp'in x&&'title'in x)
    .map(x=>({id:String(data[x.oid]),title:data[x.title],date:String(data[x.timestamp]).slice(0,10)}))
    .filter(x=>/^\d+$/.test(x.id)&&/^\d{4}-\d{2}-\d{2}$/.test(x.date)&&typeof x.title==='string'&&/^AI日报/.test(x.title))
    .sort((a,b)=>b.date.localeCompare(a.date)||Number(b.id)-Number(a.id));
  const issue=issues[0];if(!issue)throw Error('AIBase: no dated public issues');
  const url=`https://news.aibase.com/zh/daily/${issue.id}`;
  return {url,items:issue.title.replace(/^AI日报\s*[:：]\s*/,'').split(/[;；]/).map((title,i)=>({
    id:`aibase-${idFor(url+'#title-'+i)}`,title:text(title),originalUrl:null,canonicalUrl:url,
    sourceId:'aibase-daily',sourceRank:i+1,publishedAt:null,dateLabel:issue.date,timePrecision:'issue_day',collectionMode:'issue_title_only'
  })).filter(x=>x.title)};
}
export function parseEq(js) {
  const m=js.match(/let leaderboardDataCreativeWritingV3\s*=\s*`([\s\S]*?)`/);if(!m)throw Error('EQ-Bench: CSV missing');
  return m[1].trim().split('\n').slice(1).map(row=>{const [name,elo]=row.split(',');return {name:name.replace(/^\*/,''),sourceMetric:Number(elo)};}).filter(x=>x.name&&Number.isFinite(x.sourceMetric)).sort((a,b)=>b.sourceMetric-a.sourceMetric).slice(0,12).map((x,i)=>({...x,rank:i+1,sourceId:'eqbench-writing'}));
}
export function parseSwe(data) {
  const verified=data.leaderboards.find(x=>x.name==='Verified');if(!verified)throw Error('SWE-bench: Verified missing');
  const seen=new Set();
  return verified.results.filter(x=>x.agent==='mini-SWE-agent'&&!x.warning&&Number.isFinite(x.resolved)).sort((a,b)=>b.resolved-a.resolved).filter(x=>{const key=x.model_display||x.name;if(seen.has(key))return false;seen.add(key);return true;}).slice(0,12).map((x,i)=>({name:x.model_display||x.name,rank:i+1,sourceMetric:x.resolved,sourceId:'swebench',configuration:x.name,agent:x.agent,date:x.date,agentVersion:x['mini-swe-agent_version']||null}));
}
const modelKey=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');
// Reciprocal rank combines positions, never benchmark scores. Method-specific evidence stays attached.
export function combineRanks(lists) {
  const entries=new Map();
  for(const {items,sourceId,weight}of lists)for(const [i,item]of items.entries()) {
    const key=modelKey(item.name);const old=entries.get(key)||{...item,evidence:[],weightSum:0};
    old.weightSum+=weight/(10+(item.rank||i+1));old.evidence.push({sourceId,rank:item.rank||i+1,weight,configuration:item.configuration||null});
    if(!old.apiPrice&&item.apiPrice)old.apiPrice=item.apiPrice;
    entries.set(key,old);
  }
  return [...entries.values()].sort((a,b)=>b.weightSum-a.weightSum||a.name.localeCompare(b.name)).slice(0,8).map(({weightSum,score,sourceMetric,...x},i)=>({...x,rank:i+1,destinationUrl:null}));
}
