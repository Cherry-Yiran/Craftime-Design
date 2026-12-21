import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {buildDemo} from '../skills/craftime-figma-ui/scripts/build-demo.mjs';

const base = new URL('../skills/craftime-figma-ui/',import.meta.url);
const example = new URL('assets/demo-example.inc.html',base);
test('demo builder bundles the example and initializes the browser entry point', () => {
  const html = buildDemo(readFileSync(example,'utf8'));
  assert.ok(html.includes(readFileSync(new URL('assets/demo-material.css',base),'utf8')));
  assert.doesNotMatch(html, /<iframe|<(?:script|img|link) [^>]*(?:src|href)=/i);
  const scripts = Array.from(html.matchAll(/<script>(.*?)<\/script>/gs), m => new vm.Script(m[1]));
  const context = vm.createContext({window:{}});
  scripts[0].runInContext(context);
  assert.equal(typeof context.window.CraftimeDemo,'function');
  context.CraftimeDemo = config => { context.config = config };
  scripts[1].runInContext(context);
  assert.equal(context.config.key,'reader-example');
  assert.equal(typeof context.config.mount,'function');
});
test('demo builder preserves literal replacement sequences and rejects missing app code', () => {
  const input = '<script>CraftimeDemo({name:"$&$$"})</script>';
  assert.ok(buildDemo(input).includes(input));
  assert.throws(() => buildDemo('<p>empty</p>'));
});
test('demo CLI leaves an existing handoff untouched', t => {
  const dir = mkdtempSync(join(tmpdir(),'craftime-demo-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const output = join(dir,'demo.html');
  const build = () => spawnSync(process.execPath,[fileURLToPath(new URL('scripts/build-demo.mjs',base)),fileURLToPath(example),output]);
  assert.equal(build().status,0);
  assert.equal(readFileSync(output,'utf8'),buildDemo(readFileSync(example,'utf8')));
  writeFileSync(output,'existing');
  assert.notEqual(build().status,0);
  assert.equal(readFileSync(output,'utf8'),'existing');
});
