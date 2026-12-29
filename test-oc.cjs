const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http');
const {createStore}=require('./oc-store.cjs'),{createHandler}=require('./oc-api.cjs');
const archiveHtml=fs.readFileSync(path.join(__dirname,'dist/oc-archive.html'),'utf8');
for(const match of archiveHtml.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|html))"/g))assert(fs.existsSync(path.join(__dirname,'dist',match[1])),`页面资源缺失：${match[1]}`);
async function run(){const directory=fs.mkdtempSync(path.join(os.tmpdir(),'william-oc-test-'));let server;try{
const store=createStore(directory),p=store.get(),other={id:'unknown'};
assert.deepEqual(p.entities,[]);
const first=store.update(p.id,{expectedRevision:1,operations:[{op:'entity.add',kind:'world',name:'群岛'}]},'user').project;
const e=first.entities[0];
assert.deepEqual(e.fields,[]);
const f=store.update(p.id,{expectedRevision:2,operations:[{op:'field.add',entityId:e.id,label:'潮水隔开的家'}]},'user').project.entities[0].fields[0];
const patch=(operations,extra={})=>({expectedRevision:store.get(p.id).revision,operations,...extra});
assert.throws(()=>store.update(p.id,patch([{op:'field.set',entityId:e.id,fieldId:f.id,value:'已定环境',status:'confirmed'}]),'agent'),/确认原话/);
assert.equal(store.get(p.id).revision,3);
assert.throws(()=>store.update(p.id,patch([{op:'entity.add',kind:'toString',name:'bad'}]),'user'));
assert.throws(()=>store.update(p.id,patch([{op:'entity.update',entityId:e.id,image:'javascript:alert(1)'}]),'user'));
assert.throws(()=>store.update(p.id,patch([{op:'entity.update',entityId:e.id,name:'不应保存'},{op:'field.set',entityId:'missing',fieldId:f.id,value:'错误'}]),'user'));
assert.equal(store.get(p.id).entities[0].name,'群岛','批次失败应完整回滚');
store.update(p.id,patch([{op:'field.set',entityId:e.id,fieldId:f.id,value:'环绕海洋的群岛',status:'confirmed',evidence:'就定为群岛',source:'测试讨论 / 2026-10-17'}],{requestId:'test-confirm'}),'agent');
assert.equal(createStore(directory).get(p.id).entities[0].fields[0].value,'环绕海洋的群岛','重启后持久保存');
assert.throws(()=>store.update(p.id,patch([{op:'field.set',entityId:e.id,fieldId:f.id,value:'偷偷改动'}]),'agent'),/确认原话/,'确认设定的后续修改不能复用旧依据');
assert.throws(()=>store.update(p.id,{expectedRevision:1,operations:[{op:'project.update',title:'过时修改'}]},'user'),e=>e.status===409);
assert.equal(store.update(p.id,{expectedRevision:1,requestId:'test-confirm',operations:[{op:'project.update',title:'重复请求'}]},'agent').replayed,true);
store.update(p.id,patch([{op:'snapshot',name:'第一阶段'},{op:'entity.add',kind:'character',name:'测试角色'}]),'user');
const now=store.get(p.id);assert.equal(now.versions[0].document.entities.length,1);assert.equal(now.entities.length,2);
store.update(p.id,patch([{op:'archive',entityId:e.id}]),'user');assert.throws(()=>store.update(p.id,patch([{op:'entity.update',entityId:e.id,name:'不应修改'}]),'agent'),e=>e.status===409);
store.update(p.id,patch([{op:'restore',entityId:e.id}]),'user');const imported=store.import(store.export(p.id));assert.equal(imported.id,p.id);assert.equal(imported.entities.length,4);assert.notEqual(imported.entities[2].id,e.id);assert.equal(imported.entities[0].fields[0].status,'confirmed');
const legacy=store.export(p.id);
legacy.project.entities[0].kind='event';
const migrated=require('./dist/oc-model.js').validateImport(legacy);
assert.equal(migrated.entities[0].kind,'story');
assert.equal(migrated.entities[0].fields[0].value,'环绕海洋的群岛');
const created=store.update(p.id,patch([{op:'entity.add',kind:'story',name:'海岸'}]),'agent').project.entities.at(-1);
const chapter={op:'field.add',entityId:created.id,label:'给谁留的灯',value:'她把灯留着。',status:'confirmed'};
assert.throws(()=>store.update(p.id,patch([chapter]),'agent'),/确认原话/);
const output=store.update(p.id,patch([{...chapter,source:'讨论',evidence:'确认留灯'},{op:'field.add',entityId:created.id,label:'潮汐',value:'或许潮水与她的归期有关',status:'tentative',position:0}]),'agent').project;
const story=output.entities.at(-1);
assert.equal(story.fields[1].label,chapter.label);
const reordered=store.update(p.id,patch([{op:'field.set',entityId:story.id,fieldId:story.fields[0].id,label:'潮水与归期',position:1}]),'agent').project;
assert.equal(reordered.entities.at(-1).fields[1].label,'潮水与归期');
const key=store.key(p.id);assert(store.authorize(key,p.id));assert(!store.authorize(key,other.id));assert(!fs.readFileSync(path.join(directory,'archive.json'),'utf8').includes(key),'磁盘不能保存明文密钥');
const handler=createHandler({store});server=http.createServer(async(req,res)=>{await handler(req,res,new URL(req.url,'http://127.0.0.1'),`http://127.0.0.1:${server.address().port}`)||res.end();});await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
async function call(route,options={}){const response=await fetch(origin+'/api/oc/'+route,options);return {status:response.status,data:await response.json()};}
assert.equal((await call('projects')).status,401);assert.equal((await call('guide')).status,200);
assert.equal((await call('projects/'+p.id,{headers:{Authorization:'Bearer '+key}})).status,200);
assert.equal((await call('projects/'+other.id,{headers:{Authorization:'Bearer '+key}})).status,401);
assert.equal((await call('projects/'+p.id+'/key',{method:'POST',headers:{Authorization:'Bearer '+key}})).status,404);
assert.equal((await call('projects',{headers:{'X-William-Local':'1',Origin:'https://elsewhere.example'}})).status,403);
assert.equal((await call('library',{headers:{'X-William-Local':'1'}})).data.project.id,p.id);
store.update(p.id,patch([{op:'field.add',entityId:now.entities[1].id,label:'身份'}]),'user');
const live=store.get(p.id),character=live.entities[1],op={op:'field.set',entityId:character.id,fieldId:character.fields[0].id,value:'女性',status:'confirmed',evidence:'确定她是女性',source:'HTTP模拟讨论'};
const response=await call('library',{method:'PATCH',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({expectedRevision:live.revision,requestId:'http-agent',operations:[op],source:'HTTP模拟讨论'})});assert.equal(response.status,200);assert.equal(response.data.project.history[0].actor,'agent');assert.equal(response.data.project.entities[1].fields[0].value,'女性');
assert.equal((await call('guide')).data.version,4);
const entityId=character.id;
const ops=[
 {...op,value:'她是一名女性领航员',reason:'补充职业',evidence:'她是领航员'},
 {op:'field.add',entityId,label:'那盏灯',value:'也许意味着等待',status:'interpretation'},
 {op:'field.add',entityId,label:'雾中的船',value:'让船晚些到岸',status:'proposal'},
 {op:'relation.save',entityId,target:e.id,name:'故乡'},
 {op:'moment.save',entityId,order:2,when:'春天',name:'离港'},
 {op:'art.save',entityId,name:'船',src:'https://example.com/boat.png',avatar:true,cover:true,pins:[{x:22,y:33,text:'风帆'}]},
 {op:'idea.save',name:'候鸟',links:[entityId]}
];
const submit=operations=>call('library',{method:'PATCH',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(patch(operations,{requestId:'editor-test',source:'讨论'}))});
assert.equal((await submit([...ops,{...ops[5],pins:[{x:110,text:'无效'}]}])).status,400);
assert.deepEqual(store.get(),response.data.project);
const saved=await submit(ops);
assert.equal(saved.status,200);
const updated=saved.data.project;
assert.deepEqual(createStore(directory).get(),updated);
assert.equal(updated.history[0].diffs[0].before,'女性');
assert.equal(updated.history[0].diffs[0].reason,'补充职业');
const copy=createStore(path.join(directory,'copy')).import(store.export());
const person=copy.entities[1];
assert.notEqual(person.id,entityId);
assert.equal(person.relations[0].target,copy.entities[0].id);
assert.equal(copy.ideas[0].links[0],person.id);
assert.equal(person.moments[0].order,2);
assert.equal(person.gallery[0].pins[0].text,'风帆');
assert.equal(person.gallery[0].id,person.coverId);
assert.equal(person.avatarId,person.coverId);
assert.deepEqual(person.fields.slice(-2).map(f=>f.status),['interpretation','proposal']);
const legacyDir=path.join(directory,'v1');
fs.mkdirSync(legacyDir);
const library=store.get(), keys=[{projectId:library.id,hash:require('crypto').createHash('sha256').update(key).digest('hex')}];
const old=path.join(legacyDir,'archive.json');
fs.writeFileSync(old,JSON.stringify({version:1,projects:[library],keys}));
const upgraded=createStore(legacyDir);
assert.deepEqual(upgraded.get(),library);
assert(upgraded.authorize(key,p.id));
const clone=structuredClone(library);clone.id='other';clone.entities[0].links=[clone.entities[1].id];
fs.writeFileSync(old,JSON.stringify({version:1,projects:[library,clone],keys}));
const merged=createStore(legacyDir);
assert(!merged.authorize(key,p.id));
assert.equal(merged.get().entities[library.entities.length].links[0],merged.get().entities[library.entities.length+1].id);
store.key(p.id);assert.equal((await call('projects/'+p.id,{headers:{Authorization:'Bearer '+key}})).status,401,'密钥轮换应撤销旧连接');store.revoke(p.id);
console.log('OC archive: persistence, atomic edits, revisions, idempotency, evidence, versions, import, API authorization and cross-project isolation passed.');
}finally{if(server)await new Promise(resolve=>server.close(resolve));fs.rmSync(directory,{recursive:true,force:true});}}
run().catch(e=>{console.error(e);process.exitCode=1;});
