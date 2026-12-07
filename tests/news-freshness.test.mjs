import test from 'node:test';
import assert from 'node:assert/strict';
import {originalPublication,selectRecent,classifyHeadline,selectModelReleases} from '../scripts/lib/news-freshness.mjs';
import {parseModelChannel,modelReleaseKey,isProjectHomepage} from '../scripts/lib/model-channels.mjs';
test('publication parser separates original timestamp, calendar day and unknown',()=>{
 assert.equal(originalPublication('<meta property="article:published_time" content="2026-12-01T01:04:14Z">').publishedAt,'2026-12-01T01:04:14.000Z');
 assert.deepEqual(originalPublication('<script>{"datePublished":"2026-11-30"}</script>'),{publishedAt:null,dateLabel:'2026-11-30',timePrecision:'original_day'});
 assert.equal(originalPublication('<h1>Older project</h1>'),null);
 assert.equal(originalPublication('<script>{"datePublished":"2026-11-30T00:00:00Z"}</script>').timePrecision,'original_day');
});
test('freshness uses original publication, not new signals, and does not fill old items',()=>{
 const out=selectRecent([{id:'old',publishedAt:'2026-11-20T00:00:00Z',latestAt:'2026-12-01T10:00:00Z',timePrecision:'original_instant'}, {id:'fresh',publishedAt:'2026-12-01T10:00:00Z',timePrecision:'original_instant'},{id:'collected',dateLabel:'2026-12-01',timePrecision:'issue_day'},{id:'unknown',latestAt:'2026-12-01T10:00:00Z'}],Date.parse('2026-12-01T12:00:00Z'));
 assert.deepEqual(out.map(x=>x.id),['fresh','collected']);
});
test('new unseen headlines can be categorized without adding a historic keyword override',()=>{
 assert.equal(classifyHeadline('NewCo launches a new reasoning model'),'models');
 assert.equal(classifyHeadline('A new SDK for building your workflow'),'products');
 assert.equal(classifyHeadline('Policy debate continues'),'hot');
});

test('visible publication date comes from article header rather than navigation or recommended stories',()=>{
 const html='<nav>January 1, 2027</nav><h1>New research</h1><p>December 1, 2026</p><article>Body</article>';
 assert.equal(originalPublication(html).dateLabel,'2026-12-01');
 assert.equal(originalPublication('<nav>December 1, 2026</nav><h1>Undated post</h1><p>No publication date</p>'),null);
});
test('model announcements remain visible after 48h without changing their real date or widening other news',()=>{
 const now=Date.parse('2026-12-07T07:00:00Z');
 const model={id:'m4',title:'MiniMax 发布 M4',publishedAt:'2026-12-04T12:00:00Z',timePrecision:'original_instant'};
 const old={...model,id:'old',publishedAt:'2026-11-01T00:00:00Z'};
 const unknown={id:'unknown',title:'Undated model',latestAt:new Date(now).toISOString()};
 assert.equal(selectRecent([model],now).length,0);
 const result=selectModelReleases([old,unknown,model],now);
 assert.deepEqual(result.map(x=>x.id),['m4']);assert.equal(result[0].publishedAt,model.publishedAt);
 const availability={...model,id:'gateway',releaseKind:'provider_availability',publishedAt:'2026-12-07T00:00:00Z'};
 assert.equal(selectModelReleases([availability,model],now,1)[0].id,'m4');
});
test('model channels collect dated metadata, distinguish availability, and do not treat Atom updated as publication',()=>{
 const mm={id:'minimax-releases',name:'MiniMax',format:'minimax-index'};
 const rows=parseModelChannel('<a href="https://www.minimax.io/blog/m4"><article><time>Dec 04, 2026</time><h2>MiniMax M4: The Intelligence Frontier</h2><p>Do not copy this report.</p></article></a>',mm);
 assert.equal(rows[0].dateLabel,'2026-12-04');assert.equal(rows[0].publishedAt,null);assert.ok(!JSON.stringify(rows).includes('Do not copy'));
 const rss=parseModelChannel('<rss><channel><item><title><![CDATA[Welcome Qwen 4: model launch]]></title><link>https://huggingface.co/blog/qwen4</link><pubDate>Fri, 04 Dec 2026 00:00:00 GMT</pubDate></item><item><title>New benchmark evaluation</title><link>https://huggingface.co/blog/test</link><pubDate>Fri, 04 Dec 2026 00:00:00 GMT</pubDate></item></channel></rss>',{id:'hf',name:'HF',format:'rss'});
 assert.equal(rss.length,1);assert.equal(rss[0].timePrecision,'original_instant');
 const atom=parseModelChannel('<feed><entry><title>MiniMax M4 now available on AI Gateway</title><link href="https://vercel.com/changelog/minimax-m4"/><updated>2026-12-03T00:00:00Z</updated></entry></feed>',{id:'vercel',name:'Vercel',format:'atom'});
 assert.equal(atom[0].releaseKind,'provider_availability');assert.equal(atom[0].publishedAt,null);assert.equal(atom[0].feedUpdatedAt,'2026-12-03T00:00:00Z');
 assert.throws(()=>parseModelChannel('<html>Unavailable</html>',mm));
});
test('dated Hugging Face blog announcements are not repository homepages; matching release evidence can merge without mixing versions or availability',()=>{
 assert.equal(isProjectHomepage('https://huggingface.co/blog/qwen4'),false);
 assert.equal(isProjectHomepage('https://huggingface.co/blog/allenai/molmo3'),false);
 assert.equal(isProjectHomepage('https://huggingface.co/org/model'),true);
 assert.equal(isProjectHomepage('https://github.com/org/model'),true);
 assert.equal(modelReleaseKey({title:'MiniMax 发布 M4模型'}),modelReleaseKey({title:'MiniMax M4: New model'}));
 assert.notEqual(modelReleaseKey({title:'MiniMax M3.1 Flash'}),modelReleaseKey({title:'MiniMax M3.1 Pro'}));
 assert.equal(modelReleaseKey({title:'评测 MiniMax M4'}),null);
 assert.equal(modelReleaseKey({title:'MiniMax M4',releaseKind:'provider_availability'}),null);
});
