import test from 'node:test';
import assert from 'node:assert/strict';
import { checkDesignReadback } from '../skills/craftime-figma-ui/scripts/check-design-readback.mjs';

const source = {fileKey:'fixture',nodeId:'base',readAt:'2026-12-15'};
const own = {reason:'Independent component', expected:{innerRadius:12,source}};
function inspect(actual={}, item={}) {
  const categories=Object.fromEntries(['texts','icons','instances','protectedRegions'].map(k=>[k,{inScope:false,reason:'isolated fixture'}]));
  categories.nestedCorners={inScope:true};
  const scope={targetFileKey:'fixture',targetNodeId:'parent',readAt:source.readAt,categories};
  return checkDesignReadback({scope,nestedCorners:[{
    id:'child',outerId:'parent',corner:'topLeft',relationship:'continuous',
    evidence:{...source,nodeId:'child'},screenshot:{reference:'test fixture',reviewed:true},
    actual:{outerRadius:16,innerRadius:8,basis:'padding',strokeWidth:1,gapX:7,gapY:7,...actual},...item
  }]});
}
const at = (gap, innerRadius, outerRadius=16) => ({basis:'outerEdge', gapX:gap, gapY:gap, innerRadius, outerRadius});

test('R16 uses concentric values at near distances, including the half-radius boundary',()=>{
  for (const [d,r] of [[2,14],[4,12],[6,10],[8,8]]) {
    assert.equal(inspect(at(d,r)).status,'通过');
    assert.equal(inspect(at(d,r+1)).issues[0].expected,r);
  }
});
test('padding and outer-edge measurements charge a stroke exactly once',()=>{
  assert.equal(inspect().status,'通过');
  assert.equal(inspect(at(8,8)).status,'通过');
  assert.equal(inspect({strokeWidth:2}).issues[0].expected,7);
  assert.equal(inspect({strokeWidth:0,innerRadius:9}).status,'通过');
});
test('R12, R8 and fractional local radii retain effective geometry',()=>{
  for(const example of [at(6,6,12),at(4,4,8),at(3.25,8.75,12)]) assert.equal(inspect(example).status,'通过');
  assert.equal(inspect(at(3.25,9,12)).status,'有偏差');
});
test('old tool field reports layout first and signed screen offsets at all corners',()=>{
  for(const [corner,x,y] of [['topLeft',3,-2],['topRight',-3,-2],['bottomLeft',3,2],['bottomRight',-3,2]]) {
    const r=inspect({gapX:12,innerRadius:6},{corner});
    assert.deepEqual(r.issues.map(i=>i.property),['nestedCorners.insets','nestedCorners.centerOffset']);
    assert.deepEqual(r.issues[1].actual,{x,y});
  }
});
test('intermediate distances require a reason for alignment or independent shape',()=>{
  assert.equal(inspect(at(12,4)).status,'待验证');
  assert.equal(inspect(at(12,4),{reason:'continuous outline'}).status,'通过');
  assert.equal(inspect(at(12,12),{relationship:'independent',...own}).status,'通过');
});
test('deep insets require an independent component radius, not zero or a negative value',()=>{
  for(const d of [16,20]){
    assert.equal(inspect(at(d,12),own).status,'通过');
    assert.equal(inspect(at(d,0),own).status,'有偏差');
    assert.equal(inspect(at(d,12)).status,'待验证');
  }
});
test('capsules, avatars and standalone controls retain their own shapes',()=>{
  const pill={relationship:'capsule',reason:'pill'};
  assert.equal(inspect({height:48,innerRadius:24},pill).status,'通过');
  assert.equal(inspect({height:48,innerRadius:8},pill).issues[0].expected,24);
  assert.equal(inspect({},pill).status,'待验证');
  for(const relationship of ['independent','avatar']){
    assert.equal(inspect({innerRadius:12},{relationship,...own}).status,'通过');
    assert.equal(inspect({innerRadius:12},{relationship,...own,expected:{innerRadius:12}}).status,'待验证');
  }
});
test('unknown units, missing measures or unreviewed screenshots cannot pass',()=>{
  for (const actual of [{gapY:null},{gapX:-2},{strokeWidth:undefined},{basis:'unknown'},{outerRadius:'16px'}])
    assert.equal(inspect(actual).status,'待验证');
  for (const item of [{screenshot:null},{corner:'left'},{relationship:'unclear'},{outerId:'child'},{evidence:null}])
    assert.equal(inspect({},item).status,'待验证');
});
