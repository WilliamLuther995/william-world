(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.OCModel=api;})(globalThis,()=>{
  const templates={character:[],story:[],world:[]};
  const kinds={character:'人物',world:'世界观',story:'故事'},statuses={confirmed:'已确定',tentative:'讨论中',interpretation:'AI 解读',proposal:'灵感提案',open:'待补充'};
  function error(message,status=400){const e=new Error(message);e.status=status;throw e;}
  function text(value,max=12000){if(typeof value!=='string'||value.length>max)error('文本格式不正确或超出长度限制');return value.trim();}
  const id=()=>crypto.randomUUID();
  function entity(kind,name){if(kind==='event')kind='story';if(!Object.hasOwn(templates,kind))error('未知档案类型');return {id:id(),kind,name:text(name,160),summary:'',image:'',links:[],fields:templates[kind].map(label=>({id:id(),label,value:'',status:'open',evidence:'',source:'',updatedAt:new Date().toISOString()}))};}
  function create(input){const name=text(input.title||'未命名设计',160);if(!name)error('请填写项目名称');const now=new Date().toISOString();return {id:id(),title:name,summary:text(input.summary||'',3000),category:text(input.category||'未分类',80),tags:[],stage:'draft',revision:1,createdAt:now,updatedAt:now,entities:[],history:[],versions:[],requests:[]};}
  function stats(project){const fields=project.entities.flatMap(e=>e.fields);const confirmed=fields.filter(f=>f.status==='confirmed'&&f.value).length;return {fields:fields.length,confirmed,tentative:fields.filter(f=>f.status==='tentative').length,open:fields.filter(f=>f.status==='open').length,percent:fields.length?Math.round(confirmed/fields.length*100):0,characters:project.entities.filter(e=>e.kind==='character').length,stories:project.entities.filter(e=>e.kind==='story').length};}
  function safeImage(value){value=text(value,2800000);if(!value)return '';if(/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value))return value;try{const u=new URL(value);if(['http:','https:'].includes(u.protocol)&&!u.username&&!u.password)return u.href;}catch{}error('参考图需要 HTTP(S) 地址或 PNG/JPEG/WebP/GIF 图片');}
  function tags(arr){
    if(!Array.isArray(arr)||arr.length>20)error('最多20个标签');
    return [...new Set(arr.map(t=>text(t,40)).filter(Boolean))];
  }
  function normalize(p){
    for(const e of p.entities)if(e.kind==='event')e.kind='story';
    return p;
  }
  function point(n=50){
    if(!Number.isFinite(n)||n<0||n>100)error('坐标应在0到100之间');
    return n;
  }
  const required=(v,n)=>text(v,n)||error('请填写名称');
  function record(kind,o){
    const entry={id:id(),name:required(o.name,160),note:text(o.note||'',6000),when:text(o.when||'',100)};
    if(kind==='relation')entry.target=required(o.target,120);
    if(kind==='idea'){
      entry.image=safeImage(o.image||'');
      entry.links=Array.isArray(o.links)?o.links.map(x=>text(x,120)):[];
    }
    if(kind==='art'){
      entry.src=safeImage(o.src)||error('请提供图片');
      entry.phase=text(o.phase||'草图',60);
      entry.x=point(o.x);entry.y=point(o.y);
      entry.scale=point(o.scale??1);
      if(entry.scale<1||entry.scale>4)error('缩放范围为1至4');
      if(!Array.isArray(o.pins||[])||(o.pins||[]).length>100)error('标注格式有误');
      entry.pins=(o.pins||[]).map(pin=>({x:point(pin.x),y:point(pin.y),text:required(pin.text,800)}));
    }
    if(kind==='moment'){
      entry.order=o.order??0;
      if(!Number.isFinite(entry.order))error('请提供时间顺序');
    }
    return entry;
  }
  function extend(p,e,op){
    const kind=op.op.split('.')[0];
    const key={idea:'ideas',art:'gallery',relation:'relations',moment:'moments'}[kind];
    const list=(kind==='idea'?p:e)[key]??=[];
    const old=op.id?list.find(x=>x.id===op.id):null;
    if(op.id&&!old)error('找不到待更新内容');
    const item=record(kind,{...old,...op});
    if(old)item.id=old.id;
    const exists=target=>p.entities.some(x=>x.id===target);
    if(kind==='relation'&&(!exists(item.target)||item.target===e.id))error('请选择其他档案');
    if(kind==='idea'&&item.links.some(x=>!exists(x)))error('关联不存在');
    if(old)Object.assign(old,item);else list.push(item);
    if(kind==='art'&&op.cover)e.coverId=item.id;
    if(kind==='art'&&op.avatar)e.avatarId=item.id;
    return item.name;
  }
  function apply(original,input,actor='user'){if(!input||!Number.isInteger(input.expectedRevision))error('请提供 expectedRevision 以避免覆盖其他会话的修改');if(input.requestId&&original.requests?.includes(input.requestId))return {project:structuredClone(original),replayed:true};if(input.expectedRevision!==original.revision)error('档案已被其他会话修改，请重新读取后更新',409);if(original.stage==='archived'&&(input.operations||[]).some(o=>o.op!=='restore'))error('已归档项目只读，请先恢复设计',409);if(!Array.isArray(input.operations)||!input.operations.length||input.operations.length>100)error('每批需要1至100条修改');const p=normalize(structuredClone(original)),now=new Date().toISOString(),changes=[],diffs=[];for(const op of input.operations){if(!op||typeof op!=='object')error('修改格式不正确');let e,f;const find=()=>{e=p.entities.find(x=>x.id===op.entityId);if(!e)error('没有找到指定档案');if(e.archived&&op.op!=='restore')error('此档案已归档，请先恢复',409);return e;};switch(op.op){
    case 'idea.save':case 'art.save':case 'relation.save':case 'moment.save':{
      if(op.op!=='idea.save')find();
      const key=op.op.split('.')[0],label={idea:'灵感',art:'画稿',relation:'关系',moment:'时间线'}[key];
      changes.push((e?e.name+' · ':'')+label+' / '+extend(p,e,op));break;
    }
    case 'entity.add': e=entity(op.kind,op.name);if(!e.name)error('档案名称不能为空');p.entities.push(e);changes.push(`新增${kinds[e.kind]}：${e.name}`);break;
    case 'entity.update':find();if(op.name!==undefined)e.name=text(op.name,160);if(!e.name)error('档案名称不能为空');if(op.summary!==undefined)e.summary=text(op.summary,4000);if(op.tags!==undefined)e.tags=tags(op.tags);if(op.favorite!==undefined)e.favorite=op.favorite===true;if(op.image!==undefined)e.image=safeImage(op.image);if(op.links!==undefined){if(!Array.isArray(op.links)||op.links.some(v=>!p.entities.some(x=>x.id===v)))error('关联档案不存在');e.links=[...new Set(op.links)].filter(v=>v!==e.id);}changes.push(`更新档案：${e.name}`);break;
    case 'field.add':
    case 'field.set':
      find();
      if(op.op==='field.add'){
        if(e.fields.length>=100)error('单档案最多100条设定');
        f={id:id(),label:'',value:'',status:'open',evidence:'',source:''};
        e.fields.push(f);
      }else f=e.fields.find(x=>x.id===op.fieldId);
      if(f&&op.op==='field.set'&&op.value!==undefined&&op.value!==f.value){
        diffs.push({entityId:e.id,name:e.name,label:f.label,before:f.value,after:text(op.value),reason:text(op.reason||input.note||'',1500)});
      }
      if(op.label!==undefined&&f)f.label=text(op.label,120);
      if(f&&!f.label)error('请给这段内容起一个标题');
      if(f&&op.position!==undefined){
        if(!Number.isInteger(op.position)||op.position<0||op.position>=e.fields.length)error('条目位置超出范围');
        e.fields.splice(e.fields.indexOf(f),1);
        e.fields.splice(op.position,0,f);
      }
      if(!f)error('没有找到指定设定');if(op.value!==undefined)f.value=text(op.value);if(op.status!==undefined){if(!Object.hasOwn(statuses,op.status))error('未知确定状态');f.status=op.status;}if(op.evidence!==undefined)f.evidence=text(op.evidence,3000);if(op.source!==undefined)f.source=text(op.source,2000);if(!f.value&&['tentative','interpretation','proposal'].includes(f.status))f.status='open';if(!f.value&&f.status==='confirmed')error('空白设定不能标记为已确定');if(actor==='agent'&&f.status==='confirmed'&&(!op.evidence?.trim()||!op.source?.trim()))error('AI确认设定时必须附上用户确认原话与讨论来源');f.updatedAt=now;changes.push(`${e.name} / ${f.label}：${statuses[f.status]}`);break;

    case 'snapshot':if(p.versions.length>=100)error('已达到100个保存版本，请导出备份后整理档案');p.versions.push({id:id(),name:text(op.name||'设计快照',160),createdAt:now,revision:original.revision,document:document(p)});changes.push('保存设计版本');break;
    case 'archive':find();e.archived=true;changes.push('归档：'+e.name);break;
    case 'restore':find();e.archived=false;changes.push('恢复：'+e.name);break;
    default:error('不支持的操作：'+op.op);
  }}p.revision++;p.updatedAt=now;p.history.unshift({id:id(),at:now,actor,diffs,source:text(input.source||'',2000),note:text(input.note||changes.join('；'),3000),changes});p.history=p.history.slice(0,500);if(input.requestId){p.requests.push(text(input.requestId,160));p.requests=p.requests.slice(-200);}return {project:p,replayed:false};}
  function document(p){const {history,versions,requests,...rest}=structuredClone(p);return rest;}
  function validateImport(value){if(!value||value.format!=='william-oc-archive'||value.version!==1||!value.project)error('不支持的档案备份格式');const p=value.project;if(typeof p.title!=='string'||!Array.isArray(p.entities))error('档案结构不正确');const fresh=create({title:p.title,summary:p.summary||'',category:p.category||'未分类'});fresh.tags=Array.isArray(p.tags)?p.tags.slice(0,20).map(t=>text(t,40)):[];fresh.entities=[];const seen=new Set();for(const raw of p.entities){if(!Object.hasOwn(templates,raw.kind==='event'?'story':raw.kind)||!Array.isArray(raw.fields)||raw.fields.length>100)error('档案类型或设定无效');const e=entity(raw.kind,raw.name);e.id=typeof raw.id==='string'&&raw.id.length<100?raw.id:id();if(seen.has(e.id))error('档案标识重复');seen.add(e.id);e.archived=raw.archived===true||p.stage==='archived';e.favorite=raw.favorite===true;e.tags=tags(raw.tags||[]);e.summary=text(raw.summary||'',4000);e.image=safeImage(raw.image||'');e.links=Array.isArray(raw.links)?raw.links.filter(v=>typeof v==='string'):[];for(const [key,kind] of [['gallery','art'],['relations','relation'],['moments','moment']]){
      if(!raw[key])continue;
      e[key]=raw[key].map(item=>{
        const freshItem=record(kind,item);
        if(kind==='art'&&item.id===raw.avatarId)e.avatarId=freshItem.id;
        if(kind==='art'&&item.id===raw.coverId)e.coverId=freshItem.id;
        return freshItem;
      });
    }
    e.fields=raw.fields.map(f=>{if(!Object.hasOwn(statuses,f.status))error('未知状态');return {id:id(),label:text(f.label,120),value:text(f.value||''),status:f.value?f.status:'open',evidence:text(f.evidence||'',3000),source:text(f.source||'',2000),updatedAt:fresh.createdAt};});fresh.entities.push(e);}for(const e of fresh.entities)e.links=e.links.filter(v=>seen.has(v)&&v!==e.id);for(const e of fresh.entities)if(e.relations)e.relations=e.relations.filter(r=>seen.has(r.target));fresh.ideas=(p.ideas||[]).map(o=>record("idea",o));return fresh;}
  return {editorial:"你是共同创作中的编辑。先读完整上下文，体会作者反复在意的细节、人物的处境和没有明说的情绪。用自己的理解组织材料，保留作者的语气、矛盾和留白。\n按这次讨论真正有意义的主题自拟条目标题和顺序。可以从一个动作、一次关系变化、一条规则带来的生活代价切入。相关片段合成连贯短文，必要时拆分、改题、重排，避免逐句摘抄、按模板补空、重复概况或强行煽情。没有足够材料就少写。\n人物、故事、世界观可以独立存在。概况用已有事实概括，跨类内容用关联串起，更新 links 时保留原关联。事实、个人解读和开放问题分开写。只把作者明确确认的设定记为 confirmed，原话放 evidence，来源放 source。你的理解若超出已知事实，标 interpretation 并说明依据，独立创意用 proposal，尚在讨论的具体方案用 tentative。冲突时保留原设定，提出具体疑问，等作者确认，禁止擅自补写动机或结局。\n例如作者说“她每次出门都给门口那盏灯留着电，没人知道她在等谁”。可题为“给谁留的灯”，写“她出门前总给门灯留够电。至于那束光留给谁，至今无人知晓。”不要把她在等某个亲人写成事实。每次保存前对照已确认设定与相邻档案，检查时间顺序、动机与行动是否冲突。区分作者刻意留白和遗漏。识别反复出现的意象与可能的伏笔，说明证据和另一种可能，用 interpretation 记录，不替作者定论。零散台词、未归属的意象用 idea.save，可关联多份档案。更改既有设定用 reason 写清为什么改变。明确的剧情节点用 moment.save，关系变化按发生顺序追加 relation.save，保持方向。",normalize,templates,kinds,statuses,create,entity,stats,apply,document,validateImport,error};
});
