import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { checkDesignReadback } from '../skills/craftime-figma-ui/scripts/check-design-readback.mjs';

const rules = JSON.parse(await readFile(new URL('../skills/craftime-figma-ui/references/component-usage.json', import.meta.url)));
const primary = {fill:'#ff6c00', text:'#ffffff'};
const light = {surface:'#ffffff', fill:'#f6f6f6', text:'#0c1014'};
const darkCheck = {fill:'#24282B',mark:'#fffFFF',text:'#0C1014'};
const orangeCheck = {fill:'#ff6c00',mark:'#FFFFFF'};

function sample(rule, actual, overrides={}) {
  const id=overrides.id ?? '1:2';
  return {id, rule, actual, state:'default', module:'posting', platform:'web', purpose:'synthetic '+rule, groupId:'editor',
    evidence:{nodeId:id,fileKey:'fixture',readAt:'2026-12-15T00:00:00Z'},
    screenshot:{reference:'synthetic test only',reviewed:true}, ...overrides};
}
function report(...records) {
  const categories=Object.fromEntries(['texts','icons','instances','protectedRegions','controlForegrounds'].map(k=>[k,{inScope:false,reason:'isolated fixture'}]));
  categories.componentUsage={inScope:true};
  return checkDesignReadback({scope:{targetFileKey:'fixture',targetNodeId:'1:1',readAt:'2026-12-15',categories},componentUsage:records});
}
test('every declared style resolves and is usable in its declared scope',()=>{
  for(const [module,key] of [['another','general'],['posting','posting']]) {
    for(const [rule,spec] of Object.entries(rules[key])) {
      for(const [state,style] of Object.entries(spec.states)) {
        assert.ok(Object.keys(rules.styles[style]).length);
        const result=report(sample(rule,rules.styles[style],{module,state,platform:spec.platform??'web'}));
        assert.equal(result.status,'通过',rule+' '+state);
      }
    }
  }
});
test('saving a draft and saving on exit have distinct roles',()=>{
  const draft=sample('saveDraft',light);
  const save=sample('exitSave',primary,{groupId:'exit',id:'1:4'});
  assert.equal(report(draft,sample('publish',primary,{id:'1:3'}),save).status,'通过');
  assert.equal(report({...draft,actual:primary}).status,'有偏差');
  assert.equal(report({...save,actual:light}).status,'有偏差');
});
test('duplicate primary actions are detected only in the same visible group',()=>{
  const a=sample('publish',primary);
  const b=sample('confirm',primary,{id:'1:3'});
  assert.equal(report(a,b).issues[0].property,'componentUsage.primaryGroup');
  assert.equal(report(a,{...b,groupId:'sheet'}).status,'通过');
  assert.equal(report(a,{...b,platform:'app'}).status,'通过');
  assert.equal(report(a,{...a,state:'hover'}).status,'通过');
  assert.equal(report(sample('saveDraft',light)).status,'通过');
});
test('inline tool addition remains weaker than committing the tool list',()=>{
  const add=sample('addTool',{fill:'#F6F6F6',text:'#3D4043'});
  assert.equal(report(add,sample('saveTools',primary,{id:'1:3'})).status,'通过');
  assert.equal(report({...add,actual:primary}).status,'有偏差');
});
test('preview contrast depends on actual parent surface',()=>{
  const preview=sample('pcPreview',{surface:'#f6f6f6',fill:'#fffFFF',text:'#0C1014'});
  assert.equal(report(preview).status,'通过');
  assert.equal(report({...preview,actual:{...preview.actual,fill:'#F6F6F6'}}).status,'有偏差');
  assert.equal(report(sample('appPreview',light,{platform:'app'})).status,'通过');
});
test('all posting privacy options and people keep orange checks on both platforms',()=>{
  for(const platform of ['web','app']) for(const rule of ['privacyAudience','privacyPerson']) {
    assert.equal(report(sample(rule,orangeCheck,{state:'selected',platform})).status,'通过');
    assert.equal(report(sample(rule,darkCheck,{state:'selected',platform})).status,'有偏差');
  }
});
test('privacy switch on and off keep a white thumb and different tracks',()=>{
  const on={track:'#FF6C00',thumb:'#FFFFFF'};
  assert.equal(report(sample('privacySwitch',on,{state:'on'})).status,'通过');
  assert.equal(report(sample('privacySwitch',on,{state:'off'})).status,'有偏差');
  assert.equal(report(sample('privacySwitch',{track:'#B6B7B8',thumb:'#FFFFFF'},{state:'off'})).status,'通过');
});
test('neutral menu, Web format mark and checkboxes are not recolored by privacy',()=>{
  assert.equal(report(sample('neutralMenu',{fill:'#F6F6F6'},{state:'selected',module:'other'})).status,'通过');
  assert.equal(report(sample('formatMenu',{mark:'#ff6c00'},{state:'selected'})).status,'有偏差');
  assert.equal(report(sample('toolCheckbox',darkCheck,{state:'selected'})).status,'通过');
  assert.equal(report(sample('toolCheckbox',{...darkCheck,text:'#FF6C00'},{state:'selected'})).status,'有偏差');
});
test('only post App tags allow a rounded blend, never rounded text colors',()=>{
  const selected=sample('toolTag',{fill:'#FFF0E5',border:'#FFCCA6',text:'#FF6C00'},{platform:'app',state:'selected'});
  assert.equal(report(selected).status,'通过');
  assert.equal(report({...selected,actual:{...selected.actual,text:'#FF6B00'}}).status,'有偏差');
  assert.equal(report({...selected,platform:'web'}).status,'待验证');
  assert.equal(report({...selected,module:'meetup'}).status,'待验证');
});
test('disabled and Web hover keep their own state rules',()=>{
  assert.equal(report(sample('confirm',{fill:'#E7E7E8',text:'#9E9FA1'},{state:'disabled'})).status,'通过');
  assert.equal(report(sample('primary',primary,{state:'hover'})).status,'通过');
  assert.equal(report(sample('primary',primary,{state:'hover',platform:'app'})).status,'待验证');
});
test('unknown scopes, missing evidence or malformed colors cannot pass',()=>{
  for(const fields of [{state:''},{rule:'toString'},{module:''},{purpose:''},{groupId:''},{actual:{}},
    {platform:'tv'},{screenshot:null},{evidence:null},{actual:{text:'#fff',fill:'#ff6c00'}}])
    assert.equal(report(sample('publish',primary,fields)).status,'待验证');
});
