import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, cpSync, writeFileSync, readFileSync, rmSync, appendFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {verify} from '../scripts/check-spec-sync.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const refs = 'skills/craftime-figma-ui/references/';
const read = file => readFileSync(join(root, file), 'utf8');

test('shared skill inventory, release metadata and panel match the lock', () => {
  const {files} = verify(root);
  for (const file of ['color-semantics.json', 'typography-roles.json', 'component-usage.json', 'nested-corners.json']) {
    assert.ok(files[refs + file]);
  }
  assert.ok(!Object.keys(files).some(path => path.endsWith('.png')));
});

test('both design and review route to substantive color and typography guidance', () => {
  for (const [file, keywords] of [['color-principles.md',['60-30-10','4.5:1','不新增 Pressed']],
    ['typography-principles.md',['45–75','Tabular figures','视觉对齐']]]) {
    for (const keyword of ['不覆盖', ...keywords]) assert.ok(read(refs + file).includes(keyword));
    for (const skill of ['craftime-figma-ui','craftime-review']) {
      assert.ok(read('skills/' + skill + '/SKILL.md').includes('references/' + file + ')'));
    }
  }
});

test('same-version edits, missing files, extra rules and separately regenerated locks fail', t => {
  const peer = mkdtempSync(join(tmpdir(), 'craftime-sync-'));
  t.after(() => rmSync(peer, {recursive:true, force:true}));
  for (const path of ['plugin.json','.codex-plugin','.claude-plugin','gemini-extension.json',
    'assets/craftime-panel.html','skills','server/index.mjs','CRAFTIME.md','spec-lock.json']) {
    cpSync(join(root,path),join(peer,path),{recursive:true});
  }
  const entry = refs + 'color-principles.md';
  const target = join(peer,entry);
  const lock = verify(root,peer);
  const extra = join(peer,refs,'new-rule.md');
  writeFileSync(extra,'new');
  assert.throws(() => verify(root,peer),/new-rule\.md/);
  rmSync(extra);
  rmSync(target);
  assert.throws(() => verify(root,peer),/color-principles\.md/);
  cpSync(join(root,entry),target);
  appendFileSync(target,'\nchange\n');
  assert.throws(() => verify(root,peer),/Stale spec lock/);
  lock.files[entry] = createHash('sha256').update(readFileSync(target)).digest('hex');
  writeFileSync(join(peer,'spec-lock.json'), JSON.stringify(lock));
  assert.throws(() => verify(root,peer),/Rule differences between packages/);
});
