import { readFile, access } from 'node:fs/promises';
import assert from 'node:assert/strict';
const data = JSON.parse(await readFile('public/data/sources.json', 'utf8'));
assert.equal(data.version, 1);
const expected = ['news/reset', 'news/updates', 'news/rankings', 'library/prompts', 'library/skills', 'library/tools', 'library/opensource'];
assert.deepEqual(data.categories.map(c => c.id), expected, '来源栏目须与页面栏目一致');
const ids = new Set(data.sources.map(s => s.id));
assert.equal(ids.size, data.sources.length, '来源 ID 重复');
const states = new Set(['http_json_verified', 'http_feed_verified', 'http_page_verified', 'http_shell_only', 'web_read_verified', 'github_metadata_verified']);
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
  assert.ok(category.sourceIds.length > 0, `${category.id}: 未登记来源`);
  assert.deepEqual(category.sourceIds, data.sources.filter(s => s.category === category.id).map(s => s.id), `${category.id}: 来源映射不一致`);
}
for (const path of data.evidenceFiles) await access(path);
console.log(`Source registry valid: ${ids.size} sources / ${data.categories.length} categories`);
