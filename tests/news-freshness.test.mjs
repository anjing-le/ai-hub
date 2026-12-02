import test from 'node:test';
import assert from 'node:assert/strict';
import {originalPublication,selectRecent,classifyHeadline} from '../scripts/lib/news-freshness.mjs';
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
