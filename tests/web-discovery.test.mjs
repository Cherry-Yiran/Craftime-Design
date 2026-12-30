import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');
const ui = 'skills/craftime-figma-ui/';
const refs = ui + 'references/';
const guide = read(refs + 'web-discovery.md');
const index = read(refs + 'web-pages.md');
const entries = index.split('## 只见过入口')[0].split('\n').filter(line => line.startsWith('| ')).slice(2)
  .map(line => line.split('|').slice(1, -1).map(s => s.trim()));
const find = name => entries.find(row => row[0].includes(name));
test('design, demo, fallback and scoped review share one Web workflow', () => {
  for (const file of [ui+'SKILL.md', refs+'requirement-demo.md', 'CRAFTIME.md','skills/craftime-review/SKILL.md']) {
    assert.match(read(file), /web-discovery\.md\)/);
  }
  assert.match(read('skills/craftime-review/SKILL.md'), /仅检查指定画板.*不自动查 BI/);
  assert.match(guide, /web-pages\.md/);
  assert.ok(entries.length >= 12);
  assert.ok(entries.every(row => row.length === 4 && row.every(Boolean)));
  assert.equal(new Set(entries.map(row => row[0])).size, entries.length);
});
test('same-name results and stale filters are disambiguated by visible panels', () => {
  const done = entries.filter(row => row[0].includes('已完成'));
  assert.equal(done.length, 2);
  assert.match(find('已完成日志')[3], /二级.*已完成的建造日志/);
  assert.match(find('已完成作品')[3], /一级.*已完成的作品/);
  assert.match(find('心愿单')[3], /心愿单.*journal_status=completed.*保留/);
  assert.match(guide, /选中项和可见面板/);
});
test('overlay, section and loading state are explicitly distinguished', () => {
  assert.match(find('媒体预览')[3], /关闭帖子预览/);
  assert.match(find('独立详情')[3], /排除媒体预览/);
  assert.match(find('项目首页')[3], /区块/);
  assert.match(index, /登录态和目标内容稳定/);
  assert.doesNotMatch(index, /\/users\/\d+|\/posts\/[^\s]*\d{5}|@\w+\./);
});
test('risk tiers do not grant writes or reinterpret missing data', () => {
  for (const tag of ['轻量','标准','深度','支付、删除、权限','全量状态汇总','反馈按记录去重','缺失不记为零','等长时间窗']) assert.ok(guide.includes(tag),tag);
  const examples = guide.split('```sh\n')[1].split('```')[0].trim().split('\n');
  for (const example of examples) assert.match(example, /^craftime (discover bi|bi datasets --json|docs search --query "[^"]+" --json)$/);
});
