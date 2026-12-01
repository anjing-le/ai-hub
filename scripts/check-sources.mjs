import { readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
const data = JSON.parse(await readFile('public/data/sources.json', 'utf8'));
assert.equal(data.version, 1);
const expected = ['news/reset', 'news/updates', 'news/rankings', 'library/prompts', 'library/skills', 'library/tools', 'library/opensource'];
assert.deepEqual(data.categories.map(c => c.id), expected, '来源栏目须与页面栏目一致');
const ids = new Set(data.sources.map(s => s.id));
assert.equal(ids.size, data.sources.length, '来源 ID 重复');
const states = new Set(['user_provided_pending', 'http_json_verified', 'http_feed_verified', 'http_page_verified', 'http_shell_only', 'web_read_verified', 'github_metadata_verified']);
for (const source of data.sources) {
  for (const key of ['id', 'name', 'category', 'publisherType', 'provides', 'limitations', 'reusePolicy']) assert.ok(source[key]?.trim(), `${source.id}: 缺少 ${key}`);
  for (const key of ['url', 'updateUrl']) {
    const url = new URL(source[key]);
    assert.equal(url.protocol, 'https:', `${source.id}: 仅接受 HTTPS 来源`);
    assert.ok(!url.username && !url.password, `${source.id}: 链接不可含凭据`);
  }
  assert.ok(expected.includes(source.category), `${source.id}: 未知栏目`);
  assert.ok(['api', 'rss', 'github', 'web'].includes(source.method), `${source.id}: 未知更新方式`);
  assert.ok(states.has(source.verification), `${source.id}: 未知核验状态`);
  assert.equal(typeof source.monitoringEnabled, 'boolean');
  if (data.status === 'registered_not_monitoring') assert.equal(source.monitoringEnabled, false, `${source.id}: 登记阶段不可宣称监控已启用`);
}
for (const category of data.categories) {
  assert.deepEqual(category.sourceIds, data.sources.filter(s => s.category === category.id).map(s => s.id), `${category.id}: 来源映射不一致`);
}
for (const path of data.evidenceFiles) await access(path);
try {
  const resetRaw = await readFile('public/data/reset.json', 'utf8');
  const resetData = JSON.parse(resetRaw);
  assert.ok([1, 2].includes(resetData.version), 'reset.json: 版本无效');
  assert.ok(!resetRaw.includes('"text"') && !resetRaw.includes('"translatedText"'), 'reset.json: 不得包含原文或译文引用字段');
  for (const key of ['codex', 'agy']) {
    assert.ok(resetData.products?.[key]?.sourceUrl?.startsWith('https://'), `reset.json: 缺少 ${key} 来源链接`);
  }
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}
try {
  const updatesRaw = await readFile('public/data/updates.json', 'utf8');
  const updatesData = JSON.parse(updatesRaw);
  assert.equal(updatesData.version, 1, 'updates.json: 版本无效');
  assert.ok(!updatesRaw.includes('"summary"') && !updatesRaw.includes('"reason"'), 'updates.json: 不得包含摘要或评语正文');
  assert.ok(updatesData.attribution?.url?.startsWith('https://'), 'updates.json: 缺少 attribution 链接');
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}
try {
  const rankingsRaw = await readFile('public/data/rankings.json', 'utf8');
  const rankingsData = JSON.parse(rankingsRaw);
  assert.equal(rankingsData.version, 1, 'rankings.json: 版本无效');
  assert.ok(rankingsData.attribution?.url?.startsWith('https://'), 'rankings.json: 缺少 attribution 链接');
  assert.equal(rankingsData.tracks?.length, 3, 'rankings.json: 须包含 3 个实战赛道');
} catch (err) {
  if (err?.code !== 'ENOENT') throw err;
}
console.log(`Source registry valid: ${ids.size} sources / ${data.categories.length} categories`);
try {
  const board = JSON.parse(await readFile('public/data/rankings-llmstats.json','utf8'));
  assert.equal(board.version,1);
  assert.equal(board.sourceId,'llmstats');
  assert.deepEqual(board.tracks.map(t=>t.id),['coding','assistant','writing','image','video']);
  for (const track of board.tracks) {
    assert.ok(track.items.length>0&&track.items.length<=8);
    assert.equal(new Set(track.items.map(i=>i.modelId)).size,track.items.length);
    assert.ok(track.items.every(i=>i.destinationUrl===null),'真实榜单条目当前不得外跳');
  }
} catch(err) {if(err?.code!=='ENOENT')throw err;}

const { primaryUrl } = await import('./lib/curation.mjs');
try {
  const curated = JSON.parse(await readFile('public/data/updates-curated.json','utf8'));
  const destinations = JSON.parse(await readFile('public/data/news-destinations.json','utf8'));
  assert.deepEqual(Object.keys(curated.tracks),['hot','models','products']);
  const seen=new Set();
  for(const track of Object.values(curated.tracks))for(const item of track.items){
    assert.ok(!seen.has(item.id),'综合资讯不可重复ID');seen.add(item.id);
    assert.ok(item.title&&item.evidence?.length);
    assert.equal(item.destinationUrl,destinations.destinations[item.id]);
    if(item.destinationUrl){assert.equal(primaryUrl(item.destinationUrl),item.destinationUrl);assert.ok(Object.values(destinations.checks).some(c=>c.verified&&c.finalUrl===item.destinationUrl));}
    if(item.timePrecision==='issue_day')assert.equal(item.publishedAt,null,'刊载日不可伪造精确时间');
  }
  const rankings=JSON.parse(await readFile('public/data/rankings-curated.json','utf8'));
  assert.deepEqual(rankings.tracks.map(t=>t.id),['coding','assistant','writing','image','video']);
  for(const track of rankings.tracks){assert.ok(track.items.length>0&&track.items.length<=8);for(const item of track.items){assert.ok(!('score'in item));assert.equal(item.destinationUrl,null);assert.ok(item.evidence?.length);}}
}catch(err){if(err?.code!=='ENOENT')throw err;}
