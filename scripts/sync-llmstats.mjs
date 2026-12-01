import {writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {parseGeneral,parseCoding,parseMedia,parseWriting} from './lib/llmstats.mjs';
const base='https://llm-stats.com';
const paths={assistant:'/leaderboards/llm-leaderboard',coding:'/leaderboards/best-ai-for-coding',writing:'/research/best-ai-for-writing/evidence.json',image:'/leaderboards/best-ai-for-image-generation',video:'/leaderboards/best-ai-for-video-creation'};
const bodies={},evidence={};
for(const [id,path]of Object.entries(paths)) {
 const url=base+path;
 const r=await fetch(url,{headers:{Accept:id==='writing'?'application/json':'text/html','User-Agent':'ai-hub-source-sync/1.0 (+https://ai-hub.anjing.cc)'},redirect:'error',signal:AbortSignal.timeout(25000)});
 if(!r.ok)throw Error(`LLM Stats ${id}: HTTP ${r.status}; previous snapshot retained`);
 const content=await r.text();bodies[id]=content;evidence[id]={url,sha256:createHash('sha256').update(content).digest('hex'),retrievedAt:new Date().toISOString()};
}
const assistant=parseGeneral(bodies.assistant);
const groups={coding:parseCoding(bodies.coding,assistant),assistant,writing:parseWriting(JSON.parse(bodies.writing)),image:parseMedia(bodies.image),video:parseMedia(bodies.video)};
for(const [id,items]of Object.entries(groups)){assert.ok(items.length&&items.length<=8,`${id}: invalid row count`);assert.equal(new Set(items.map(i=>i.modelId)).size,items.length,`${id}: duplicate models`);}
const data={version:1,dataMode:'source_reference',sourceId:'llmstats',syncedAt:new Date().toISOString(),displayTimeZone:'Asia/Shanghai',attribution:{name:'LLM Stats',url:base},reuseAuthorization:'User states authorship of the source project and authorizes reuse without visible attribution, 2026-12-01',evidence,limitations:['Single-source reference order, not a multi-source consensus','Use ranking tables/structured records, never editorial capsules','Writing data reports source verification flags; not independently reproduced by this portal','Media lists expose only available topModels; do not pad extra ranks'],tracks:Object.entries(groups).map(([id,items])=>({id,name:{coding:'编程开发',assistant:'通用助理',writing:'写作',image:'生图',video:'生视频'}[id],sourceId:'llmstats',sourceUrl:base+paths[id],items:items.map(item=>({...item,destinationUrl:null}))}))};
const target='public/data/rankings-llmstats.json';
await writeFile(target+'.tmp',JSON.stringify(data)+'\n');await rename(target+'.tmp',target);
for(const t of data.tracks)console.log(`${t.name}: ${t.items.length} records; first: ${t.items[0].name}`);
