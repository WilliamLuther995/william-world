(()=>{'use strict';
const $=s=>document.querySelector(s),M=OCModel,escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),date=s=>new Date(s).toLocaleString('zh-CN',{hour12:false}),short=s=>new Date(s).toLocaleDateString('zh-CN');
let project=null,tab='overview',entityId='',online=false,busy=false,dialogSave=null,polling=false,stopped=false;
const notice=notify;

async function api(path='',method='GET',body){const res=await fetch('/api/oc/library'+path,{method,headers:{'X-William-Local':'1',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('请用start-local.cmd 启动本机服务，再打开此页。');const data=await res.json();if(!res.ok){const e=new Error(data.error||'保存失败，请重试');e.status=res.status;throw e;}return data;}
function fail(e){notice(e.message||'暂时无法连接档案库，请检查本机服务。');}

async function update(operations,note){if(busy)throw new Error('正在保存，请稍候');busy=true;try{const data=await api('','PATCH',{expectedRevision:project.revision,requestId:crypto.randomUUID(),source:'档案馆手动编辑',note,operations});project=data.project;render();notice('已保存 · '+date(project.updatedAt));return data;}catch(e){if(e.status===409){const current=await api('').catch(()=>null);if(current){project=current.project;render();}e.message+='。你的输入仍保留在编辑框，请核对最新内容后再保存。';}throw e;}finally{busy=false;}}
const status=f=>`<span class="status ${f.status}">${M.statuses[f.status]}</span>`;
const editable=()=>!isDemo()&&online;
const names={overview:'总览',...M.kinds,ideas:'灵感池',chronicle:'时间线',favorites:'收藏',tags:'标签',history:'修改记录',related:'关联图谱',versions:'设计版本',archived:'已归档'};
const icons={
 ideas:'M12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9Z',chronicle:'M3 6h18M3 18h18M8 3v6M16 15v6M8 6l8 12',
 archived:'M3 4h18v5H3zM5 9v12h14V9M10 13h4',
 overview:'M2 11 12 3l10 8M5 9v12h5v-7h4v7h5V9',
 character:'M17 7a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21v-2a9 6 0 0 1 18 0v2Z',
 story:'M12 6Q8 2 2 4v15q6-2 10 2 4-4 10-2V4q-6-2-10 2v15M5 8l4 1m6 0 4-1',
 world:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M4 6q8 5 16 0M4 18q8-5 16 0M12 2q-10 10 0 20 10-10 0-20',
 favorites:'M12 2 15 9 22 10 17 15 18 22 12 18 6 22 7 15 2 10 9 9Z',
 tags:'M2 4v8l10 10 10-10L12 2H4Z M8 7a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 history:'M3 5v6h6M3 11a9 9 0 1 1 2 7M12 6v6l4 2',
 related:'m9 15 6-6m-4-2 3-3a5 5 0 0 1 7 7l-3 3m-5 3-3 3a5 5 0 0 1-7-7l3-3',
 versions:'M2 7l10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
 box:'M2 7 12 2 22 7v12l-10 4-10-4ZM2 7l10 5L22 7M12 12v11',
 search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 plus:'M12 4v16M4 12h16',pause:'M8 5v14M16 5v14',play:'M6 4v16l14-8Z',
 pen:'m3 21 5-1L22 6l-4-4L4 16Zm12-16 4 4M3 4h7M3 9h3M14 21h7',
 list:'M8 5h14M8 12h14M8 19h14M2 5h1M2 12h1M2 19h1',
 next:'m9 5 7 7-7 7'
};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.innerHTML=icon(i.dataset.icon));
const kinds=Object.keys(M.kinds),isKind=t=>kinds.includes(t);
const demo={id:'demo',title:'示例 · 星海来信',stage:'archived',history:[],versions:[],entities:[
 ['character','艾琳',0,'她总把返程的车票夹在书里。走得再远，也想给自己留一条回家的路。','旅人','折在书页里的归途','每到一座陌生的城，她先买一张回程票。等真正要走的时候，那张票多半早就过了期。'],
 ['world','暮星城',1,'海潮每天退去两次，露出通往旧城的路。','城邦','潮水替人守门','旧城的钟楼仍在报时。涨潮时，钟声隔着水面传来。'],
 ['story','时光碎片',3,'当时间碎裂成无数瞬间，她能否为那些被遗忘的人，找到一处安息之地？','长篇','第一章 · 海面下的钟声','艾琳循着钟声走下台阶。最后一级石阶上，有人放着一张明天才会发售的车票。'],
 ['story','小石子',4,'一颗石子，记得风车转过的每一圈。','短篇'],
 ['story','温蒂与小屋',5,'温蒂决定把祖母的房子再留一个夏天。','中篇'],
 ['story','老水手',6,'他把最后一程留给了一条已经消失的航线。','中篇'],
 ['story','电池',4,'只剩下最后一格电，她决定把它留给一盏灯。','短篇'],
 ['story','昼夜十五千子',7,'钟楼的影子第一次越过城墙。','短篇'],
 ['character','温蒂',8,'她擅长修好一切会发出声音的东西。','钟表匠']
].map(([kind,name,n,summary,tag,label,value],i)=>({id:'d'+i,kind,name,image:'observatory/planet'+n+'.webp',summary,tags:[tag],links:i===0?['d1','d2']:i===4?['d8']:[],favorite:i===2,fields:label?[{label,value,status:'confirmed'}]:[]}))};
// Each view reads the same archive. Example records stay browser-only.
const [traveler,city,tale]=demo.entities;
const sampleArt=(name,src,phase)=>({id:src,src:'observatory/'+src+'.webp',name,phase,pins:[],x:50,y:50,scale:1});
traveler.gallery=[sampleArt('远行礼装','traveler','定稿'),sampleArt('站台来信','letter','旧版')];
traveler.gallery[0].y=15;
traveler.coverId='traveler';traveler.avatarId='primary';
traveler.relations=[{target:'d8',name:'寄信给',when:'涨潮前',note:'艾琳给温蒂寄去一张没有日期的车票。'},{target:'d1',name:'出生于'},{target:'d2',name:'主角'}];
traveler.fields.push({label:'不肯拆开的信',value:'她或许并不害怕告别。真正让她迟疑的，是回到原地时，已经没有人认得她。',status:'interpretation'});
city.gallery=[sampleArt('旧城与潮汐港','harbor','地图')];
city.coverId='harbor';
city.gallery[0].pins=[{x:46,y:39,text:'中央钟楼 · 涨潮时从水下传来报时声。'},{x:79,y:68,text:'守夜灯塔 · 每夜最后一班船在这里靠岸。'}];
city.fields.push({label:'潮汐历',value:'从第一班夜渡起，城里的人按潮水记录日子。一涨一落，算作半天。',status:'confirmed'});
tale.gallery=[sampleArt('钟声尽头','lagoon','卷首画')];
tale.coverId='lagoon';
tale.fields.push({label:'第二章 · 无人站台',value:'站牌下压着一封信。\n\n「如果听得见钟声，就沿着它的回音走。不要等最后一班车。」\n\n她翻到背面。那里印着她小时候的住址。',status:'tentative'});
tale.relations=[{target:'d1',name:'发生于'}];
tale.moments=[{name:'第一次退潮',when:'暮春 · 黄昏',order:1,note:'钟声唤醒了旧城。'},{name:'捡到车票',when:'当夜',order:2,note:'票面上的日期写着明天。'}];
demo.ideas=[{name:'迟到一天的回声',note:'如果钟楼里响起的钟声，其实来自明天？',links:['d1','d2'],image:'observatory/planet7.webp'},{name:'折痕',note:'“我把这张票折了七次，就走过了七个冬天。”',links:['d0']},{name:'没有寄出的月光',note:'一间专门收集未寄信件的小屋。',links:[],image:'observatory/planet5.webp'}];
demo.history=[{at:'2026-10-17T11:00:00Z',note:'那张回程票',changes:['调整人物动机'],diffs:[{name:'艾琳',label:'归途',before:'抵达后她会寄一封家书。',after:'抵达后她会买一张返程票。',reason:'让迟疑通过动作显现，给读者留下想象。'}]}];
demo.versions=[{id:'edition',name:'潮汐港 · 第一封信',revision:1,createdAt:demo.history[0].at,document:M.document(demo)}];
const arts=e=>[...(e.gallery||[]),...(e.image?[{id:'primary',name:'参考图',src:e.image,pins:[],phase:'原图'}]:[])];
const hero=e=>e.gallery?.find(x=>x.id===e.coverId)||(e.image?arts(e).at(-1):e.gallery?.[0]);
const avatar=e=>arts(e).find(a=>a.id===e.avatarId)||hero(e);
const crop=a=>'object-position:'+(a?.x??50)+'% '+(a?.y??50)+'%;transform-origin:'+(a?.x??50)+'% '+(a?.y??50)+'%;transform:scale('+(a?.scale||1)+')';
const picture=(src,alt='',style='')=>'<img loading="lazy" referrerpolicy="no-referrer" alt="'+escape(alt)+'" src="'+escape(src)+'" style="'+style+'">';
const choose=(title,name,options,value)=>'<label>'+title+'<select name="'+name+'">'+options.map(([k,v])=>'<option value="'+escape(k)+'" '+(k===value?'selected':'')+'>'+escape(v)+'</option>').join('')+'</select></label>';
const choices=(skip='')=>all().filter(e=>e.id!==skip).map(e=>[e.id,names[e.kind]+' · '+e.name]);
const getEntity=id=>all().find(e=>e.id===id);
const attached=ids=>(ids||[]).map(getEntity).filter(Boolean).map(e=>btn('read',escape(e.name),e.id)).join('');
function edges(){
 return all().flatMap(e=>[
   ...(e.relations||[]).map(r=>({...r,from:e.id})),
   ...e.links.filter(id=>!e.relations?.some(r=>r.target===id)&&!getEntity(id)?.relations?.some(r=>r.target===e.id)).map(target=>({from:e.id,target,name:'关联',plain:true}))
 ]).filter(r=>getEntity(r.target));
}
let graphId='',graphPage=0,ideaTab='',timeTab='fiction',artIndex=0,compare=-1;
const stamp=(en,label,action='')=>'<div class="chapter-head"><div><small>'+en+'</small><h2>'+label+'</h2></div>'+action+'</div>';
function graph(out){
 const root=getEntity(graphId)||all().find(e=>related(e).length)||all()[0];
 if(!root){out.innerHTML=stamp('CONSTELLATIONS','关联图谱')+'<p>新建两份档案后，就可以在这里记录它们的关系。</p>';return}
 graphId=root.id;
 const near=related(root),pages=Math.max(1,Math.ceil(near.length/6));graphPage%=pages;
 const group=near.slice(graphPage*6,graphPage*6+6);
 const records=edges().filter(r=>r.from===root.id||r.target===root.id);
 const point=i=>{const a=2*Math.PI*i/group.length-.33;return [50+41*Math.cos(a),50+40*Math.sin(a)]};
 const node=(e,[x,y],center)=>btn(center?'read':'recenter','<span>'+picture(hero(e)?.src||'observatory/planet1.webp','',crop(hero(e)))+'</span><b>'+escape(e.name)+'</b>',e.id,'class="vertex '+(center?'core':'')+'" style="left:'+x+'%;top:'+y+'%"');
 out.innerHTML=stamp('CONSTELLATIONS','关联图谱',editable()&&!root.archived&&all().length>1?btn('relation','＋ 记录关系',root.id):'')+
 '<div class="web-layout"><div class="network">'+group.map((e,i)=>{
  const [x,y]=point(i),r=records.filter(r=>r.target===e.id||r.from===e.id).at(-1);
  const angle=Math.atan2(y-50,x-50)*180/Math.PI;
  return '<i class="thread '+(!r?.plain&&r.from!==root.id?'inverse':'')+'" style="--angle:'+angle+'deg"></i><em style="left:'+(50+.55*(x-50))+'%;top:'+(50+.55*(y-50))+'%">'+escape(r?.name)+'</em>'+node(e,[x,y]);
 }).join('')+node(root,[50,50],true)+'</div><div class="ledger">'+choose('聚焦档案','focusEntity',choices(),root.id)+
 (pages>1?btn('graph-next','下一组 '+(graphPage+1)+' / '+pages):'')+
 (records.map(r=>'<article><small>'+escape(r.when||'')+'</small><div>'+btn('recenter',escape(getEntity(r.from).name),r.from)+' '+(r.plain?'—':'→')+' '+btn('recenter',escape(getEntity(r.target).name),r.target)+'</div><b>'+escape(r.name)+'</b><p>'+escape(r.note)+'</p>'+(!r.plain&&canEdit(getEntity(r.from))?btn('relation','编辑关系',r.from,'data-link="'+escape(r.id)+'"'):'')+'</article>').join('')||'<p>还没有关联，选择上方其他档案或新增关系。</p>')+'</div></div>';
 out.querySelector('select').onchange=event=>{graphId=event.target.value;graphPage=0;renderTab()};
}
function ideas(out){
 const notes=currentBook().ideas||[];
 const query=$('#query').value.trim().toLowerCase();const group=notes.filter(o=>[o.name,o.note].join(' ').toLowerCase().includes(query)).filter(o=>ideaTab==='free'?!o.links.length:ideaTab==='linked'?o.links.length:true);
 out.innerHTML=stamp('FRAGMENTS','灵感池',editable()?btn('idea','＋ 记下灵感'):'')+
 '<div class="subnav">'+[['','全部'],['free','未归属'],['linked','已关联']].map(([k,v])=>btn('idea-filter',v,k,'aria-pressed="'+(k===ideaTab)+'"')).join('')+'</div><div class="scraps">'+
 (group.slice().reverse().map(o=>'<section>'+(o.image?picture(o.image):'')+'<div><small>✧　'+escape(o.when||'灵感手记')+'</small><h3>'+escape(o.name)+'</h3><p>'+escape(o.note)+'</p>'+attached(o.links)+(editable()?btn('idea',icon('pen')+'整理',o.id):'')+'</div></section>').join('')||'<p>这里可以先收下还没有归属的台词、画面和想法。</p>')+'</div>';
}
function chronology(out){
 const events=all().flatMap(e=>(e.moments||[]).map(m=>({...m,owner:e}))).sort((a,b)=>a.order-b.order);
 const diffs=currentBook().history.flatMap(h=>(h.diffs||[]).map(d=>({...d,at:h.at})));
 out.innerHTML=stamp('CHRONICLE','时间线',editable()&&all().some(canEdit)?btn('moment','＋ 添加节点'):'')+
 '<div class="subnav">'+[['fiction','故事历程'],['design','设计演变']].map(([k,v])=>btn('time-tab',v,k,'aria-pressed="'+(timeTab===k)+'"')).join('')+'</div><div class="epochs">'+
 (timeTab==='fiction'?events.map(m=>'<article><time>'+escape(m.when||m.order)+'</time><h3>'+escape(m.name)+'</h3><p>'+escape(m.note)+'</p>'+btn('read',escape(m.owner.name)+' ↗',m.owner.id)+(canEdit(m.owner)?btn('moment','编辑',m.id,'data-owner="'+escape(m.owner.id)+'"'):'')+'</article>'):
 diffs.map(d=>'<article><time>'+date(d.at)+'</time><h3>'+escape(d.name)+' · '+escape(d.label)+'</h3><div class="delta"><p>原稿<br>'+escape(d.before||'空白')+'</p><p>现稿<br>'+escape(d.after||'空白')+'</p></div><p>'+escape(d.reason)+'</p></article>')).join('')+
 (!(timeTab==='fiction'?events:diffs).length?'<p>暂无记录。故事节点由你编排，正文修改会自动留下前后对照。</p>':'')+'</div>';
}
function gallery(e){
 const list=arts(e);
 if(!list[artIndex])artIndex=Math.max(0,list.findIndex(item=>item.id===hero(e)?.id));
 const a=list[artIndex],b=list[compare],selected=b?compare:artIndex;
 const controls=list.length>1;
 const card=(item,i)=>`<section class="canvas"><div class="drawing">
 ${btn('enlarge',picture(item.src,item.name),String(i),'class="plate" aria-label="放大 '+escape(item.name)+'"')}
 ${(item.pins||[]).map((p,j)=>btn('pin',String(j+1),String(j),'class="pin" style="left:'+p.x+'%;top:'+p.y+'%" data-art="'+i+'" title="'+escape(p.text)+'" aria-label="'+escape(p.text)+'"')).join('')}
 </div></section>`;
 const label=item=>escape([item.phase,item.name].filter(Boolean).join('　/　'));
 const step=n=>btn('step-art',n<0?'←':'→',String(n),'aria-label="'+(n<0?'上一幅':'下一幅')+'"');
 return `<div class="gallery ${b?'comparing':''} ${!a?'vacant':b||a.pins?.length?'fit':''}" aria-label="画稿">
 ${a?'<div class="canvases">'+card(a,artIndex)+(b?card(b,compare):'')+'</div>':''}
 <div class="art-tools">
 <p class="pinText" role="status"></p>
 ${a?'<div class="legend" aria-live="polite">'+label(a)+(b?'　·　'+label(b):'')+'</div>':''}
 ${(b?.note||a?.note)?'<p class="art-note">'+escape([a?.note,b?.note].filter(Boolean).join('\n'))+'</p>':''}
 <div class="film">
 ${controls?`<div class="pages">${step(-1)}<span>${String(selected+1).padStart(2,'0')}　/　${String(list.length).padStart(2,'0')}</span>${step(1)}</div>`:''}
 ${controls?btn('compare',b?'结束对照':'并排对照'):''}
 ${canEdit(e)&&!b?(a?btn('art',e.kind==='world'?'标记地点':'标注与裁切',String(artIndex)):'')+btn('art','＋ 加图'):''}
 </div>
 ${controls?`<div class="thumbs">${list.map((item,i)=>btn('pick',picture(item.src,item.name),String(i),'aria-pressed="'+(i===selected)+'" title="'+escape(item.name)+'"'+(b&&i===artIndex?' disabled':''))).join('')}</div>`:''}
 </div></div>`;
}
// Only unmarked portraits can bleed off the page. Pins stay on the original image.
function arrangeArt(){
 const area=reader.querySelector('.gallery');
 const image=area.querySelector('.plate img');
 if(!image||area.classList.contains('comparing'))return;
 const fit=()=>{
   if(!area.isConnected)return;
   if(image.naturalWidth>=image.naturalHeight){
     area.classList.add('fit');
     if(reader.dataset.kind==='story'&&!area.querySelector('.pin'))area.classList.add('landscape');
   }
   if(area.classList.contains('fit')){
     const backdrop=image.cloneNode();
     backdrop.className='haze';backdrop.alt='';area.prepend(backdrop);
   }
 };
 if(image.complete&&image.naturalWidth)fit();else image.addEventListener('load',fit,{once:true});
}
async function fileData(file){
 if(!file?.size)return '';
 if(file.size>2097152||!/^image\/(png|webp|gif|jpeg)$/.test(file.type))throw Error('每张图片限 2 MB，支持 PNG、JPEG、GIF、WebP');
 return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('图片读取失败'));r.readAsDataURL(file)});
}
const upload='<label>选择图片（每张 2 MB 以内）<input name="asset" type="file" accept="image/png,image/jpeg,image/webp,image/gif"></label>';

