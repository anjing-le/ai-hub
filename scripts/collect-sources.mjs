import { readFile,writeFile,mkdir,rename } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { text,cleanUrl,primaryUrl,parseTldr,parseAibase,parseEq,parseSwe,combineRanks } from './lib/curation.mjs';
const exec=promisify(execFile),now=new Date().toISOString();
const read=async p=>JSON.parse(await readFile(p,'utf8'));
async function fetchPage(url){const {stdout}=await exec('curl',['-fsSL','--compressed','--max-time','30','--max-redirs','4','--proto','=https','--proto-redir','=https',url],{maxBuffer:24*1024*1024});return stdout;}
const evidence={};
async function get(id,url){const body=await fetchPage(url);evidence[id]={url,retrievedAt:now,sha256:createHash('sha256').update(body).digest('hex')};return body;}
const [archive,aibaseList,eqJs,sweRaw]=await Promise.all([
 get('tldr-archive','https://tldr.tech/ai/archives'),get('aibase-list','https://news.aibase.com/daily'),
 get('eqbench-writing','https://raw.githubusercontent.com/EQ-bench/EQ-bench-site/main/creative_writing.js'),get('swebench','https://raw.githubusercontent.com/swe-bench/swe-bench.github.io/master/data/leaderboards.json')]);
