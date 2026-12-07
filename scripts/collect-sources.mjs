import {originalPublication,selectRecent,classifyHeadline,selectModelReleases} from './lib/news-freshness.mjs';
import {parseModelChannel,modelReleaseKey,isProjectHomepage} from './lib/model-channels.mjs';
import {buildPrimaryRankings} from './lib/primary-rankings.mjs';
import { readFile,writeFile,mkdir,rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { text,cleanUrl,primaryUrl,parseTldr,parseAibase,parseAibaseIndex,parseEq,parseSwe } from './lib/curation.mjs';
const exec=promisify(execFile),now=new Date().toISOString();
const newsOnly=process.env.NEWS_ONLY==='1';
const previous=await JSON.parse(await readFile('public/data/source-collection.json','utf8'));
const failures=[];
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const newsPolicy=await read('config/news-policy.json');
async function fetchPage(url){const {stdout}=await exec('curl',['-fsSL','--compressed','--max-time','30','--max-redirs','4','--proto','=https','--proto-redir','=https',url],{maxBuffer:24*1024*1024});return stdout;}
const evidence={};
async function get(id,url){const body=await fetchPage(url);evidence[id]={url,retrievedAt:now,sha256:createHash('sha256').update(body).digest('hex')};return body;}
async function collectTldr(){
 try{const archive=await get('tldr-archive','https://tldr.tech/ai/archives');
 const dates=[...archive.matchAll(/href="(?:https:\/\/tldr.tech)?(\/ai\/\d{4}-\d{2}-\d{2})"/g)].map(x=>x[1]).sort().reverse();
 if(!dates.length)throw Error('No issues');const url='https://tldr.tech'+dates[0];
 const rows=parseTldr(await get('tldr-ai',url),url);if(!rows.length)throw Error('No headlines');return rows;
 }catch(err){failures.push({sourceId:'tldr-ai',error:String(err.message).slice(0,180)});evidence['tldr-ai']=previous.evidence['tldr-ai'];return previous.records.tldr;}
}
async function collectAibase(){
 try{let issue;
 for(let attempt=0;attempt<2;attempt++){
  try{issue=parseAibaseIndex(await get('aibase-list','https://news.aibase.com/zh/daily'));break;}
  catch(err){if(attempt===1)throw err;await new Promise(resolve=>setTimeout(resolve,1000));}
 }
 try{const rows=parseAibase(await get('aibase-daily',issue.url),issue.url);if(rows.length)return rows;}catch{/* Use only verified index headings, never invent article contents. */}
 evidence['aibase-daily']={...evidence['aibase-list'],url:'https://news.aibase.com/zh/daily',issueUrl:issue.url,collectionMode:'issue_title_only',note:'Detail unavailable; only dated public issue title headings collected'};
 return issue.items;
 }catch(err){failures.push({sourceId:'aibase-daily',error:String(err.message).slice(0,180)});evidence['aibase-daily']=previous.evidence['aibase-daily'];return previous.records.aibase;}
}
async function collectModelChannels(){
 return Object.fromEntries(await Promise.all(newsPolicy.modelChannels.map(async source=>{
  try{
   const rows=parseModelChannel(await get(source.id,source.url),source);
   const recent=rows.filter(x=>Date.parse(x.publishedAt||x.dateLabel||x.feedUpdatedAt)>=Date.parse(now)-newsPolicy.modelsMaxAgeDays*86400000).slice(0,12);
   return [source.id,recent];
  }catch(err){
   failures.push({sourceId:source.id,error:String(err.message).slice(0,180)});
   evidence[source.id]=previous.evidence[source.id]||{url:source.url,retrievedAt:null};
   return [source.id,previous.records.modelChannels?.[source.id]||[]];
  }
 })));
}
const [tldr,aibase,modelChannels]=await Promise.all([collectTldr(),collectAibase(),collectModelChannels()]);
let eq=previous.records.eq,swe=previous.records.swe;
evidence['eqbench-writing']=previous.evidence['eqbench-writing'];evidence.swebench=previous.evidence.swebench;
if(!newsOnly){const [eqJs,sweRaw]=await Promise.all([get('eqbench-writing','https://raw.githubusercontent.com/EQ-bench/EQ-bench-site/main/creative_writing.js'),get('swebench','https://raw.githubusercontent.com/swe-bench/swe-bench.github.io/master/data/leaderboards.json')]);eq=parseEq(eqJs);swe=parseSwe(JSON.parse(sweRaw));}
const base=await read('public/data/updates.json');const llm=newsOnly?null:await read('public/data/rankings-llmstats.json');
// Editorial metadata only. Chinese headings are our own concise descriptions, keyed by the observed event.
const headings=[
 [/Project C2:/i,'AWS 介绍 Project C2：发现先进模型容易漏掉的罕见软件缺陷','hot'],
 [/OpenRouter users spent more/i,'OpenRouter：Google 模型单日支出年内首次超过 Anthropic','hot'],
 [/Safety-case-based pacing/i,'观点：当前不宜以安全论证机制主导前沿 AI 的放缓节奏','hot'],
 [/Inside GitHub Copilot Code Review/i,'GitHub 介绍 Copilot 代码审查机制','products'],
 [/Yaowenjiaozi/i,'《咬文嚼字》发布2026年十大流行语，AI相关词语占半数','hot'],
 [/Bilibili Launches AI Open Source/i,'哔哩哔哩推出AI开源先锋计划，支持AI开发者','products'],
 [/Sophon-Realtime/i,'Sophon-Realtime v1 开源全双工语音模型','models'],
 [/Nemotron.*30B/i,'NVIDIA 发布 Nemotron 30B 图像生成模型','models'],
 [/Auto Ontology/i,'NVIDIA 开源 Auto Ontology 知识结构工具','products'],
 [/Code-Driven Illustrations/i,'Simon Willison 分享用代码生成插图的实践','products'],
 [/Task Framing/i,'研究者实测：任务措辞会如何影响 Claude Code','hot'],
 [/State of AI Evaluation/i,'AI 评测方法：从模型到代理、产品与物理世界','hot'],
 [/StepFun Step\s?5/i,'阶跃星辰发布 Step 5 模型','models'],
 [/Seed TTS3/i,'火山引擎发布 Seed TTS 3.0 语音合成模型','models'],
 [/OpenAI.*Shuts Down Agent Builder/i,'OpenAI 关闭 Agent Builder','products'],
 [/Cursor.*Grok Build/i,'Cursor 更名 Grok Build','products'],
 [/ERNIE Unlimited SVG/i,'百度开源 ERNIE Unlimited SVG 图像转矢量工具','products'],
 [/Search History.*AI Training/i,'Google 调整搜索历史与 AI 训练设置','hot']
];
const additions=[...Object.values(modelChannels).flat(),...tldr,...aibase].flatMap(item=>{const h=headings.find(([r])=>r.test(item.title));return [{...item,title:h?h[1]:item.title,track:item.track||(h?h[2]:classifyHeadline(item.title))}];});
const all=[];
for(const [track,group]of Object.entries(base.tracks))for(const [i,item]of group.items.entries()) {
 const key=cleanUrl(item.originalUrl);const duplicate=key&&all.find(x=>cleanUrl(x.originalUrl)===key);
 if(duplicate){if(track==='models')duplicate.track='models';continue;}
 const audio=track==='models'&&/Seed Audio 1\.5/i.test(item.title)&&all.find(x=>x.track==='models'&&/Seed Audio 1\.5/i.test(x.title));
 if(audio){
  // The same release may be featured via a secondary tutorial and its official announcement.
  if(key&&new URL(key).hostname==='seed.bytedance.com')Object.assign(audio,{title:item.title,originalUrl:key,publishedAt:item.publishedAt});
  continue;
 }
 all.push({...item,sourceId:'aihot-updates',sourceRank:i+1,track,evidence:[{sourceId:'aihot-updates',url:item.canonicalUrl,rank:i+1}]});
}
for(const item of additions){
 // Require exact canonical URL or conservative event-key matches; no generic keyword merging.
 const event=/Step\s?5/i.test(item.title)?'step5':/Cursor|Grok Build/i.test(item.title)?'grok-build':null;
 const releaseKey=modelReleaseKey(item);
 const match=all.find(x=>(item.originalUrl&&cleanUrl(x.originalUrl)===cleanUrl(item.originalUrl))||(releaseKey&&modelReleaseKey(x)===releaseKey)||(event==='step5'&&/Step\s?5/i.test(x.title))||(event==='grok-build'&&/Cursor|Grok Build/i.test(x.title)));
 const ev={sourceId:item.sourceId,url:item.canonicalUrl,rank:item.sourceRank};
 if(match){
  match.evidence.push(ev);
  if(newsPolicy.modelChannels.some(s=>s.id===item.sourceId)){
   for(const k of ['title','sourceId','sourceName','canonicalUrl','publishedAt','dateLabel','timePrecision','releaseKind'])if(item[k]!==undefined)match[k]=item[k];
   match.track='models';
  }
  continue;
 }
 all.push({...item,evidence:[ev]});
}
// Verify only candidate original URLs. Unknown or blocked pages stay unlinked. No aggregate fallback.
const destinations={},checks={};
const urls=[...new Set(all.map(x=>primaryUrl(x.originalUrl)).filter(Boolean))];
for(let start=0;start<urls.length;start+=4)await Promise.all(urls.slice(start,start+4).map(async url=>{
 try{const {stdout}=await exec('curl',['-sSL','--compressed','--max-time','18','--max-redirs','4','--proto','=https','--proto-redir','=https','-w','\n__PROBE__%{http_code}\t%{url_effective}',url],{maxBuffer:8*1024*1024});
 const split=stdout.lastIndexOf('\n__PROBE__'),body=stdout.slice(0,split),[code,finalUrl]=stdout.slice(split+10).split('\t');
 const title=text(body.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]||'');
 const ok=Number(code)===200&&primaryUrl(finalUrl)&&title&&!/just a moment|access denied|not found|captcha|sign in to x|attention required/i.test(title);
 checks[url]={checkedAt:now,status:Number(code),finalUrl:cleanUrl(finalUrl),title:title.slice(0,220),verified:!!ok,publication:ok&&!isProjectHomepage(finalUrl)?originalPublication(body):null};
 }catch{checks[url]={checkedAt:now,verified:false};}
}));
for(const item of all){
 const url=primaryUrl(item.originalUrl),check=url&&checks[url];
 destinations[item.id]=check?.verified?check.finalUrl:null;item.destinationUrl=destinations[item.id];
 const trustedPublication=item.timePrecision?.startsWith('original_')?{publishedAt:item.publishedAt||null,dateLabel:item.dateLabel||null,timePrecision:item.timePrecision}:null;
 item.sourceReportedPublishedAt=item.publishedAt||null;item.aggregateLatestAt=item.latestAt||null;
 item.latestAt=null;item.publishedAt=null;
 if(check?.publication)Object.assign(item,check.publication);
 else if(trustedPublication)Object.assign(item,trustedPublication);
 else if(item.dateLabel){item.timePrecision='issue_day';}
 else {const reported=item.sourceReportedPublishedAt||item.aggregateLatestAt||item.discoveredAt;item.dateLabel=reported?new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(reported)):null;item.timePrecision='issue_day';}
 // A repo/model home page does not establish a new release; retain in the evidence pool only.
 item.isUndatedProject=!!url&&isProjectHomepage(url)&&!check?.publication;
}
const tracks={};
for(const [id,group]of Object.entries(base.tracks)){
 const pool=all.filter(x=>x.track===id&&!x.isUndatedProject);
 const items=id==='models'?selectModelReleases(pool,Date.parse(now),newsPolicy.itemsPerTrack,newsPolicy.modelsMaxAgeDays):selectRecent(pool,Date.parse(now),newsPolicy.itemsPerTrack,newsPolicy.newsMaxAgeHours);
 tracks[id]={...group,totalCount:all.filter(x=>x.track===id).length,items};
}
const board=newsOnly?null:buildPrimaryRankings(await read('config/ranking-primary-sources.json'),{eq,eqCheckedAt:evidence['eqbench-writing'].retrievedAt,prices:llm},now);
const output={
 'public/data/updates-curated.json':{...base,syncedAt:now,sourceId:'curated',sourceIds:['aihot-updates','tldr-ai','aibase-daily',...newsPolicy.modelChannels.map(s=>s.id)],tracks},
 'public/data/news-destinations.json':{version:1,updatedAt:now,destinations,checks},
 ...(!newsOnly?{'public/data/rankings-curated.json':board}:{}),
 'public/data/source-collection.json':{version:1,collectedAt:now,evidence,failures,counts:{tldr:tldr.length,aibase:aibase.length,eq:eq.length,swe:swe.length,modelChannels:Object.values(modelChannels).flat().length},records:{tldr,aibase,eq,swe,modelChannels},newsPool:all.map(({destinationUrl,...x})=>x)}
};
for(const [path,data]of Object.entries(output)){await writeFile(path+'.tmp',JSON.stringify(data)+'\n');await rename(path+'.tmp',path);}
console.log(JSON.stringify({counts:output['public/data/source-collection.json'].counts,displayed:Object.fromEntries(Object.entries(tracks).map(([k,v])=>[k,v.items.map(x=>({title:x.title,link:!!x.destinationUrl,sources:x.evidence.map(e=>e.sourceId)}))])),rankings:board?.tracks.map(t=>({id:t.id,top:t.items.slice(0,3).map(x=>x.name)})),verifiedUrls:Object.values(checks).filter(x=>x.verified).length},null,2));
