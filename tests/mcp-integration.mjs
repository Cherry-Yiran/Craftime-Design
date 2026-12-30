import {spawn} from 'node:child_process';
import {readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('plugin.json',root),'utf8'));
const child=spawn(process.execPath,['server/index.mjs'],{cwd:fileURLToPath(root),stdio:['pipe','pipe','pipe']});
let buffer='',stderr='',nextId=1;
const pending=new Map();
child.stderr.on('data',chunk=>{stderr+=chunk});
child.stdout.on('data',chunk=>{buffer+=chunk;while(buffer.includes('\n')){const index=buffer.indexOf('\n');const line=buffer.slice(0,index);buffer=buffer.slice(index+1);if(!line.trim())continue;const message=JSON.parse(line);if(message.id&&pending.has(message.id)){const {resolve,reject,timer}=pending.get(message.id);clearTimeout(timer);pending.delete(message.id);message.error?reject(Error(JSON.stringify(message.error))):resolve(message.result)}}});
function request(method,params={}){const id=nextId++;return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pending.delete(id);reject(Error(`Timed out: ${method}; stderr=${stderr.slice(0,500)}`))},10000);pending.set(id,{resolve,reject,timer});child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')})}
function notify(method,params={}){child.stdin.write(JSON.stringify({jsonrpc:'2.0',method,params})+'\n')}
const checks=[];
try{
 const init=await request('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'Craftime release verification',version:'1.0.0'}});assert.equal(init.serverInfo.version,manifest.version);checks.push('initialize actual server version');notify('notifications/initialized');
 const list=await request('tools/list');assert.deepEqual(list.tools.map(t=>t.name).sort(),['craftime_check_design','craftime_get_rules','craftime_open']);for(const tool of list.tools){assert.equal(tool.annotations.readOnlyHint,true);assert.equal(tool.annotations.destructiveHint,false)}checks.push('three read-only tools with expected schemas');
 const rules=await request('tools/call',{name:'craftime_get_rules',arguments:{}});assert.equal(rules.isError,undefined);assert.equal(rules.structuredContent.version,manifest.version);assert.equal(rules.structuredContent.liveSpecificationRead,false);assert.equal(rules.structuredContent.fileKey,'03EUC7nSmTdbnEjMOWAQ3U');assert.equal(rules.structuredContent.sources.businessReference.fileKey,'h2Yu0Mg9J23KCatfp4uBgh');assert.match(rules.structuredContent.workflow,/#F6F6F6/);assert.match(rules.structuredContent.workflow,/MingCute/);assert.match(rules.structuredContent.workflow,/#018AE4/);assert.match(rules.structuredContent.workflow,/linkText/);checks.push('workflow, neutral surfaces, icons and source routing');
 assert.match(rules.structuredContent.workflow,/1\.2px/);assert.match(rules.structuredContent.workflow,/stroke-linecap="round"/);checks.push('current icon width and round caps in the MCP workflow');
 assert.equal(rules.structuredContent.sources.craftBuddyIP.closedMouthConfirmedOn,'2026-11-30');
 assert.match(rules.structuredContent.sources.craftBuddyIP.mouthRule,/动画中间帧保持闭口/);
 assert.match(rules.structuredContent.workflow,/一条黑色嘴线/);
 assert.equal(rules.structuredContent.sources.freshness.foundationReadback.separator.confirmedHex,'#F2F2F2');
 checks.push('closed-mouth IP rule and dated Figma source differences exposed by MCP');
 const open=await request('tools/call',{name:'craftime_open',arguments:{}});assert.equal(open.structuredContent.version,manifest.version);assert.deepEqual(open.content,[]);checks.push('open tool has no implicit attachment');
 assert.equal(open.structuredContent.workflow,rules.structuredContent.workflow);
 for(const path of ['references/requirement-demo.md','references/mobile-preview.md','assets/demo-shell.html']){
   assert.ok(rules.structuredContent.workflow.includes('('+path+')'));
   assert.ok((await readFile(new URL('skills/craftime-figma-ui/'+path,root))).length>0);
 }
 checks.push('design workflow and panel expose the same built-in demo route, phone shell and materials');
 assert.ok(rules.structuredContent.workflow.includes('references/requirement-demo.md#页面状态'));
 const guide=await readFile(new URL('skills/craftime-figma-ui/references/requirement-demo.md',root),'utf8');
 assert.ok(guide.includes('## 页面状态') && guide.includes('page.reportState(id)'));
 checks.push('MCP routes multi-state work to the built-in directory and two-way navigation');
 const decisionAnchor = 'design-decisions.md#页面设计与创新';
 const reviewWorkflow = await readFile(new URL('skills/craftime-review/SKILL.md',root),'utf8');
 const decisions = await readFile(new URL('skills/craftime-figma-ui/references/design-decisions.md',root),'utf8');
 for(const entry of [rules.structuredContent.workflow,open.structuredContent.workflow,reviewWorkflow,guide]) {
   assert.ok(entry.includes(decisionAnchor) && entry.includes('历史页面只作参考'));
   assert.ok(entry.includes('纯白底') && entry.includes('灰底白卡'));
 }
 assert.ok(decisions.includes('## 页面设计与创新'));
 checks.push('design, panel, demo and review share the same layout discretion and historical reference guidance');
 for (const workflow of [rules.structuredContent.workflow, open.structuredContent.workflow]) {
   for (const term of ['references/web-discovery.md','references/web-pages.md','轻量、标准、深度','只读查询','缺失不记为零','不扩大 Figma']) assert.ok(workflow.includes(term), term);
 }
 checks.push('MCP design and panel expose Web discovery, risk tiers and read-only evidence boundaries');
 const resources=await request('resources/list');assert.equal(resources.resources[0].uri,'ui://craftime-design/specification');
 const resource=await request('resources/read',{uri:'ui://craftime-design/specification'});const html=resource.contents[0].text;assert.ok(html.includes(`const CLIENT_VERSION = "${manifest.version}"`));assert.ok(html.includes('state.rules.version'));assert.ok(!html.includes('v0.3.0'));assert.ok(html.includes('版本未确认'));assert.equal(resource.contents[0].mimeType,'text/html;profile=mcp-app');checks.push('MCP panel resource, generated client version, dynamic display');
 const empty=await request('tools/call',{name:'craftime_check_design',arguments:{readback:{}}});assert.equal(empty.structuredContent.status,'待验证');assert.equal(empty.structuredContent.checkedRecords,0);assert.ok(empty.structuredContent.pending.length);checks.push('missing evidence cannot pass via MCP');
 const bad=await request('tools/call',{name:'craftime_check_design',arguments:{readback:null}});assert.equal(bad.isError,true);checks.push('malformed readback is a tool error');
 const sample={scope:{targetFileKey:'synthetic-only',targetNodeId:'1:1',readAt:'2026-10-15',categories:Object.fromEntries(['texts','icons','instances','protectedRegions'].map(name=>[name,name==='icons'?{inScope:true}:{inScope:false,reason:'synthetic contract test'}]))},icons:[{id:'1:1',evidence:{fileKey:'synthetic-only',nodeId:'1:1',readAt:'2026-10-15'},screenshot:{reference:'synthetic-contract-fixture',reviewed:true},officialSource:'https://www.mingcute.com/',iconName:'fixture',assetRevision:'fixture',actual:{finalWidth:24,finalHeight:24,paths:[{type:'VECTOR',editable:true,vectorPathsCount:1,strokes:[{type:'SOLID'}],openEndpointCaps:['ROUND','ROUND'],effectiveStrokeWeightPx:1.67,strokeVariableName:'icon/stroke-width',strokeVariableId:'fixture'}]}}]};
 const good=await request('tools/call',{name:'craftime_check_design',arguments:{readback:sample}});assert.equal(good.structuredContent.status,'通过');sample.icons[0].actual.paths[0].strokes=[];const filled=await request('tools/call',{name:'craftime_check_design',arguments:{readback:sample}});assert.equal(filled.structuredContent.status,'有偏差');checks.push('synthetic complete icon accepted; filled outline rejected over MCP');
 assert.match(rules.structuredContent.workflow,/控件的文字与图标同色/);
 const foregrounds={scope:{...sample.scope,categories:{...sample.scope.categories,icons:{inScope:false,reason:'control foreground fixture only'},controlForegrounds:{inScope:true}}},controlForegrounds:[{id:'1:1',state:'default',evidence:sample.icons[0].evidence,screenshot:sample.icons[0].screenshot,actual:{label:{nodeId:'1:2',hex:'#0C1014',opacity:1},iconPaints:[{nodeId:'1:3',hex:'#6B6E70',opacity:1}]}}]};
 const mismatch=await request('tools/call',{name:'craftime_check_design',arguments:{readback:foregrounds}});
 assert.equal(mismatch.structuredContent.status,'有偏差');
 assert.equal(mismatch.structuredContent.issues[0].property,'controlForegrounds.iconPaints[0].hex');
 foregrounds.controlForegrounds[0].actual.iconPaints[0].hex='#0C1014';
 const match=await request('tools/call',{name:'craftime_check_design',arguments:{readback:foregrounds}});
 assert.equal(match.structuredContent.status,'通过');
 checks.push('control foreground rule exposed and mismatched arrow rejected over MCP');
 for (const file of ['color-principles.md','typography-principles.md']) {
  assert.ok(rules.structuredContent.workflow.includes('(references/'+file+')'));
  assert.ok((await readFile(new URL('skills/craftime-figma-ui/references/'+file, root), 'utf8')).includes('不覆盖'));
 }
 checks.push('color and typography guidance is linked by the live workflow and present in the package');
 assert.match(rules.structuredContent.workflow,/componentUsage/);
 assert.match(rules.structuredContent.workflow,/同一可见操作组最多一个主操作/);
 checks.push('component usage guidance delivered in the actual workflow');
 const entry={id:'1:1',evidence:sample.icons[0].evidence,screenshot:sample.icons[0].screenshot,platform:'web',module:'posting',purpose:'synthetic editor action',groupId:'editor',rule:'publish',state:'default',actual:{fill:'#FF6C00',text:'#FFFFFF'}};
 const usage={scope:{...sample.scope,categories:{...sample.scope.categories,icons:{inScope:false,reason:'isolated fixture'},componentUsage:{inScope:true}}},componentUsage:[entry]};
 const checkUse=async()=> (await request('tools/call',{name:'craftime_check_design',arguments:{readback:usage}})).structuredContent;
 assert.equal((await checkUse()).status,'通过');
 usage.componentUsage.push({...entry,id:'1:2',rule:'confirm',evidence:{...entry.evidence,nodeId:'1:2'}});
 assert.equal((await checkUse()).issues[0].property,'componentUsage.primaryGroup');
 usage.componentUsage[1].groupId='dialog';
 assert.equal((await checkUse()).status,'通过');
 checks.push('MCP distinguishes independent action groups and duplicate primary actions');
 entry.rule='toolTag'; entry.state='selected';
 assert.equal((await checkUse()).status,'待验证');
 entry.platform='app'; entry.actual={fill:'#FFF0E6',text:'#0C1014',border:'#FFCCA6'};
 assert.equal((await checkUse()).issues[0].property,'componentUsage.text');
 checks.push('MCP scopes selection styles by platform and checks the actual label');
 assert.match(rules.structuredContent.workflow,/nestedCorners/);
 const nested={id:'1:1',outerId:'1:3',evidence:sample.icons[0].evidence,screenshot:sample.icons[0].screenshot,
  corner:'topLeft',relationship:'continuous',actual:{outerRadius:16,innerRadius:6,basis:'padding',strokeWidth:1,gapX:12,gapY:7}};
 const corners={scope:{...sample.scope,categories:{...sample.scope.categories,icons:{inScope:false,reason:'isolated fixture'},nestedCorners:{inScope:true}}},nestedCorners:[nested]};
 const inspectCorner=async()=> (await request('tools/call',{name:'craftime_check_design',arguments:{readback:corners}})).structuredContent;
 const oldLayout=await inspectCorner();
 assert.equal(oldLayout.status,'有偏差');
 assert.deepEqual(oldLayout.issues.find(x=>x.property==='nestedCorners.centerOffset').actual,{x:3,y:-2});
 checks.push('nested corners expose the previous unequal tool insets over MCP');
 Object.assign(nested.actual,{gapX:7,innerRadius:8});
 assert.equal((await inspectCorner()).status,'通过');
 delete nested.screenshot;
 assert.equal((await inspectCorner()).status,'待验证');
 checks.push('MCP validates corrected radii and requires screenshot evidence');
 const semantic=JSON.parse(await readFile(new URL('skills/craftime-figma-ui/references/color-semantics.json',root),'utf8'));assert.equal(semantic.roles.fieldBackground.hex,'#F6F6F6');assert.equal(semantic.roles.linkText.hex,'#018AE4');assert.equal(semantic.roles.linkText.allowUnbound,true);checks.push('existing color semantics retained');
 assert.ok(rules.structuredContent.workflow.includes('(references/vibe-coding-delivery.md)'));
 assert.match(rules.structuredContent.workflow,/数据与配置/);
 assert.match(rules.structuredContent.workflow,/业务操作/);
 assert.match(rules.structuredContent.workflow,/\?lang=/);
 assert.match(rules.structuredContent.workflow,/海外/);
 assert.match(rules.structuredContent.workflow,/snake_case/);
 assert.match(rules.structuredContent.workflow,/Go/);
 const vibeDoc=await readFile(new URL('skills/craftime-figma-ui/references/vibe-coding-delivery.md',root),'utf8');
 for (const token of ['V3.2','数据与配置','数据字段规范','snake_case','Go（Golang）','`null`','`0`','`[]`','`""`','业务操作','?lang=','`en`','`zh`','`nl`','`fr`','`de`','`es`','`it`','`ja`','`th`','远程资源优先选用海外来源','海外网络试播','交付前自检']) {
  assert.ok(vibeDoc.includes(token), `vibe-coding-delivery.md missing ${token}`);
 }
 checks.push('MCP exposes Vibe Coding V3.2 single-file delivery, snake_case data fields, 9 languages, centralized config, actions and overseas remote resources');
 assert.match(rules.structuredContent.workflow,/去除 Web 端 Hover/);
 assert.match(rules.structuredContent.workflow,/按压反馈/);
 const mobileDoc=await readFile(new URL('skills/craftime-figma-ui/references/mobile-preview.md',root),'utf8');
 assert.ok(mobileDoc.includes('## 触控按压与禁用 Web Hover') && mobileDoc.includes('[data-platform="web"]') && mobileDoc.includes(':active'));
 checks.push('MCP exposes App no-Web-hover and tactile press feedback rule');
 const report={status:'passed',version:manifest.version,checks,checkedAt:new Date().toISOString(),transport:'Actual local stdio MCP process',hostUI:'not tested; controller tests use simulated host context',stderr};
 if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify(report,null,2));
}finally{child.stdin.end();child.kill();for(const entry of pending.values())clearTimeout(entry.timer)}

