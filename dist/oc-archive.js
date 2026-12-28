(()=>{'use strict';
const $=s=>document.querySelector(s),M=OCModel,escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])),date=s=>new Date(s).toLocaleString('zh-CN',{hour12:false}),short=s=>new Date(s).toLocaleDateString('zh-CN');
let project=null,tab='overview',entityId='',online=false,busy=false,dialogSave=null,polling=false,stopped=false;
const notice=notify;

async function api(path='',method='GET',body){const res=await fetch('/api/oc/library'+path,{method,headers:{'X-William-Local':'1',...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,cache:'no-store'});if(!res.headers.get('content-type')?.includes('application/json'))throw new Error('请用start-local.cmd 启动本机服务，再打开此页。');const data=await res.json();if(!res.ok){const e=new Error(data.error||'保存失败，请重试');e.status=res.status;throw e;}return data;}
function fail(e){notice(e.message||'暂时无法连接档案库，请检查本机服务。');}

async function update(operations,note){if(busy)throw new Error('正在保存，请稍候');busy=true;try{const data=await api('','PATCH',{expectedRevision:project.revision,requestId:crypto.randomUUID(),source:'档案馆手动编辑',note,operations});project=data.project;render();notice('已保存 · '+date(project.updatedAt));return data;}catch(e){if(e.status===409){const current=await api('').catch(()=>null);if(current){project=current.project;render();}e.message+='。你的输入仍保留在编辑框，请核对最新内容后再保存。';}throw e;}finally{busy=false;}}
const status=f=>`<span class="status ${f.status}">${M.statuses[f.status]}</span>`;
const editable=()=>!isDemo()&&online;
const names={overview:'总览',...M.kinds,favorites:'收藏',tags:'标签',history:'修改记录',related:'关联图谱',versions:'设计版本',archived:'已归档'};
const icons={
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
let page=0,mode='map',filter='',current,noticeTimer;
function notify(message){
 clearTimeout(noticeTimer);$('#notice').textContent=message;
 if(message)noticeTimer=setTimeout(()=>$('#notice').textContent='',5200);
}
const isDemo=()=>!project||project===demo;
const currentBook=()=>project||demo;
const all=()=>currentBook().entities;
const related=e=>all().filter(x=>e.links.includes(x.id)||x.links.includes(e.id));
const cover=e=>escape(e.image||'observatory/planet'+kinds.indexOf(e.kind)+'.webp');
const btn=(a,label,id='',attr='')=>'<button type="button" data-action="'+a+'" data-id="'+escape(id)+'" '+attr+'>'+label+'</button>';
function change(t,id=''){
 tab=t;entityId=id;filter='';page=0;mode='map';$('#query').value='';render();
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
 <span class="glass"><img src="${cover(e)}" alt="" referrerpolicy="no-referrer"></span>
 <span class="caption"><b>${escape(name)}</b><small>${escape(sub)}</small></span></button>`
}
function row(e){return btn('read',`<img src="${cover(e)}" alt="" loading="lazy" referrerpolicy="no-referrer"><span>${escape(e.name)}<small>${M.kinds[e.kind]}　${escape(e.tags?.join(' · '))}</small></span>${icon('next')}`,e.id)}
function renderTab(){
 const out=$('#stage'),p=currentBook(),q=$('#query').value.trim().toLowerCase();
 const overview=tab==='overview'&&!q;
 if(!q&&['versions','history'].includes(tab)){
  out.className='records';out.innerHTML='<h2>'+names[tab]+'</h2>';
  $('#detail').innerHTML='';
  const container=document.createElement('div');out.append(container);
  return timeline(p,container);
 }
 const group=all().filter(e=>q||(tab==='archived'?e.archived:!e.archived)).filter(e=>q?[e.name,e.summary,...(e.tags||[]),...e.fields.flatMap(f=>[f.label,f.value])].some(v=>v.toLowerCase().includes(q)):isKind(tab)?e.kind===tab:tab==='favorites'?e.favorite:true);
 const tags=[...new Set(group.flatMap(e=>e.tags||[]))];
 const items=group.filter(e=>!filter||e.tags?.includes(filter));
 const list=q||mode==='list'||['tags','related','archived'].includes(tab);
 if(page*6>=items.length)page=0;
 const featured=overview&&(items.find(e=>e.image)||items.find(e=>e.summary||e.fields.some(f=>f.value)));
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
 (!items.length&&!overview?`<div class="empty">${q?'没有找到匹配的内容':tab==='favorites'?'点亮档案上的星标，就能在这里找到它。':'这里还没有'+title}${!q&&isKind(tab)&&editable()?btn('new-item','＋ 新增'+title):''}</div>`:'')+
 `<div class="dock">${filters}${paging}${toggle}</div>`;
 preview(active,overview);
}
function preview(e,overview){
 const box=$('#detail');
 box.scrollTop=0;
 if(!e){box.innerHTML=`<h2>OC 档案馆</h2><p>${escape('从一个人物、一段故事，或一处风景开始。')}</p>`+(editable()?btn('new-item','＋ 新建档案'):'');return}
 const stats=M.stats({entities:[e]});
 const link=(act,k,label)=>btn(act,icon(k)+'<span>'+label+'</span>'+icon('next'),e.id);
 box.innerHTML=`<div class="portrait"><button class="view-cover" data-action="read" aria-label="打开详情" data-id="${escape(e.id)}"><img src="${cover(e)}" alt="" referrerpolicy="no-referrer"></button>${canEdit(e)?btn('star',icon('favorites'),'','aria-label="收藏档案" aria-pressed="'+!!e.favorite+'"'):''}</div>
 <h2>${escape(e.name)}</h2><div class="chips">${[M.kinds[e.kind],...(e.tags||[])].map(t=>'<span>'+escape(t)+'</span>').join('')}</div>
 <p>${escape(e.summary||e.fields.find(f=>f.value)?.value||'尚未写下概况')}</p>
 <div class="menu">${link('read',e.kind,M.kinds[e.kind]+'概览')+link('entries','story','内容条目 · '+stats.fields)+link('links','related','关联档案 · '+related(e).length)+link('progress','versions','已确定 · '+stats.confirmed+' / '+stats.fields)}</div>
 `;
}
const reader=$('#reader');
let chapterFilter='', readerOrigin=null;
const canEdit=e=>editable()&&!e.archived;
const motionOK=()=>!document.body.classList.contains('paused')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
function read(e,part='read',push=true){
 if(!e)return;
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
 reader.querySelector('.paper').scrollTop=0;
 if(motionOK())$('.paper').animate([{opacity:.55,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:360,easing:'ease-out'});
 if(part==='links'||part==='progress'||part==='entries')jump(part,false);
 reader.querySelector('.back').focus({preventScroll:true});
}
function jump(id,animate=true){
 const dest=reader.querySelector('#'+id);
 if(!dest)return;
 const paper=$('.paper');
 const top=id==='intro'?0:paper.scrollTop+dest.getBoundingClientRect().top-paper.getBoundingClientRect().top-20;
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
reader.addEventListener('cancel',event=>{event.preventDefault();leave()});
window.addEventListener('popstate',routeReader);
const labels={character:['Character','人物志'],story:['Story','故事集'],world:['Worldbuilding','世界志']};
function drawReader(e){
 const s=M.stats({entities:[e]}),links=related(e),[en,cn]=labels[e.kind];
 reader.dataset.id=e.id;
 const image=e.image?btn('zoom','<img src="'+cover(e)+'" alt="'+escape(e.name)+'参考图" referrerpolicy="no-referrer"><span>查看原图 ↗</span>',e.id,'class="plate"'):'';
 const chips=[...(e.archived?['已归档']:[]),...(e.tags||[])].map(t=>'<span>'+escape(t)+'</span>').join('');
 const edit=canEdit(e);
 reader.innerHTML=`
 <div class="folio">
 <div class="binding">
 ${btn('leave','‹　返回','', 'class="back"')}
 <span>${icon(e.kind)} ${cn}　/　${en}</span>
 <div>${edit?btn('edit-entity',icon('pen')+'编辑档案',e.id):''}
 ${editable()?btn(e.archived?'restore':'archive',e.archived?'恢复':'归档',e.id):''}</div>
 </div>
 <aside class="index">
 <div class="medallion"><img alt="" src="${cover(e)}" referrerpolicy="no-referrer"></div>
 <h2 id="reader-title">${escape(e.name)}</h2>
 <div class="chips">${chips}</div>
 <div class="toc"></div>
 </aside>
 <div class="paper" tabindex="0" aria-label="档案正文">
 <section id="intro">
 ${image}
 ${e.summary?'<p class="abstract">'+escape(e.summary)+'</p>':''}
 </section>
 <div id="progress">
 <div class="facets">${[['','全部',s.fields],['confirmed','已确定',s.confirmed],['tentative','讨论中',s.tentative],['open','待补充',s.open]].map(([k,v,n])=>btn('facet',v+' <small>'+n+'</small>',k,'aria-pressed="'+(k===chapterFilter)+'"')).join('')}</div>
 ${edit?btn('add-field','＋ 写条目',e.id):''}
 </div>
 <section id="entries"></section>
 <section id="links"><h3>${icon('related')} 关联档案</h3><div class="neighbors">${links.map(row).join('')||(edit?btn('edit-entity','添加关联',e.id):'暂无关联')}</div></section>
 </div></div>`;
 drawChapters(e);
}
function drawChapters(e){
 const chapters=e.fields.map((f,i)=>({...f,i})).filter(f=>!chapterFilter||chapterFilter===f.status);
 const blank=f=>!chapterFilter&&!f.value&&!f.source&&!f.evidence&&f.status==='open';
 const filled=chapters.filter(f=>!blank(f)),empty=chapters.filter(blank);
 const number=i=>String(i+1).padStart(2,'0');
 const entry=f=>`<article id="chapter${f.i}">
 <div class="chapter-title"><small>${number(f.i)}</small><h3>${escape(f.label)}</h3>${status(f)}
 ${canEdit(e)?btn('field',icon('pen'),f.id,'title="编辑条目" aria-label="编辑条目" data-entity="'+escape(e.id)+'"'):''}</div>
 <p>${escape(f.value||'待补充')}</p>
 ${f.source||f.evidence?`<details><summary>讨论来源与依据</summary><blockquote>${escape(f.evidence)}<small>${escape(f.source)}</small></blockquote></details>`:''}</article>`;
 $('#entries').innerHTML=filled.map(entry).join('')+(empty.length?'<details class="blanks"><summary>待补充的空白条目 · '+empty.length+'</summary>'+empty.map(entry).join('')+'</details>':'')+(!chapters.length?'<p class="quiet">'+(chapterFilter?'暂无这类条目':'还没有写下内容。')+'</p>':'');
 $('.toc').innerHTML=btn('jump',icon('story')+'档案概览','intro')+filled.map(f=>btn('jump','<small>'+number(f.i)+'</small><span>'+escape(f.label)+'</span>','chapter'+f.i)).join('')+btn('jump',icon('related')+'关联档案','links');
 reader.querySelectorAll('[data-action=facet]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===chapterFilter));
}
function redraw(){
 if(!reader.open)return;
 const e=all().find(x=>x.id===reader.dataset.id);
 if(!e)return;
 const pos=$('.paper').scrollTop,indexPos=$('.index').scrollTop;
 drawReader(e);$('.paper').scrollTop=pos;$('.index').scrollTop=indexPos;
}

function timeline(p,out){

if(tab==='history'){out.innerHTML='<p class="help-note">记录最近 500 批修改。AI 确认的设定还会在条目中保留确认依据与来源。</p><div class="timeline">'+p.history.map(h=>`<article><time>${date(h.at)} · ${h.actor==='agent'?'AI 更新':'手动编辑'}</time><h4>${escape(h.note)}</h4><p>${h.changes.map(escape).join('\n')}</p>${h.source?`<p>来源：${escape(h.source)}</p>`:''}</article>`).join('')+'</div>'+(p.history.length?'':'<p class="empty-inline">还没有修改记录，新的设定会从这里留下足迹。</p>');return;}
out.innerHTML='<p class="help-note">保存某个阶段的完整设定，之后仍能继续设计。导入版本会追加副本，保留现有档案。</p>'+[...p.versions].reverse().map(v=>`<article class="version-row"><div><h4>${escape(v.name)}</h4><p>${date(v.createdAt)} · 基于修订 ${v.revision}</p></div><button data-action="version" data-id="${escape(v.id)}">查看版本 ↗</button></article>`).join('')+(p.versions.length?'':'<p class="empty-inline">还没有保存版本。可以在完成一轮讨论后，保存一个设计阶段。</p>');}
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
function markdown(p){return `# OC 档案馆\n\n`+p.entities.map(e=>`## ${M.kinds[e.kind]} · ${e.name}\n\n${e.summary}\n\n`+e.fields.map(f=>`### ${f.label} · ${M.statuses[f.status]}\n\n${f.value||'待补充'}\n\n${f.evidence?'确认依据：'+f.evidence+'\n\n':''}${f.source?'来源：'+f.source+'\n\n':''}`).join('')).join('\n');}
function handoff(token){return `请在我们的 OC 讨论中及时更新以下档案。\n\n接口：${location.origin}/api/oc/library\n授权请求头：Authorization: Bearer ${token}\n协议说明：GET ${location.origin}/api/oc/guide\n\n${M.editorial}\n\n开始时先读取协议说明。每轮先GET读取现有档案和revision，按协议PATCH写入（expectedRevision、requestId、source、operations）。字段与档案使用GET返回的id。用户明确确认才标记confirmed，附evidence确认原话和source对话链接或名称+日期；未定方案用tentative，未知保持open。不虚构、不擅自归档。409时重新读取核对。保存后报告实际成功结果，不把口头答应当成保存。\n\n本机服务需要保持运行。地址只适用于同一台电脑上能发HTTP请求的AI工具；普通ChatGPT网页对话不能仅凭这段文字连接本机。密钥可读写整个档案馆，请勿公开或放入代码仓库。`;
}
async function connect(){openDialog('让讨论与档案接上',`<p class="api-warning">本机试用：适用于这台电脑上的 Codex 会话。仅发送网页链接不能授予编辑能力。ChatGPT 网页／手机接入需要另行部署线上服务并连接编辑工具。</p><p class="help-note">密钥可读取和编辑整个档案馆。生成后仅显示一次；再次生成会让旧密钥失效。接入说明包含密钥，请只交给你信任的会话。</p><div class="row-actions"><button type="button" id="generate-key">生成接入说明</button><button type="button" id="revoke-key">撤销现有 AI 授权</button></div><div id="handoff"></div><details><summary>LLM 编排规范</summary><p>${escape(M.editorial)}</p></details><details><summary>接口如何更新档案？</summary><p class="help-note">GET 读取；PATCH 提交一批修改。保存采用版本检查，冲突返回 409。AI 标记已确定的条目必须有确认依据与讨论来源。</p><pre>${escape(`GET ${location.origin}/api/oc/guide\nGET ${location.origin}/api/oc/library\nPATCH 同一地址\nAuthorization: Bearer <档案馆密钥>\nContent-Type: application/json\n\n${JSON.stringify({expectedRevision:project.revision,requestId:'每批唯一的请求标识',source:'对话名称 / 日期',operations:[{op:'entity.add',kind:'character',name:'用户指定的角色名'}]},null,2)}`)}</pre></details>`,null);$('#generate-key').addEventListener('click',async()=>{const b=$('#generate-key');b.disabled=true;try{const {token}=await api('/key','POST',{});const text=handoff(token);$('#handoff').innerHTML='<p class="help-note">说明已生成。复制后即可交给本机的其他 Codex 会话。</p><pre id="handoff-text"></pre><button type="button" id="copy-handoff">复制接入说明</button>';$('#handoff-text').textContent=text;$('#copy-handoff').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(text);$('#copy-handoff').textContent='已复制';}catch{$('#copy-handoff').textContent='请选中上面的文字复制';}});b.textContent='重新生成（旧密钥将失效）';}catch(e){$('#dialog-error').textContent=e.message;}finally{b.disabled=false;}});$('#revoke-key').addEventListener('click',async()=>{try{await api('/key','DELETE');$('#handoff').innerHTML='<p class="help-note">档案馆的 AI 授权已撤销。</p>';}catch(e){$('#dialog-error').textContent=e.message;}});}
async function action(name,node){
 const id=node.dataset.id,e=all().find(x=>x.id===(node.dataset.entity||id));
 switch(name){
 case 'library':return shelf();
 case 'dismiss':return node.closest('dialog').close();
 case 'demo':location.href=location.pathname+(isDemo()?'':'?demo=1');return;
 case 'import':$('#import-file').click();return;
 case 'leave':return leave();
 case 'jump':return jump(id);
 case 'facet':chapterFilter=id;drawChapters(all().find(x=>x.id===reader.dataset.id));return jump('progress');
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
 field('确认依据','evidence',f?.evidence,'textarea','maxlength="3000"')+field('讨论来源','source',f?.source),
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
case 'version':{const v=project.versions.find(v=>v.id===id);openDialog(v.name,`<p class="help-note">${date(v.createdAt)} · 保存版本，只读</p><div class="snapshot-content">${v.document.entities.map(e=>`<section><h3>${escape(e.name)}</h3><p>${escape(e.summary)}</p>${e.fields.map(f=>`<h4>${escape(f.label)} ${status(f)}</h4><p>${escape(f.value||'待补充')}</p>`).join('')}</section>`).join('')}</div><div class="row-actions"><button type="button" id="export-version">导出此版本</button><button type="button" id="copy-version">追加为副本</button></div>`,null);$('#export-version').addEventListener('click',()=>download(exportDoc(v.document),project.title+'-'+v.name+'.json'));$('#copy-version').addEventListener('click',async()=>{try{await importCopy(exportDoc(v.document));closeDialog();}catch(e){$('#dialog-error').textContent=e.message;}});return;}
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