const issueDates=[...archive.matchAll(/href="(?:https:\/\/tldr.tech)?(\/ai\/\d{4}-\d{2}-\d{2})"/g)].map(x=>x[1]).sort().reverse();
if(!issueDates.length)throw Error('TLDR: no archive issues');
const tldrUrl='https://tldr.tech'+issueDates[0];
const aiPath=aibaseList.match(/href="(?:https:\/\/news.aibase.com)?(\/daily\/\d+)"/);if(!aiPath)throw Error('AIBase: no issues');
const aibaseUrl='https://news.aibase.com'+aiPath[1];
const [tldrHtml,aibaseHtml]=await Promise.all([get('tldr-ai',tldrUrl),get('aibase-daily',aibaseUrl)]);
const tldr=parseTldr(tldrHtml,tldrUrl),aibase=parseAibase(aibaseHtml,aibaseUrl),eq=parseEq(eqJs),swe=parseSwe(JSON.parse(sweRaw));
if(tldr.length<3||aibase.length<3||eq.length<3||swe.length<3)throw Error('Source collection incomplete');
const base=await read('public/data/updates.json');const llm=await read('public/data/rankings-llmstats.json');const aihot=await read('public/data/rankings.json');
// Editorial metadata only. Chinese headings are our own concise descriptions, keyed by the observed event.
const headings=[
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
const additions=[...tldr,...aibase].flatMap(item=>{const h=headings.find(([r])=>r.test(item.title));return h?[{...item,title:h[1],track:h[2]}]:[];});
const all=[];
for(const [track,group]of Object.entries(base.tracks))for(const [i,item]of group.items.entries()) {
 const key=cleanUrl(item.originalUrl);if(key&&all.some(x=>cleanUrl(x.originalUrl)===key))continue;
 const audio=track==='models'&&/Seed Audio 1\.5/i.test(item.title)&&all.find(x=>x.track==='models'&&/Seed Audio 1\.5/i.test(x.title));
 if(audio){
  // The same release may be featured via a secondary tutorial and its official announcement.
  if(new URL(key).hostname==='seed.bytedance.com')Object.assign(audio,{title:item.title,originalUrl:key,publishedAt:item.publishedAt});
  continue;
 }
 all.push({...item,sourceId:'aihot-updates',sourceRank:i+1,track,evidence:[{sourceId:'aihot-updates',url:item.canonicalUrl,rank:i+1}]});
}
for(const item of additions){
 // Require exact canonical URL or conservative event-key matches; no generic keyword merging.
 const event=/Step\s?5/i.test(item.title)?'step5':/Cursor|Grok Build/i.test(item.title)?'grok-build':null;
 const match=all.find(x=>(item.originalUrl&&cleanUrl(x.originalUrl)===cleanUrl(item.originalUrl))||(event==='step5'&&/Step\s?5/i.test(x.title))||(event==='grok-build'&&/Cursor|Grok Build/i.test(x.title)));
 const ev={sourceId:item.sourceId,url:item.canonicalUrl,rank:item.sourceRank};
 if(match){match.evidence.push(ev);continue;}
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
 checks[url]={checkedAt:now,status:Number(code),finalUrl:cleanUrl(finalUrl),title:title.slice(0,220),verified:!!ok};
 }catch{checks[url]={checkedAt:now,verified:false};}
}));
for(const item of all){const url=primaryUrl(item.originalUrl);destinations[item.id]=url&&checks[url]?.verified?checks[url].finalUrl:null;item.destinationUrl=destinations[item.id];}
const tracks={};
for(const [id,group]of Object.entries(base.tracks)){
 const ranked=all.filter(x=>x.track===id).map(x=>({...x,editorialWeight:x.evidence.reduce((v,e)=>v+1/(10+e.rank),0)})).sort((a,b)=>{
  const ad=a.latestAt||a.publishedAt||a.dateLabel,bd=b.latestAt||b.publishedAt||b.dateLabel;
  const ageA=Math.max(0,(Date.now()-Date.parse(ad))/86400000),ageB=Math.max(0,(Date.now()-Date.parse(bd))/86400000);
  return ((b.editorialWeight*(b.timePrecision==='issue_day'?.55:1))/(1+ageB/3))-((a.editorialWeight*(a.timePrecision==='issue_day'?.55:1))/(1+ageA/3));
 });
 // Reserve one slot for each additional source with relevant items; avoid a single feed monopolising the view.
 const selected=ranked.slice(0,6);
 for(const sourceId of ['tldr-ai','aibase-daily']) {
  if(selected.some(x=>x.evidence.some(e=>e.sourceId===sourceId)))continue;
  const candidate=ranked.find(x=>x.evidence.some(e=>e.sourceId===sourceId));
  if(candidate) { if(selected.length<6)selected.push(candidate);else {const at=selected.findLastIndex(x=>x.evidence.every(e=>e.sourceId==='aihot-updates'));if(at>=0)selected[at]=candidate;} }
 }
 const items=selected.map(({editorialWeight,track,...x})=>x);
 tracks[id]={...group,totalCount:all.filter(x=>x.track===id).length,items};
}
const board={version:1,dataMode:'rank_position_reference',syncedAt:now,displayTimeZone:'Asia/Shanghai',method:'Weighted reciprocal source rank; not benchmark scores or independently measured quality',limitations:['SWE-bench mini-SWE-agent reference uses varying model configurations; low weight 0.25, configuration retained.','Writing benchmarks measure different writing tasks; blended positions are editorial reference, not a benchmark score.','No fuzzy version matching; prices unavailable in a source remain null.'],tracks:llm.tracks.map(t=>{
 const lists=[{items:t.items,sourceId:'llmstats',weight:1}];
 if(t.id==='coding'){lists.push({items:aihot.tracks.find(x=>x.id==='coding').items,sourceId:'aihot-leaderboard',weight:1},{items:swe,sourceId:'swebench',weight:.25});}
 if(t.id==='assistant')lists.push({items:aihot.tracks.find(x=>x.id==='professional').items,sourceId:'aihot-leaderboard',weight:.65});
 if(t.id==='writing')lists.push({items:eq,sourceId:'eqbench-writing',weight:1});
 return {...t,sourceId:'combined-reference',items:combineRanks(lists)};
})};
const output={
 'public/data/updates-curated.json':{...base,syncedAt:now,sourceId:'curated',sourceIds:['aihot-updates','tldr-ai','aibase-daily'],tracks},
 'public/data/news-destinations.json':{version:1,updatedAt:now,destinations,checks},
 'public/data/rankings-curated.json':board,
 'public/data/source-collection.json':{version:1,collectedAt:now,evidence,counts:{tldr:tldr.length,aibase:aibase.length,eq:eq.length,swe:swe.length},records:{tldr,aibase,eq,swe},newsPool:all.map(({destinationUrl,...x})=>x)}
};
for(const [path,data]of Object.entries(output)){await writeFile(path+'.tmp',JSON.stringify(data)+'\n');await rename(path+'.tmp',path);}
console.log(JSON.stringify({counts:output['public/data/source-collection.json'].counts,displayed:Object.fromEntries(Object.entries(tracks).map(([k,v])=>[k,v.items.map(x=>({title:x.title,link:!!x.destinationUrl,sources:x.evidence.map(e=>e.sourceId)}))])),rankings:board.tracks.map(t=>({id:t.id,top:t.items.slice(0,3).map(x=>x.name)})),verifiedUrls:Object.values(checks).filter(x=>x.verified).length},null,2));
