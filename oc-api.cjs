const {createStore}=require('./oc-store.cjs');
const protocol={version:4,editorial:require('./dist/oc-model.js').editorial,instructions:'遵循 editorial 编辑规范。通过 /api/oc/library 读取全馆与 revision，新档案无固定字段，entity.add 后从响应取得 ID。用 field.add 同时创建标题、正文和状态，已有条目用 field.set 改写或排序；只把用户明确确认的内容设为confirmed，并填写evidence（确认原话）及source（对话链接或名称+日期）。讨论方案用 tentative，独立解读用 interpretation，创意用 proposal，未知保持open。每次确认后立即PATCH，不要等待对话结束。先根据字段id更新，避免重复创建。409时重新读取并核对，不能盲目覆盖。归档及恢复必须由用户明确要求。',operations:{'idea.save':['id?','name','note?','image?','links?: entityIds[]'],'relation.save':['entityId','target','name','when?','note?','id?'],'moment.save':['entityId','name','when','order: number','note?','id?'],'art.save':['entityId','src','name','phase?','cover?: boolean','avatar?: boolean','x?, y?: 0..100','scale?: 1..4','pins?: {x,y,text}[]','id?'],'entity.add':['kind: character|story|world','name'],'entity.update':['entityId','name?','summary?','image?','tags?: string[]','favorite?: boolean','links?: entityIds[]'],'field.add':['entityId','label','value?','status?','source?','evidence?','position?: zero-based index'],'field.set':['entityId','fieldId','reason?','label?','position?: zero-based index','value?','status?: confirmed|tentative|open|interpretation|proposal','evidence?','source?'],'snapshot':['name'],'archive':['entityId'],'restore':['entityId']},writeShape:{expectedRevision:1,requestId:'每批唯一且重试时不变的标识',source:'讨论来源',operations:[{op:'field.set',entityId:'从GET响应读取',fieldId:'从GET响应读取',value:'用户确定的内容',status:'confirmed',evidence:'用户确认原话',source:'对话名称与日期'}]}};
function createHandler({store=createStore()}={}){
  return async function handle(req,res,url,origin){
    if(!url.pathname.startsWith('/api/oc/'))return false;
    const reply=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));return true;};
    try{
      if(req.headers.origin&&req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')return reply(403,{error:'不允许跨站调用；AI请从服务端使用Bearer密钥'});
      if(url.pathname==='/api/oc/guide'&&req.method==='GET')return reply(200,protocol);
      const human=req.headers['x-william-local']==='1'&&!req.headers.authorization;
      const parts=url.pathname.split('/').filter(Boolean),library=parts[2]==='library',id=library?store.id():parts[3],action=parts[library?3:4];
      if(parts.length>(library?4:5))return reply(404,{error:'接口不存在'});
      const token=(req.headers.authorization||'').match(/^Bearer (\S+)$/)?.[1];
      if(!human&&(!id||!store.authorize(token,id)))return reply(401,{error:'需要档案馆Bearer密钥'});
      let input;const body=async()=>{if(input)return input;let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>(action==='import'?128:16)*1024*1024){const e=new Error('文件过大，请分批添加');e.status=413;throw e;}chunks.push(chunk);}try{input=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw new Error('需要有效的JSON请求正文');}if(!input||typeof input!=='object'||Array.isArray(input))throw new Error('请求必须是JSON对象');return input;};
      if(!library&&(parts[2]!=='projects'||id!==store.id()))return reply(404,{error:'接口不存在'});
      if(library&&action==='revision'&&req.method==='GET')return reply(200,{revision:store.revision()});
      if(library&&action==='import'&&req.method==='POST'&&human)return reply(201,{project:store.import(await body())});
      if(id&&!action&&req.method==='GET')return reply(200,{project:store.get(id)});
      if(id&&!action&&req.method==='PATCH')return reply(200,store.update(id,await body(),human?'user':'agent'));
      if(action==='export'&&req.method==='GET')return reply(200,store.export(id));
      if(action==='key'&&human&&req.method==='POST')return reply(201,{token:store.key(id)});
      if(action==='key'&&human&&req.method==='DELETE'){store.revoke(id);return reply(200,{revoked:true});}
      return reply(404,{error:'接口不存在或此调用方式未授权'});
    }catch(e){return reply(e.status||400,{error:e.message});}
  };
}
module.exports={createHandler,protocol};
