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

function shellContext() {
  const html = buildDemo(readFileSync(example,'utf8'));
  const script = html.match(/<script>(.*?)<\/script>/s)[1];
  const context = vm.createContext({window:{}});
  vm.runInContext(script,context);
  return context;
}

test('default language catalog provides all 9 V3.2 languages, resolves ?lang= subtags and defaults to English', () => {
  const ctx = shellContext();
  const catalog = ctx.languageCatalog();
  assert.deepEqual(Array.from(catalog.list, l => l.code), ['en','zh','nl','fr','de','es','it','ja','th']);
  assert.equal(catalog.defaultCode, 'en');
  assert.equal(catalog.resolve('th'), 'th');
  assert.equal(catalog.resolve('DE'), 'de');
  assert.equal(catalog.resolve('zh-CN'), 'zh');
  assert.equal(catalog.resolve('zh_Hans'), 'zh');
  assert.equal(catalog.resolve('ja-JP'), 'ja');
  assert.equal(catalog.resolve('unsupported'), 'en');
  assert.equal(catalog.resolve(''), 'en');
  assert.equal(catalog.resolve(null), 'en');
  const legacy = ctx.languageCatalog(['zh-CN','en'], 'zh-CN');
  assert.equal(legacy.resolve('zh'), 'zh-CN');
  assert.equal(legacy.resolve('en'), 'en');
  assert.throws(() => ctx.languageCatalog(['en','en']), /unique code/);
});

test('scenario catalog validates unique ids and falls back to the first scenario', () => {
  const ctx = shellContext();
  const catalog = ctx.scenarioCatalog([
    {id:'normal', label:'正常数据'},
    {id:'zero', label:'零值'},
    {id:'empty', label:'空数据'},
    {id:'error', label:'加载失败'}
  ]);
  assert.equal(catalog.resolve('empty'), 'empty');
  assert.equal(catalog.resolve('unknown'), 'normal');
  assert.throws(() => ctx.scenarioCatalog([{id:'dup',label:'A'},{id:'dup',label:'B'}]), /unique id/);
  assert.throws(() => ctx.scenarioCatalog([{id:'nolabel'}]), /label/);
});

test('example fragment ships V3.2 snake_case config, actions, null/0/[]/"" coverage and complete 9-language copy', () => {
  const src = readFileSync(example,'utf8');
  assert.ok(src.includes('数据与配置'));
  assert.ok(src.includes('业务操作'));
  const script = src.match(/<script>(.*?)<\/script>/s)[1];
  const ctx = vm.createContext({});
  ctx.CraftimeDemo = cfg => { ctx.config = cfg; };
  vm.runInContext(script + '; globalThis.__exported = {DEMO_CONFIG, I18N, BUSINESS_ACTIONS};', ctx);
  const {DEMO_CONFIG, I18N, BUSINESS_ACTIONS} = ctx.__exported;
  const snakeCase = /^[a-z][a-z0-9_]*$/;
  for (const key of Object.keys(DEMO_CONFIG)) assert.match(key, snakeCase, `Non-snake_case DEMO_CONFIG key: ${key}`);
  for (const [scen, obj] of Object.entries(DEMO_CONFIG.scenarios)) {
    for (const key of Object.keys(obj)) assert.match(key, snakeCase, `Non-snake_case scenario.${scen} key: ${key}`);
  }
  for (const key of Object.keys(BUSINESS_ACTIONS)) assert.match(key, snakeCase, `Non-snake_case BUSINESS_ACTIONS key: ${key}`);
  assert.deepEqual(Object.keys(DEMO_CONFIG.scenarios).sort(), ['empty','error','normal','zero']);
  assert.equal(DEMO_CONFIG.formal_share_url, '');
  assert.equal(DEMO_CONFIG.scenarios.zero.like_count, 0);
  assert.deepEqual(Array.from(DEMO_CONFIG.scenarios.zero.tags), []);
  assert.equal(DEMO_CONFIG.scenarios.empty.like_count, null);
  assert.ok(Object.keys(BUSINESS_ACTIONS).length >= 3);
  const langs = ['en','zh','nl','fr','de','es','it','ja','th'];
  assert.deepEqual(Object.keys(I18N), langs);
  const baseKeys = Object.keys(I18N.en).sort();
  for (const code of langs) {
    assert.deepEqual(Object.keys(I18N[code]).sort(), baseKeys, `Missing/extra keys in ${code}`);
    assert.notEqual(I18N[code].pageTitle, code === 'en' ? '' : I18N.en.pageTitle);
  }
  assert.deepEqual(Array.from(ctx.config.scenarios, s => s.id), ['normal','zero','empty','error']);
});

test('shell template reads ?lang= and preserves language when switching scenarios or states', () => {
  const html = buildDemo(readFileSync(example,'utf8'));
  assert.ok(html.includes("searchParams.get('lang')"));
  assert.ok(html.includes("searchParams.get('scenario')"));
  assert.ok(html.includes('id="preview-language-select"'));
  assert.ok(html.includes('id="preview-scenario"'));
  assert.ok(!html.includes('page.root.lang =') || html.match(/page\.root\.lang\s*=/g).length === 1);
});

test('App views disable Web :hover effects while retaining tactile :active press feedback', () => {
  const material = readFileSync(new URL('assets/demo-material.css',base),'utf8');
  assert.doesNotMatch(material, /:hover\b/, 'demo-material.css must not apply :hover rules');
  assert.match(material, /\[data-platform="ios"\].*\[data-platform="android"\].*:active/s);
  const exampleCss = readFileSync(example,'utf8').match(/<style>(.*?)<\/style>/s)[1];
  const hoverLines = exampleCss.split('\n').filter(line => /:hover\b/.test(line));
  assert.ok(hoverLines.length > 0, 'example should keep Web-scoped :hover rules');
  for (const line of hoverLines) {
    assert.match(line, /\[data-platform="web"\]/, `Unscoped :hover leaked to App: ${line}`);
  }
  assert.match(exampleCss, /\[data-platform="ios"\].*\[data-platform="android"\].*:active/s);
});
