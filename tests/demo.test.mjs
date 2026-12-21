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

function catalogFor(states) {
  const html = buildDemo(readFileSync(example,'utf8'));
  const script = html.match(/<script>(.*?)<\/script>/s)[1];
  const context = vm.createContext({window:{}});
  vm.runInContext(script,context);
  return context.stateCatalog(states);
}
test('directory keeps platform order, cycles on the applicable states and searches metadata', () => {
  const states = [
    {id:'a',label:'列表'},
    {id:'b',label:'展开',tag:'菜单',keywords:'popover',platforms:['ios']},
    {id:'c',label:'保存',group:'笔记'}
  ];
  const catalog = catalogFor(states);
  const web = catalog.forPlatform('web');
  assert.deepEqual(web.map(s=>s.id),['a','c']);
  assert.equal(catalog.step(web,'a',-1).id,'c');
  assert.equal(catalog.step(web,'c',1).id,'a');
  assert.equal(catalog.step(catalog.forPlatform('ios'),'a',1).id,'b');
  assert.equal(catalog.matches(states[1],' PoPOveR '),true);
  assert.equal(catalog.matches(states[1],'菜单'),true);
  assert.equal(catalog.matches(states[2],'笔记'),true);
  assert.equal(catalog.matches(states[0],'笔记'),false);
});
test('state directory rejects ambiguous or unnamed destinations', () => {
  const item = {id:'same',label:'阅读'};
  assert.throws(()=>catalogFor([item,item]),/unique id/);
  assert.throws(()=>catalogFor([{id:'unnamed'}]),/label/);
});
