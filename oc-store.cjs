const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),model=require('./dist/oc-model.js');
const digest=value=>crypto.createHash('sha256').update(value).digest('hex');

function appendEntities(target,source){
  const ids=new Map(source.entities.map(e=>[e.id,crypto.randomUUID()]));
  for(const idea of source.ideas||[])(target.ideas??=[]).push({...idea,id:crypto.randomUUID(),links:idea.links.map(x=>ids.get(x)).filter(Boolean)});
  for(const e of source.entities){
    if(e.relations)e.relations=e.relations.filter(r=>ids.has(r.target)).map(r=>({...r,target:ids.get(r.target)}));
    target.entities.push({...e,id:ids.get(e.id),links:e.links.map(id=>ids.get(id)).filter(Boolean),
      archived:!!e.archived||source.stage==='archived'});
  }
}

function migrate(old){
  const [first,...others]=old.projects;
  const library=first||model.create({title:'OC 档案馆'});
  for(const e of library.entities)if(library.stage==='archived')e.archived=true;
  library.stage='draft';
  for(const other of others){
    appendEntities(library,other);
    library.versions.push(...other.versions);
    library.history.push(...other.history);
  }
  library.history.sort((a,b)=>b.at.localeCompare(a.at));
  if(others.length)library.revision++;
  // Never grant a previously scoped key access to other collections.
  const key=others.length?null:old.keys.find(k=>k.projectId===library.id);
  return {version:2,library:model.normalize(library),key:key?.hash||null};
}

function createStore(directory=path.resolve(__dirname,'.sites-runtime/oc-archive')){
  fs.mkdirSync(directory,{recursive:true});
  const file=path.join(directory,'archive.json');
  let db;
  if(fs.existsSync(file)){
    const raw=JSON.parse(fs.readFileSync(file,'utf8'));
    if(raw.version===1&&Array.isArray(raw.projects)&&Array.isArray(raw.keys)){
      db=migrate(raw);
      const backup=path.join(directory,'archive-v1.original.json');
      if(!fs.existsSync(backup))fs.copyFileSync(file,backup,fs.constants.COPYFILE_EXCL);
    }else if(raw.version===2&&Array.isArray(raw.library?.entities))db=raw;
    else throw new Error('无法识别档案格式，已停止写入');
  }else db=migrate({projects:[],keys:[]});
  function commit(next){
    const tmp=file+'.tmp';
    try{
      fs.writeFileSync(tmp,JSON.stringify(next),{mode:0o600});
      fs.renameSync(tmp,file);
      db=next;
    }finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
  }
  function get(id=db.library.id){
    if(id!==db.library.id)model.error('档案库不存在',404);
    return structuredClone(db.library);
  }
  return {
    get, id:()=>db.library.id, revision:()=>db.library.revision,
    import(value){
      const incoming=model.validateImport(value),library=get();
      appendEntities(library,incoming);
      library.updatedAt=new Date().toISOString();
      library.revision++;
      library.history.unshift({id:crypto.randomUUID(),at:library.updatedAt,actor:'user',note:'导入备份',changes:['新增 '+incoming.entities.length+' 份档案']});
      commit({...db,library});
      return library;
    },
    update(id,input,actor){
      const result=model.apply(get(id),input,actor);
      if(!result.replayed)commit({...db,library:result.project});
      return result;
    },
    key(){
      const token='oc_'+crypto.randomBytes(32).toString('base64url');
      commit({...db,key:digest(token)});
      return token;
    },
    revoke(){commit({...db,key:null});},
    authorize(token,id){return id===db.library.id&&typeof token==='string'&&db.key===digest(token);},
    export(id){return {format:'william-oc-archive',version:1,exportedAt:new Date().toISOString(),project:get(id)};}
  };
}
module.exports={createStore};
