import test from 'node:test';
import assert from 'node:assert/strict';
import {primaryUrl,parseTldr,parseAibase,parseAibaseIndex,parseEq,parseSwe,combineRanks} from '../scripts/lib/curation.mjs';
test('destinations reject aggregators and unsafe URLs, strip tracking only',()=>{
 for(const s of ['https://aihot.news/story/1','https://news.aibase.com/news/1','https://tldr.tech/ai/1','javascript:alert(1)','https://u:p@example.com'])assert.equal(primaryUrl(s),null);
 assert.equal(primaryUrl('https://github.com/org/repo?utm_source=tldr&tab=readme'), 'https://github.com/org/repo?tab=readme');
});
test('TLDR extracts headline originals, excludes sponsors and does not invent publication time',()=>{
 const items=parseTldr('<article><a href="https://github.com/a/b?utm_source=tldr"><h3>Tool (GitHub Repo)</h3></a><div>Full article</div></article><article><a href="https://ad.com"><h3>Ad (Sponsor)</h3></a></article>','https://tldr.tech/ai/2026-12-01');
 assert.equal(items.length,1);assert.equal(items[0].publishedAt,null);assert.equal(items[0].title,'Tool');assert.ok(!JSON.stringify(items).includes('Full article'));
});
test('AIBase extracts dated headlines only without inventing original destinations',()=>{
 const arr=[{summary:1,createTime:2,title:3},'<p><strong>1. A story</strong></p><p>Body</p>','2026-12-01 10:00:00','daily'];
 const items=parseAibase(`<script id="__NUXT_DATA__">${JSON.stringify(arr)}</script>`,'https://news.aibase.com/daily/1');
 assert.equal(items[0].originalUrl,null);assert.equal(items[0].dateLabel,'2026-12-01');assert.equal(items[0].publishedAt,null);
});
test('AIBase migrated public index preserves issue dates and never fabricates originals or freshness',()=>{
 const data=[{oid:1,timestamp:2,title:3},'42','2026-12-04 16:13:30','AI日报：Model A；Tool B',{oid:5,timestamp:6,title:7},'41','2026-12-03 16:00:00','AI日报：Older'];
 const result=parseAibaseIndex(`<script id="__NUXT_DATA__">${JSON.stringify(data)}</script>`);
 assert.equal(result.url,'https://news.aibase.com/zh/daily/42');
 assert.deepEqual(result.items.map(x=>x.title),['Model A','Tool B']);
 assert.ok(result.items.every(x=>x.dateLabel==='2026-12-04'&&x.originalUrl===null&&x.publishedAt===null&&x.collectionMode==='issue_title_only'));
 assert.throws(()=>parseAibaseIndex('<html>Unable to load</html>'));
});
test('rank reference combines positions, keeps evidence and never emits source scores',()=>{
 const result=combineRanks([{sourceId:'a',weight:1,items:[{name:'GPT-6',rank:1,score:99},{name:'B',rank:2}]},{sourceId:'b',weight:1,items:[{name:'gpt 6',rank:2,sourceMetric:90}]}]);
 assert.equal(result.length,2);assert.equal(result[0].evidence.length,2);assert.equal(result[0].destinationUrl,null);assert.ok(!('score'in result[0]));assert.ok(!('weightSum'in result[0]));
});
test('SWE reference excludes agent systems and warnings; EQ parses CSV without executing remote JS',()=>{
 const out=parseSwe({leaderboards:[{name:'Verified',results:[{name:'AgentX',agent:'other',resolved:99},{name:'A high',model_display:'A',agent:'mini-SWE-agent',resolved:80},{name:'A low',model_display:'A',agent:'mini-SWE-agent',resolved:70},{name:'B',agent:'mini-SWE-agent',resolved:90,warning:'invalid'}]}]});
 assert.equal(out.length,1);assert.equal(out[0].configuration,'A high');
 assert.equal(parseEq('let leaderboardDataCreativeWritingV3 = `\nmodel_name,elo_score\nB,100\n*A,200\n`;')[0].name,'A');
});