let page=0,mode='map',filter='',current,noticeTimer;
function notify(message){
 clearTimeout(noticeTimer);$('#notice').textContent=message;
 if(message)noticeTimer=setTimeout(()=>$('#notice').textContent='',5200);
}
const isDemo=()=>!project||project===demo;
const currentBook=()=>project||demo;
const all=()=>currentBook().entities;
const related=e=>{const ids=new Set(edges().flatMap(r=>r.from===e.id?[r.target]:r.target===e.id?[r.from]:[]));return all().filter(x=>ids.has(x.id))};
const cover=e=>escape(hero(e)?.src||'observatory/planet'+kinds.indexOf(e.kind)+'.webp');
const btn=(a,label,id='',attr='')=>'<button type="button" data-action="'+a+'" data-id="'+escape(id)+'" '+attr+'>'+label+'</button>';
function change(t,id=''){
 if(tab!==t)graphId='';tab=t;entityId=id;filter='';page=0;mode='map';$('#query').value='';render();
}
function show(d){if(!d.open)d.showModal();d.scrollTop=0}
function shelf(){
 $('#manage').innerHTML='<div class="actions">'+(editable()?btn('save-version','保存全馆版本')+btn('export','导出备份')+btn('markdown','导出阅读版')+btn('import','导入备份')+btn('connect','AI 编辑接入'):'')+btn('demo',isDemo()?'返回档案馆':'浏览示例')+'</div>';
 show($('#shelf'));
}
function render(){
 $('#sample').hidden=!isDemo();
 $('.foot [data-action=connect]').hidden=isDemo();

 $('#rail').innerHTML=Object.keys(names).map((key,i)=>(i===4?'<hr>':'')+`<button data-tab="${key}" aria-current="${key===tab}" title="${names[key]}">${icon(key)}<span>${names[key]}</span></button>`).join('');
 document.body.classList.toggle('inside',tab!=='overview');
 $('#add').hidden=!editable();
 $('#add').title='新增'+(M.kinds[tab]||'档案');
 if($('#shelf').open)shelf();
 redraw();
 renderTab();
}
function routes(){
 return `<svg class="routes" viewBox="0 0 1000 720" preserveAspectRatio="none" aria-hidden="true">
 <defs><radialGradient id="pearl" cx="60%" cy="70%"><stop stop-color="#f4d7c6"/><stop offset=".58" stop-color="#968598"/><stop offset=".9" stop-color="#54586e"/><stop offset="1" stop-color="#ffe3d6"/></radialGradient></defs>
 <g class="trails" fill="none" stroke="#ffe0ba">
 <ellipse cx="519" cy="314" rx="535" ry="197" transform="rotate(-19 519 314)" pathLength="1000"/>
 <ellipse cx="507" cy="295" rx="468" ry="260" transform="rotate(53 507 295)" pathLength="1000"/></g>
 <g fill="none" stroke="#f6d0b5" opacity=".52"><ellipse cx="519" cy="314" rx="535" ry="197" transform="rotate(-19 519 314)"/>
 <ellipse cx="507" cy="295" rx="468" ry="260" transform="rotate(53 507 295)"/>
 <ellipse cx="501" cy="296" rx="354" ry="332" transform="rotate(-35 501 296)"/>
 <path d="M-70 215Q370 430 970 214M170 -10Q600 265 1100 72"/></g>
 ${[[101,282,16],[227,221,12],[350,171,23],[465,100,20],[609,354,25],[747,263,14],[938,232,21],[34,151,17],[980,85,18],[801,104,16],[158,397,29],[311,426,11],[494,301,8],[715,446,6],[583,548,9],[450,503,4]].map(([x,y,r],i)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#pearl)" style="--i:${i}"/>`).join('')}</svg>`
}
function globe(e,i,overview){
 const {name,kind,id}=e;
 const english={world:'Worldbuilding',character:'Characters',story:'Story'};
 const sub=overview?english[kind]:e.tags?.slice(0,2).join(' · ')||M.kinds[kind];
 return `<button class="planet p${i}" data-action="${overview?'enter':'focus'}" data-id="${escape(id)}" style="--i:${i}" title="${escape(name)}">
 <span class="glass"><img style="${crop(hero(e))}" src="${cover(e)}" alt="" referrerpolicy="no-referrer"></span>
 <span class="caption"><b>${escape(name)}</b><small>${escape(sub)}</small></span></button>`
}
function row(e){return btn('read',`<img src="${cover(e)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${escape(e.name)}<small>${M.kinds[e.kind]}　${escape(e.tags?.join(' · '))}</small></span>${icon('next')}`,e.id)}
function renderTab(){
 const out=$('#stage'),p=currentBook(),q=$('#query').value.trim().toLowerCase();
 const special=(!q||tab==='ideas')&&({related:graph,ideas,chronicle:chronology})[tab];
 $('#query').placeholder=tab==='ideas'?'搜索灵感与台词…':'搜索人物、故事、设定…';
 document.body.dataset.view=q?'search':tab;
 $('#stage').scrollTop=0;
 if(special){out.className='studio '+tab;$('#detail').innerHTML='';return special(out)}
 const overview=tab==='overview'&&!q;
 if(!q&&['versions','history'].includes(tab)){
  out.className='records';out.innerHTML=stamp(tab==='history'?'REVISION LOG':'EDITIONS',names[tab],tab==='versions'&&editable()?btn('save-version','＋ 保存版本'):'');
  $('#detail').innerHTML='';
  const container=document.createElement('div');out.append(container);
  return timeline(p,container);
 }
 const group=all().filter(e=>q||(tab==='archived'?e.archived:!e.archived)).filter(e=>q?[e.name,e.summary,...(e.tags||[]),...e.fields.flatMap(f=>[f.label,f.value])].some(v=>v.toLowerCase().includes(q)):isKind(tab)?e.kind===tab:tab==='favorites'?e.favorite:true);
 const tags=[...new Set(group.flatMap(e=>e.tags||[]))];
 const items=group.filter(e=>!filter||e.tags?.includes(filter));
 const list=q||mode==='list'||['tags','related','archived'].includes(tab);
 if(page*6>=items.length)page=0;
 const featured=overview&&(items.find(e=>hero(e)?.src)||items.find(e=>e.summary||e.fields.some(f=>f.value)));
 const active=items.find(e=>e.id===entityId)||featured||items[page*6]||items[0];
 current=active;
 const title=q?'搜索结果':names[tab];
 out.className=overview?'overview':'collection';
 const map=overview?kinds.map(kind=>({id:kind,kind,name:M.kinds[kind]})):items.slice(page*6,page*6+6);
 if(!overview&&map.includes(active))map.unshift(...map.splice(map.indexOf(active),1));
 const filters=!overview&&!q&&tags.length?`<div class="filters">${['',...tags].map(t=>btn('filter',escape(t||'全部')+' <small>'+group.filter(e=>!t||e.tags?.includes(t)).length+'</small>',t,'aria-pressed="'+(t===filter)+'"')).join('')}</div>`:'';
 const paging=items.length>6&&!list&&!overview?btn('prev','‹','', 'aria-label="上一组"')+(page+1)+' / '+Math.ceil(items.length/6)+btn('next','›','','aria-label="下一组"'):'';
 const toggle=!overview&&!q&&!['related','archived','tags'].includes(tab)?btn('toggle',icon(list?'world':'list')+(list?'星图':'列表')):'';
 out.innerHTML=(overview?'':`<h1>${icon(q?'search':tab)}${title}<small> / ${q?items.length:({story:'Story',world:'Worldbuilding',character:'Characters'})[tab]||items.length}</small></h1>`)+
 (list?`<section class="rows">${items.map(e=>row(e)+(tab==='related'&&!q?'<div class="links">'+(related(e).map(x=>btn('read',escape(x.name),x.id)).join('')||'暂无关联')+'</div>':'')).join('')}</section>`:
 '<div class="cosmos">'+routes()+map.map((e,i)=>globe(e,i,overview)).join('')+'</div>')+
 (!items.length&&!overview?`<div class="empty"><i>${icon(q?'search':tab)}</i>${q?'没有找到匹配的内容':tab==='favorites'?'点亮档案上的星标，就能在这里找到它。':tab==='archived'?'在档案详情中选择「归档」，就能把完成的作品收在这里。':tab==='tags'?'新建档案并添加标签，即可在这里分类浏览。':'还没有'+title+'档案'}${!q&&isKind(tab)&&editable()?btn('new-item','＋ 新增'+title):''}</div>`:'')+
 `<div class="dock">${filters}${paging}${toggle}</div>`;
 preview(active,overview);
}
function preview(e,overview){
 const box=$('#detail');
 box.scrollTop=0;
 if(!e&&!overview){box.innerHTML='';return}
 if(!e){box.innerHTML=`<h2>OC 档案馆</h2><p>${escape('从一个人物、一段故事，或一处风景开始。')}</p>`+(editable()?btn('new-item','＋ 新建档案'):'');return}
 const stats=M.stats({entities:[e]});
 const link=(act,k,label)=>btn(act,icon(k)+'<span>'+label+'</span>'+icon('next'),e.id);
 box.innerHTML=`<div class="portrait"><button class="view-cover" data-action="read" aria-label="打开详情" data-id="${escape(e.id)}"><img style="${crop(avatar(e))}" src="${escape(avatar(e)?.src)||cover(e)}" alt="" referrerpolicy="no-referrer"></button>${canEdit(e)?btn('star',icon('favorites'),'','aria-label="收藏档案" aria-pressed="'+!!e.favorite+'"'):''}</div>
 <h2>${escape(e.name)}</h2><div class="chips">${[M.kinds[e.kind],...(e.tags||[])].map(t=>'<span>'+escape(t)+'</span>').join('')}</div>
 <p>${escape(e.summary||e.fields.find(f=>f.value)?.value||'尚未写下概况')}</p>
 <div class="menu">${link('read',e.kind,M.kinds[e.kind]+'概览')+link('entries','story','内容条目 · '+stats.fields)+link('links','related','关联档案 · '+related(e).length)+link('progress','versions','已确定 · '+stats.confirmed+' / '+stats.fields)}</div>
 `;
}
const reader=$('#reader');
const narrowReader=matchMedia('(max-width:900px)');
function placeGallery(){
 const gallery=reader.querySelector('.gallery');
 if(!gallery)return;
 if(narrowReader.matches) $('.paper').prepend(gallery);
 else $('.paper').before(gallery);
}
narrowReader.addEventListener('change',placeGallery);
let chapterFilter='', readerOrigin=null;
const canEdit=e=>editable()&&!e.archived;
const motionOK=()=>!document.body.classList.contains('paused')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function read(e,part='read',push=true){
 if(!e)return;
 artIndex=-1;compare=-1;reader.classList.remove('immersed');reader.scrollTop=0;
 let transitionStar;
 if(!reader.open&&motionOK()){
   const star=document.querySelector('.planet.p0 .glass');
   if(star&&current===e&&tab!=='overview'){
    const box=star.getBoundingClientRect(),ghost=star.cloneNode(true);
    ghost.style.cssText='position:fixed;inset:auto;left:'+box.left+'px;top:'+box.top+'px;width:'+box.width+'px;height:'+box.height+'px;animation:none;pointer-events:none;z-index:99';
    transitionStar=ghost;
   }
 }
 const hash='#entry/'+encodeURIComponent(e.id);
 if(push&&location.hash!==hash){
   if(reader.open)history.replaceState({...history.state,scroll:$('.paper').scrollTop},'',location.href);
   history.pushState({reader:true},'',hash);
 }
 if(!reader.open)readerOrigin=document.activeElement;
 else if(motionOK())reader.querySelector('.paper')?.getAnimations().forEach(a=>a.cancel());
 chapterFilter='';
 drawReader(e);
 show(reader);
 if(transitionStar){
   reader.append(transitionStar);
   transitionStar.animate([{opacity:.92},{opacity:0,transform:'scale(4)'}],{duration:520,easing:'cubic-bezier(.22,.72,.25,1)'}).finished.finally(()=>transitionStar.remove());
 }
 reader.querySelector('.paper').scrollTop=0;
 if(motionOK())$('.paper').animate([{opacity:.55,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'});
 if(part==='links'||part==='progress'||part==='entries')jump(part,false);
 reader.querySelector('.back').focus({preventScroll:true});
}
function jump(id,animate=true){
 const dest=reader.querySelector('#'+id);
 if(!dest)return;
 const paper=$('.paper');
 const offset=id==='progress'?0:$('.index').offsetHeight;
 const top=id==='intro'?0:paper.scrollTop+dest.getBoundingClientRect().top-paper.getBoundingClientRect().top-offset-12;
 paper.scrollTo({top,behavior:animate&&motionOK()?'smooth':'instant'});
}
function leave(){
 if(history.state?.reader)return history.back();
 history.replaceState(null,'',location.pathname+location.search);
 routeReader();
}
function routeReader(){

 const e=all().find(x=>'#entry/'+encodeURIComponent(x.id)===location.hash);
 if(e){read(e,'read',false);$('.paper').scrollTop=history.state?.scroll||0;return;}
 reader.close();reader.replaceChildren();readerOrigin?.focus({preventScroll:true});
}
reader.addEventListener('cancel',event=>{
 event.preventDefault();
 if(compare>=0)return $('.gallery [data-action=compare]').click();
 if(reader.classList.contains('immersed'))return $('.binding [data-action=reading]').click();
 leave();
});
window.addEventListener('popstate',routeReader);
const labels={character:['Character','人物志'],story:['Story','故事集'],world:['Worldbuilding','世界志']};
function drawReader(e){
 const s=M.stats({entities:[e]}),links=related(e),[en,cn]=labels[e.kind];
 reader.dataset.id=e.id;
 reader.dataset.kind=e.kind;

 const chips=[...(e.archived?['已归档']:[]),...(e.tags||[])].map(t=>'<span>'+escape(t)+'</span>').join('');
 const edit=canEdit(e);
 const notes=(currentBook().ideas||[]).filter(o=>o.links.includes(e.id));
 const milestones=(e.moments||[]).slice().sort((a,b)=>a.order-b.order);

 reader.innerHTML=`
 <div class="folio">
 <div class="binding"><i class="book-progress"></i>
 ${btn('leave','←　返回','', 'class="back"')}
 <span class="folio-kind">OC 档案馆　 /　 ${en}</span>
 <div>${e.kind==='story'?btn('reading',reader.classList.contains('immersed')?'退出阅读':'沉浸阅读'):''}${edit?btn('edit-entity',icon('pen')+'编辑档案',e.id):''}
 ${editable()?btn(e.archived?'restore':'archive',e.archived?'恢复':'归档',e.id):''}</div>
 </div>
 ${gallery(e)}
 <div class="paper" tabindex="0" aria-label="档案正文">
 <section id="intro">
 <div class="chips"><span>${cn}</span>${chips}</div>
 <h2 id="reader-title" class="${e.name.length>8?'long':e.name.length>3?'medium':''}">${escape(e.name)}</h2>
 ${e.summary?'<p class="abstract'+(e.summary.length<60?' short':'')+'">'+escape(e.summary)+'</p>':''}
 </section>
 <div class="index" id="progress">
 <div class="contents">
 ${btn('scroll-toc','‹','-1','hidden aria-label="前面的条目"')}
 <nav class="toc" aria-label="档案目录"></nav>
 ${btn('scroll-toc','›','1','hidden aria-label="后面的条目"')}
 </div>
 <div class="facets">
 ${choose('','state',[['','全部 · '+s.fields],...Object.entries(M.statuses).map(([k,v])=>[k,v+' · '+e.fields.filter(f=>f.status===k).length])],chapterFilter)}
 ${edit?btn('add-field',e.kind==='story'?'＋ 写章节':'＋ 写条目',e.id):''}
 </div>
 </div>
 <section id="entries"></section>
 ${milestones.length?'<section class="milestones"><h3>故事历程</h3>'+milestones.map(m=>'<details><summary>'+escape(m.when)+'　'+escape(m.name)+'</summary><p>'+escape(m.note)+'</p></details>').join('')+'</section>':''}
 ${notes.length?'<section class="milestones"><h3>关联灵感</h3>'+notes.map(o=>'<details><summary>'+escape(o.name)+'</summary><p>'+escape(o.note)+'</p></details>').join('')+'</section>':''}
 <section id="links"><h3>${icon('related')} ${e.kind==='story'?'人物与舞台':e.kind==='world'?'居民与传说':'关系与经历'}</h3><div class="neighbors">${links.map(x=>row(x)+edges().filter(r=>!r.plain&&((r.from===e.id&&r.target===x.id)||(r.from===x.id&&r.target===e.id))).map(r=>'<small>'+escape(getEntity(r.from).name)+' → '+escape(getEntity(r.target).name)+' · '+escape(r.name)+' '+escape(r.when)+'</small>').join('')).join('')||(edit?btn('edit-entity','添加关联',e.id):'暂无关联')}</div></section>
 </div></div>`;
 placeGallery();
 arrangeArt();
 drawChapters(e);
 const select=$('.facets select');
 select.setAttribute('aria-label','按确定程度筛选');
 select.onchange=()=>{chapterFilter=select.value;drawChapters(e);jump('progress')};
 const paper=$('.paper');
 paper.onscroll=()=>{
 if(!paper.isConnected||!reader.open||reader.querySelector('.comparing'))return;
 const value=paper.scrollTop/Math.max(1,paper.scrollHeight-paper.clientHeight);
 $('.book-progress').style.transform='scaleX('+value+')';
 const line=paper.getBoundingClientRect().top+$('.index').offsetHeight+48;
 const toc=$('.toc');
 const buttons=[...toc.children];
 const active=buttons.findLast(b=>$('#'+b.dataset.id).getBoundingClientRect().top<=line)||buttons[0];
 if(!active.hasAttribute('aria-current')){
   toc.querySelector('[aria-current]')?.removeAttribute('aria-current');
   active.setAttribute('aria-current','true');
   if(active.offsetLeft<toc.scrollLeft||active.offsetLeft+active.offsetWidth>toc.scrollLeft+toc.clientWidth){
     toc.scrollLeft=active.offsetLeft-6;
   }
 }
 $('.index').classList.toggle('stuck',$('#intro').getBoundingClientRect().bottom<=paper.getBoundingClientRect().top+1);
 };
 requestAnimationFrame(()=>{if(paper.isConnected){syncContents();paper.onscroll()}});
}
function syncContents(){
 const toc=reader.querySelector('.toc');
 if(!toc||!toc.clientWidth)return;
 const controls=reader.querySelectorAll('[data-action=scroll-toc]');
 const overflow=toc.scrollWidth>toc.parentElement.clientWidth+1;
 for(const b of controls)b.hidden=!overflow;
 controls[0].disabled=toc.scrollLeft<2;
 controls[1].disabled=toc.scrollLeft+toc.clientWidth>=toc.scrollWidth-2;
}
window.addEventListener('resize',syncContents);
function drawChapters(e){

 const chapters=e.fields.map((f,i)=>({...f,i})).filter(f=>!chapterFilter||chapterFilter===f.status);
 const blank=f=>!chapterFilter&&!f.value&&!f.source&&!f.evidence&&f.status==='open';
 const filled=chapters.filter(f=>!blank(f)),empty=chapters.filter(blank);
 const number=i=>String(i+1).padStart(2,'0');
 const entry=f=>`<article id="chapter${f.i}">
 <div class="chapter-title">${/^第.+[章节回]/.test(f.label)?'':'<small>'+number(f.i)+'</small>'}<h3>${escape(f.label)}</h3>${status(f)}
 ${canEdit(e)?btn('field',icon('pen'),f.id,'title="编辑条目" aria-label="编辑条目" data-entity="'+escape(e.id)+'"'):''}</div>
 <p>${escape(f.value||'待补充')}</p>
 ${f.source||f.evidence?`<details><summary>讨论来源与依据</summary><blockquote>${escape(f.evidence)}<small>${escape(f.source)}</small></blockquote></details>`:''}</article>`;
 $('#entries').innerHTML=filled.map(entry).join('')+(empty.length?'<details class="blanks"><summary>待补充的空白条目 · '+empty.length+'</summary>'+empty.map(entry).join('')+'</details>':'')+(!chapters.length?'<p class="quiet">'+(chapterFilter?'暂无这类条目':'还没有写下内容。')+'</p>':'');
 $('.toc').innerHTML=filled.map(f=>btn('jump',escape(f.label),'chapter'+f.i,'title="'+escape(f.label)+'"')).join('')+
   (!filled.length?btn('jump','全部条目','entries'):'')+btn('jump','关联档案','links');
 $('.facets select').value=chapterFilter;
 $('.toc button').setAttribute('aria-current','true');
 $('.toc').onscroll=syncContents;
 requestAnimationFrame(syncContents);
}
function redraw(){
 if(!reader.open)return;
 const e=all().find(x=>x.id===reader.dataset.id);
 if(!e)return;
 const pos=$('.paper').scrollTop,tocPos=$('.toc').scrollLeft;
 drawReader(e);$('.paper').scrollTop=pos;$('.toc').scrollLeft=tocPos;
}

function timeline(p,out){

if(tab==='history'){out.innerHTML='<p class="help-note">记录最近 500 批修改。AI 确认的设定还会在条目中保留确认依据与来源。</p><div class="timeline">'+p.history.map(h=>`<article><time>${date(h.at)} · ${h.actor==='agent'?'AI 更新':'手动编辑'}</time><h4>${escape(h.note)}</h4><p>${h.changes.map(escape).join('\n')}</p>${h.source?`<p>来源：${escape(h.source)}</p>`:''}</article>`).join('')+'</div>'+(p.history.length?'':'<p class="empty-inline">还没有修改记录，新的设定会从这里留下足迹。</p>');return;}
out.innerHTML='<p class="help-note">保存某个阶段的完整设定，之后仍能继续设计。导入版本会追加副本，保留现有档案。</p>'+[...p.versions].reverse().map(v=>`<article class="version-row"><div class="edition-art">${v.document.entities.filter(e=>hero(e)).slice(0,3).map(e=>picture(hero(e).src)).join('')||icon('versions')}</div><div><h4>${escape(v.name)}</h4><p>${date(v.createdAt)} · ${v.document.entities.length} 份档案 · 修订 ${v.revision}</p></div><button data-action="version" data-id="${escape(v.id)}">查看版本 ↗</button></article>`).join('')+(p.versions.length?'':'<p class="empty-inline">完成一轮讨论后，选择「保存版本」为这段创作留一份底稿。</p>');}
function field(label,name,value='',type='input',extra=''){return `<label>${label}${type==='textarea'?`<textarea name="${name}" ${extra}>${escape(value)}</textarea>`:`<input name="${name}" value="${escape(value)}" ${extra}>`}</label>`;}
function openDialog(title,body,save,label='保存'){dialogSave=save;$('#dialog-title').textContent=title;$('#dialog-body').innerHTML=body;$('#dialog-error').textContent='';$('#save-dialog').hidden=!save;$('#save-dialog').textContent=label;$('#cancel-dialog').textContent=save?'取消':'关闭';$('#editor').showModal();}
function closeDialog(){$('#editor').close();dialogSave=null;$('#dialog-body').replaceChildren();}
$('#close-dialog').addEventListener('click',closeDialog);$('#cancel-dialog').addEventListener('click',closeDialog);$('#editor').addEventListener('cancel',()=>{dialogSave=null;$('#dialog-body').replaceChildren();});
$('#editor-form').addEventListener('submit',async event=>{
 event.preventDefault();if(!dialogSave)return;
 $('#save-dialog').disabled=true;
 try{await dialogSave(new FormData(event.target));closeDialog();}
 catch(e){$('#dialog-error').textContent=e.message;}
 finally{$('#save-dialog').disabled=false;}
});

function download(data,name,type='application/json'){const url=URL.createObjectURL(new Blob([typeof data==='string'?data:JSON.stringify(data,null,2)],{type})),a=document.createElement('a');a.href=url;a.download=name.replace(/[<>:"/\\|?*]/g,'_');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function exportDoc(p){return {format:'william-oc-archive',version:1,exportedAt:new Date().toISOString(),project:p};}
function markdown(p){
 const names=ids=>ids.map(id=>p.entities.find(e=>e.id===id)?.name).filter(Boolean).join('、');
 const notes=(list,fmt)=>(list||[]).map(fmt).join('\n\n')+'\n\n';
 return `# OC 档案馆\n\n`+p.entities.map(e=>`## ${M.kinds[e.kind]} · ${e.name}\n\n${e.summary}\n\n`+e.fields.map(f=>`### ${f.label} · ${M.statuses[f.status]}\n\n${f.value||'待补充'}\n\n${f.evidence?'确认依据：'+f.evidence+'\n\n':''}${f.source?'来源：'+f.source+'\n\n':''}`).join('')+
 notes(e.relations,r=>[r.when,r.name+' → '+names([r.target]),r.note].filter(Boolean).join(' · '))+
 notes(e.moments,m=>[m.when,m.name,m.note].filter(Boolean).join(' · '))+
 notes(e.gallery,a=>[a.phase,a.name,a.note,...a.pins.map(pin=>pin.text)].filter(Boolean).join(' · '))).join('\n')+
 (p.ideas?.length?'## 灵感池\n\n'+notes(p.ideas,o=>[o.name,o.note,names(o.links)].filter(Boolean).join('\n\n')):'');
}
function handoff(token){return `请在我们的 OC 讨论中及时更新以下档案。\n\n接口：${location.origin}/api/oc/library\n授权请求头：Authorization: Bearer ${token}\n协议说明：GET ${location.origin}/api/oc/guide\n\n${M.editorial}\n\n开始时先读取协议说明。每轮先GET读取现有档案和revision，按协议PATCH写入（expectedRevision、requestId、source、operations）。字段与档案使用GET返回的id。用户明确确认才标记confirmed，附evidence确认原话和source对话链接或名称+日期；未定方案用tentative，未知保持open。不虚构、不擅自归档。409时重新读取核对。保存后报告实际成功结果，不把口头答应当成保存。\n\n本机服务需要保持运行。地址只适用于同一台电脑上能发HTTP请求的AI工具；普通ChatGPT网页对话不能仅凭这段文字连接本机。密钥可读写整个档案馆，请勿公开或放入代码仓库。`;
}
async function connect(){openDialog('让讨论与档案接上',`<p class="api-warning">本机试用：适用于这台电脑上的 Codex 会话。仅发送网页链接不能授予编辑能力。ChatGPT 网页／手机接入需要另行部署线上服务并连接编辑工具。</p><p class="help-note">密钥可读取和编辑整个档案馆。生成后仅显示一次；再次生成会让旧密钥失效。接入说明包含密钥，请只交给你信任的会话。</p><div class="row-actions"><button type="button" id="generate-key">生成接入说明</button><button type="button" id="revoke-key">撤销现有 AI 授权</button></div><div id="handoff"></div><details><summary>LLM 编排规范</summary><p>${escape(M.editorial)}</p></details><details><summary>接口如何更新档案？</summary><p class="help-note">GET 读取；PATCH 提交一批修改。保存采用版本检查，冲突返回 409。AI 标记已确定的条目必须有确认依据与讨论来源。</p><pre>${escape(`GET ${location.origin}/api/oc/guide\nGET ${location.origin}/api/oc/library\nPATCH 同一地址\nAuthorization: Bearer <档案馆密钥>\nContent-Type: application/json\n\n${JSON.stringify({expectedRevision:project.revision,requestId:'每批唯一的请求标识',source:'对话名称 / 日期',operations:[{op:'entity.add',kind:'character',name:'用户指定的角色名'}]},null,2)}`)}</pre></details>`,null);$('#generate-key').addEventListener('click',async()=>{const b=$('#generate-key');b.disabled=true;try{const {token}=await api('/key','POST',{});const text=handoff(token);$('#handoff').innerHTML='<p class="help-note">说明已生成。复制后即可交给本机的其他 Codex 会话。</p><pre id="handoff-text"></pre><button type="button" id="copy-handoff">复制接入说明</button>';$('#handoff-text').textContent=text;$('#copy-handoff').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(text);$('#copy-handoff').textContent='已复制';}catch{$('#copy-handoff').textContent='请选中上面的文字复制';}});b.textContent='重新生成（旧密钥将失效）';}catch(e){$('#dialog-error').textContent=e.message;}finally{b.disabled=false;}});$('#revoke-key').addEventListener('click',async()=>{try{await api('/key','DELETE');$('#handoff').innerHTML='<p class="help-note">档案馆的 AI 授权已撤销。</p>';}catch(e){$('#dialog-error').textContent=e.message;}});}
async function action(name,node){
 const id=node.dataset.id,e=all().find(x=>x.id===(node.dataset.entity||id));

 switch(name){
case 'recenter':graphId=id;graphPage=0;return renderTab();
case 'graph-next':graphPage++;return renderTab();
case 'idea-filter':ideaTab=id;return renderTab();
case 'time-tab':timeTab=id;return renderTab();
case 'idea':{
 const o=currentBook().ideas?.find(x=>x.id===id);
 return openDialog(o?'整理灵感':'记下灵感',field('题名','name',o?.name,'input','required')+field('片段或台词','note',o?.note,'textarea')+upload+'<details class="checkboxes"><summary>关联档案</summary>'+choices().map(([key,v])=>'<label><input type="checkbox" name="links" value="'+escape(key)+'" '+(o?.links.includes(key)?'checked':'')+'>'+escape(v)+'</label>').join('')+'</details>',async f=>{
 await update([{op:'idea.save',id:o?.id,name:f.get('name'),note:f.get('note'),image:await fileData(f.get('asset'))||o?.image||'',links:f.getAll('links')}]);
 ideaTab='';renderTab();
 });
}
case 'relation':{
 const r=e.relations?.find(x=>x.id===node.dataset.link);
 return openDialog((r?'编辑关系 · ':'记录关系 · ')+e.name+' →',choose('指向','target',choices(id),r?.target)+field('关系或情感','name',r?.name,'input','required placeholder="例如：隐瞒身世、师徒、寄信给"')+field('发生阶段','when',r?.when)+field('转变与缘由','note',r?.note,'textarea'),f=>update([{op:'relation.save',entityId:id,id:r?.id,...Object.fromEntries(f)}]));
}
case 'moment':{
 const owner=getEntity(node.dataset.owner),m=owner?.moments?.find(x=>x.id===id);
 return openDialog('时间线节点',(owner?'<p>'+escape(owner.name)+'</p>':choose('所属档案','entityId',all().filter(canEdit).map(x=>[x.id,x.name])))+field('事件','name',m?.name,'input','required')+field('时间或年代','when',m?.when)+field('排序值，按从小到大排列','order',m?.order??0,'input','type="number" step="any" required')+field('经过','note',m?.note,'textarea'),f=>update([{op:'moment.save',...Object.fromEntries(f),entityId:owner?.id||f.get('entityId'),id:m?.id,order:Number(f.get('order'))}]));
}
case 'step-art':case 'pick':case 'compare':{
 const owner=getEntity(reader.dataset.id),list=arts(owner);
 const pairing=compare>=0;
 let next=Number(id);
 if(name==='step-art'){
   const step=i=>(i+Number(id)+list.length)%list.length;
   next=step(pairing?compare:artIndex);
   if(pairing&&next===artIndex)next=step(next);
 }
 if(name==='compare')compare=pairing?-1:(artIndex+1)%list.length;
 else if(pairing)compare=next;
 else artIndex=next;
 $('.gallery').outerHTML=gallery(owner);
 if(narrowReader.matches&&compare>=0)$('.paper').scrollTop=0;
 arrangeArt();
 const selected=$('.thumbs [aria-pressed=true]');
 if(selected)selected.parentElement.scrollLeft=selected.offsetLeft-selected.parentElement.clientWidth/2;
 const focus=name==='pick'?selected:reader.querySelector('[data-action="'+name+'"][data-id="'+id+'"]');
 focus?.focus({preventScroll:true});
 syncContents();$('.paper').onscroll();return;
}
case 'pin':{
 const pin=arts(getEntity(reader.dataset.id))[Number(node.dataset.art)].pins[Number(id)];
 $('.pinText').textContent=(Number(id)+1)+'　'+pin.text;
 $('.pinText').scrollTop=0;$('.art-tools').scrollTop=0;return;
}
case 'enlarge':{
 const src=arts(getEntity(reader.dataset.id))[Number(id)].src;
 const d=$('#image-view');
 d.innerHTML=btn('dismiss','×','','aria-label="关闭大图"')+btn('magnify',picture(src),'','aria-label="切换放大"');
 d.classList.remove('full');show(d);return;
}
case 'art':{
 const owner=getEntity(reader.dataset.id),a=id===''?null:arts(owner)[Number(id)],pins=structuredClone(a?.pins||[]);
 const old=a?.id==='primary';
 const range=(label,key,min,max,value)=>'<label>'+label+'<input name="'+key+'" type="range" min="'+min+'" max="'+max+'" step=".1" value="'+value+'"></label>';
 const controls=a?'<div class="pinboard">'+picture(a.src)+'</div><p class="help-note">点图定位，填写说明。圆形预览用于星球和侧栏头像。</p><div id="markers"></div><div class="cutter"><div>'+picture(a.src)+'</div><section>'+range('横向','x',0,100,a.x??50)+range('纵向','y',0,100,a.y??50)+range('缩放','scale',1,4,a.scale??1)+'</section></div>':upload.replace('type="file"','type="file" required');
 openDialog(a?'画稿与标注':'添加画稿',controls+field('标题','name',a?.name,'input','required')+field('类别或版本','phase',a?.phase,'input','placeholder="立绘、表情、服装、旧版、废案…"')+field('记述','note',a?.note,'textarea')+'<label><span><input type="checkbox" name="cover" '+(!arts(owner).length||(a&&a.id===hero(owner)?.id)?'checked':'')+'> 设为星球封面</span></label><label><span><input type="checkbox" name="avatar" '+(a&&avatar(owner)?.id===a.id?'checked':'')+'> 设为侧栏头像</span></label>',async f=>{
 const op={op:'art.save',entityId:owner.id,id:old?undefined:a?.id,name:f.get('name'),src:a?.src||await fileData(f.get('asset')),note:f.get('note'),phase:f.get('phase'),cover:!!f.get('cover'),avatar:!!f.get('avatar'),pins};
 if(a)for(const k of ['x','y','scale'])op[k]=Number(f.get(k));
 artIndex=!a||old?(owner.gallery||[]).length:Number(id);compare=-1;
 await update([op,...(old?[{op:'entity.update',entityId:owner.id,image:''}]:[])]);
 });
 if(a){
 const board=$('.pinboard');
 const sync=()=>{const f=new FormData($('#editor-form'));$('.cutter img').style.cssText=crop({x:f.get('x'),y:f.get('y'),scale:f.get('scale')})};
 sync();$('.cutter').oninput=sync;
 function markers(){
 board.querySelectorAll('i').forEach(i=>i.remove());
 $('#markers').replaceChildren();
 pins.forEach((p,i)=>{
 const dot=document.createElement('i');dot.className='pin';dot.textContent=i+1;dot.style.cssText='left:'+p.x+'%;top:'+p.y+'%';board.append(dot);
 const line=document.createElement('div');
 line.innerHTML='<label>标注 '+(i+1)+'<input required maxlength="800" value="'+escape(p.text)+'"></label><button type="button" aria-label="移除标注">×</button>';
 line.querySelector('input').oninput=ev=>p.text=ev.target.value;
 line.querySelector('button').onclick=()=>{pins.splice(i,1);markers()};
 $('#markers').append(line);
 });
 }
 markers();board.onclick=ev=>{const rect=board.getBoundingClientRect();pins.push({x:(ev.clientX-rect.left)*100/rect.width,y:(ev.clientY-rect.top)*100/rect.height,text:''});markers();$('#markers div:last-child input').focus()};
 }
 return;
}
case 'reading':{
 const paper=$('.paper'),first=[...paper.querySelectorAll('article')].find(x=>x.getBoundingClientRect().bottom>paper.getBoundingClientRect().top);
 const atTop=paper.scrollTop<20;
 const offset=first?.getBoundingClientRect().top;
 const immersed=reader.classList.toggle('immersed');
 node.textContent=immersed?'退出阅读':'沉浸阅读';syncContents();
 if(!atTop&&first)paper.scrollTop+=first.getBoundingClientRect().top-offset;
 if(atTop)paper.scrollTop=0;
 paper.onscroll();return;
}
 case 'library':return shelf();
 case 'dismiss':return node.closest('dialog').close();
 case 'demo':location.href=location.pathname+(isDemo()?'':'?demo=1');return;
 case 'import':$('#import-file').click();return;
 case 'leave':return leave();
 case 'scroll-toc':{
   const toc=$('.toc');
   toc.scrollBy({left:Number(id)*toc.clientWidth*.8,behavior:motionOK()?'smooth':'instant'});return;
 }
 case 'jump':return jump(id);
 case 'zoom':{
   const d=$('#image-view');
   d.innerHTML=btn('dismiss','×','','aria-label="关闭大图"')+'<button type="button" data-action="magnify" aria-label="切换原始尺寸"><img referrerpolicy="no-referrer" src="'+cover(e)+'" alt="参考图"></button>';
   d.classList.remove('full');show(d);return;
 }
 case 'magnify':return $('#image-view').classList.toggle('full');

 case 'enter':return change(id);
 case 'focus':
   if(!isKind(tab)&&tab!=='favorites'&&tab!=='archived')return;
   if(current===e)return read(e,'read');
   {
     const positions=new Map([...document.querySelectorAll('.planet')].map(b=>[b.dataset.id,b.getBoundingClientRect()]));
     entityId=id;renderTab();
     if(!document.body.classList.contains('paused')&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
       for(const b of document.querySelectorAll('.planet')){
         b.style.animation='none';
         const from=positions.get(b.dataset.id),to=b.getBoundingClientRect();
         if(!from)continue;
         const x=from.x-to.x+(from.width-to.width)/2,y=from.y-to.y+(from.height-to.height)/2;
         b.animate([{transform:'translate('+x+'px,'+y+'px) scale('+from.width/to.width+')'},{transform:'none'}],{duration:560,easing:'cubic-bezier(.2,.72,.24,1)'});
       }
     }
     document.querySelector('.p0')?.focus({preventScroll:true});
     return;
   }
 case 'filter':filter=id;page=0;entityId='';return renderTab();
 case 'prev':case 'next':{
   const count=all().filter(x=>!x.archived&&((tab==='favorites'?x.favorite:x.kind===tab)&&(!filter||x.tags?.includes(filter)))).length;
   const pages=Math.ceil(count/6);page=(page+pages+(name==='next'?1:-1))%pages;entityId='';return renderTab();}
 case 'toggle':mode=mode==='list'?'map':'list';return renderTab();
 case 'read':case 'links':case 'progress':case 'entries':return read(e,name);
 case 'star':return update([{op:'entity.update',entityId:current.id,favorite:!current.favorite}]);
 case 'new-item':
   if(tab==='ideas')return action('idea',node);
   if(!editable())return;
   return openDialog('新建档案','<label>类别<select name="kind">'+kinds.map(k=>'<option value="'+k+'" '+(tab===k?'selected':'')+'>'+names[k]+'</option>').join('')+'</select></label>'+field('名称','name','','input','required maxlength="160"'),async f=>{
     const kind=f.get('kind');await update([{op:'entity.add',kind,name:f.get('name')}]);change(kind,project.entities.at(-1).id);read(current,'read');
   });

case 'edit-entity':openDialog('编辑'+M.kinds[e.kind]+'概况',field('名称','name',e.name,'input','required maxlength="160"')+field('概况','summary',e.summary,'textarea','maxlength="4000"')+field('标签，用逗号分隔','tags',(e.tags||[]).join('，'))+field('参考图网址（可选）','image',e.image.startsWith('data:')?'':e.image,'input','type="url" placeholder="https://…"')+'<label>或上传参考图（不超过 2 MB）<input type="file" name="imageFile" accept="image/png,image/jpeg,image/webp,image/gif"></label><p class="help-note">参考图保存在档案正文里；外部图片会由浏览器直接加载。未更换图片时保留现有图片。</p><label class="checkboxes"><span><input name="removeImage" type="checkbox"> 移除现有参考图</span></label><div class="checkboxes"><span class="help-note">关联人物、世界观或故事</span>'+project.entities.filter(x=>x.id!==e.id).map(x=>`<label><input type="checkbox" name="links" value="${escape(x.id)}" ${e.links.includes(x.id)?'checked':''}>${escape(x.name)}</label>`).join('')+'</div>',async f=>{let image=e.image;const file=f.get('imageFile');if(f.get('removeImage'))image='';else if(file?.size){if(file.size>2*1024*1024||!['image/png','image/jpeg','image/webp','image/gif'].includes(file.type))throw new Error('请选择不超过2MB的PNG/JPEG/WebP/GIF图片');image=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('无法读取图片'));r.readAsDataURL(file);});}else if(f.get('image'))image=f.get('image');await update([{op:'entity.update',entityId:e.id,name:f.get('name'),tags:f.get("tags").split(/[,，]/),summary:f.get('summary'),image,links:f.getAll('links')}]);});return;
case 'add-field':case 'field':{
 const f=e.fields.find(x=>x.id===id);
 return openDialog(e.name+' / '+(f?'编辑条目':'新增条目'),
 field('标题','label',f?.label,'input','required maxlength="120" placeholder="从这一段最在意的细节起笔"')+
 field('正文','value',f?.value,'textarea','maxlength="12000"')+
 '<label>确定程度<select name="status">'+Object.entries(M.statuses).map(([k,v])=>'<option value="'+k+'" '+((f?.status||'tentative')===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'+
 field('显示顺序','position',f?e.fields.indexOf(f)+1:e.fields.length+1,'input','type="number" min="1" required max="'+(e.fields.length+(f?0:1))+'"')+
 field('修改缘由（用于设计演变）','reason')+field('确认依据','evidence',f?.evidence,'textarea','maxlength="3000"')+field('讨论来源','source',f?.source),
 async data=>{
   const position=Number(data.get('position'))-1;
   await update([{op:f?'field.set':'field.add',entityId:e.id,fieldId:f?.id,...Object.fromEntries(data),position}]);
   chapterFilter='';drawChapters(all().find(x=>x.id===e.id));
   const target=$('#chapter'+position);if(target?.closest('details'))target.closest('details').open=true;
   jump('chapter'+position);
 });
}

case 'save-version':return openDialog('保存这一阶段的设计',field('版本名称','name','','input','required maxlength="160" placeholder="例如：人物轮廓第一版"')+'<p class="help-note">这会保存当前的完整设定，之后的修改不会改变这个版本。</p>',f=>update([{op:'snapshot',name:f.get('name')}]));
case 'archive':case 'restore':return update([{op:name,entityId:e.id}]);

case 'export':download(exportDoc(project),"OC档案馆"+'-档案备份.json');return;case 'markdown':download(markdown(project),"OC档案馆"+'-设定阅读版.md','text/markdown;charset=utf-8');return;case 'connect':return connect();
case 'version':{const v=currentBook().versions.find(v=>v.id===id);openDialog(v.name,`<p class="help-note">${date(v.createdAt)} · 保存版本，只读</p><div class="snapshot-content">${v.document.entities.map(e=>`<section><h3>${escape(e.name)}</h3><div class="version-gallery">${arts(e).map(a=>picture(a.src,a.name)).join('')}</div><p>${escape(e.summary)}</p>${e.fields.map(f=>`<h4>${escape(f.label)} ${status(f)}</h4><p>${escape(f.value||'待补充')}</p>`).join('')}</section>`).join('')}</div>${editable()?'<div class="row-actions"><button type="button" id="export-version">导出此版本</button><button type="button" id="copy-version">追加为副本</button></div>':''}`,null);if(!editable())return;$('#export-version').addEventListener('click',()=>download(exportDoc(v.document),project.title+'-'+v.name+'.json'));$('#copy-version').addEventListener('click',async()=>{try{await importCopy(exportDoc(v.document));closeDialog();}catch(e){$('#dialog-error').textContent=e.message;}});return;}
}}
document.addEventListener('click',event=>{
 const node=event.target.closest('[data-action],[data-tab]');if(!node||busy)return;

 if(node.dataset.tab)return change(node.dataset.tab);
 action(node.dataset.action,node).catch(fail);
});
$('#query').addEventListener('input',()=>{page=0;filter='';entityId='';render();});
$('#motion').onclick=()=>{
 const paused=document.body.classList.toggle('paused');
 const b=$('#motion');b.innerHTML=icon(paused?'play':'pause');b.title=paused?'继续星轨动效':'暂停星轨动效';b.setAttribute('aria-label',b.title);
};
document.addEventListener('visibilitychange',()=>document.body.classList.toggle('hidden',document.hidden));
document.addEventListener('error',event=>{
 const img=event.target;if(img instanceof HTMLImageElement&&!img.src.includes('/observatory/'))img.src='observatory/planet2.webp';
},true);
async function importCopy(value){
 const data=await api('/import','POST',value);
 project=data.project;
 $('#shelf').close();change('overview');notice('已追加档案副本');
}
$('#import-file').onchange=async event=>{
 try{
   const file=event.target.files[0];if(!file)return;
   await importCopy(JSON.parse(await file.text()));
 }catch(e){$('#shelf').close();fail(e)}finally{event.target.value=''}
};
async function poll(){
 const blocked=()=>stopped||busy||document.hidden||!!document.querySelector('dialog:not(#reader)[open]');
 if(blocked()||polling||isDemo())return;
 polling=true;
 try{
   const {revision}=await api('/revision');
   if(revision>project.revision&&!blocked()){
     const data=await api();
     if(blocked()||data.project.revision<=project.revision)return;
     project=data.project;render();notice('已同步其他会话的修改');
   }
   $('#connection').textContent='已连接本机档案库';
 }catch{$('#connection').textContent='连接暂时中断 · 正在重试'}
 finally{polling=false}
}

const dust=$('#dust');
 for(let n=0;n<62;n++){
   const mote=document.createElement('i');
   mote.style.cssText='left:'+Math.random()*100+'%;top:'+Math.random()*110+'%;--span:'+(9+Math.random()*18)+'s;--delay:-'+Math.random()*28+'s';
   dust.append(mote);
 }
 const timer=setInterval(poll,5000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)poll();});addEventListener('pagehide',()=>{clearInterval(timer);stopped=true;});addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
let skyFrame;
document.addEventListener('pointermove',ev=>{
 if(ev.pointerType!=='mouse'||skyFrame||document.hidden||document.querySelector('dialog[open]')||!motionOK())return;
 skyFrame=requestAnimationFrame(()=>{skyFrame=0;
 document.body.style.setProperty('--mx',(ev.clientX/innerWidth-.5)*24+'px');
 document.body.style.setProperty('--my',(ev.clientY/innerHeight-.5)*18+'px')});
});
addEventListener('pagehide',()=>cancelAnimationFrame(skyFrame));

async function start(){
 const url=new URL(location.href);
 url.searchParams.delete('project');history.replaceState(history.state,'',url);
 try{
   if(url.searchParams.has('demo'))project=demo;
   else{project=(await api()).project;online=true;}
 }catch{project=demo;notice('启动 start-local.cmd 后重新打开本机档案馆即可编辑。')}
 $('#connection').textContent=online?'已连接本机档案库':'只读示例';
 render();routeReader();
}
start();
})();
