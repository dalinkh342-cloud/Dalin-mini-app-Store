import {createHash,randomUUID} from 'node:crypto';
import {mkdir,readdir,stat,writeFile,rename,unlink} from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {join} from 'node:path';
import {pipeline} from 'node:stream/promises';
const MB=1024*1024;
const types={'image/jpeg':{ext:'jpg',max:5*MB},'image/png':{ext:'png',max:5*MB},'video/mp4':{ext:'mp4',max:20*MB}};
const names=/^[a-f0-9]{64}\.(jpg|png|mp4)$/;
const typeFor=name=>name.endsWith('.jpg')?'image/jpeg':name.endsWith('.png')?'image/png':'video/mp4';
const quota=256*MB, maxFiles=200;
export function validMedia(bytes,type){
 if(type==='image/png')return bytes.length>=45&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR'&&bytes.toString('ascii',bytes.length-8,bytes.length-4)==='IEND';
 if(type==='image/jpeg')return bytes.length>=12&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
 if(type==='video/mp4')return bytes.length>=24&&bytes.toString('ascii',4,8)==='ftyp'&&bytes.readUInt32BE(0)>=16&&bytes.readUInt32BE(0)<=bytes.length;
 return false;
}
export function mediaLibrary(config){
 if(!config.dataDir||!config.catalogOrigin)return null;
 const dir=join(config.dataDir,'marketplace-media');
 let busy=false;
 const url=name=>config.catalogOrigin+'/catalog/media/'+name;
 async function list(){
  await mkdir(dir,{recursive:true,mode:0o700});
  const entries=await readdir(dir,{withFileTypes:true});
  const files=await Promise.all(entries.filter(e=>e.isFile()&&names.test(e.name)).map(async e=>{
   const info=await stat(join(dir,e.name));return {id:e.name,url:url(e.name),type:typeFor(e.name),size:info.size,created:info.mtimeMs};
  }));
  return {files:files.sort((a,b)=>b.created-a.created),used:files.reduce((n,r)=>n+r.size,0),quota,maxFiles};
 }
 async function upload(req){
  const fail=(status,error)=>{req.resume();return {status,body:{error}};};
  if(busy)return fail(429,'media_busy');
  const type=req.headers['content-type'],spec=Object.hasOwn(types,type)?types[type]:null;
  if(!spec)return fail(415,'media_type');
  if(req.headers['x-media-public']!=='yes')return fail(400,'media_public_required');
  if(Number(req.headers['content-length'])>spec.max)return fail(413,'media_size');
  busy=true;
  let temp;
  try{
   const chunks=[];let size=0;
   for await(const chunk of req.iterator({destroyOnReturn:false})){size+=chunk.length;if(size>spec.max)return fail(413,'media_size');chunks.push(chunk);}
   const bytes=Buffer.concat(chunks,size);
   if(!validMedia(bytes,type))return fail(415,'media_type');
   const id=createHash('sha256').update(bytes).digest('hex')+'.'+spec.ext;
   const existing=await list(),duplicate=existing.files.find(r=>r.id===id);
   if(duplicate)return {status:200,body:{...duplicate,duplicate:true}};
   if(existing.used+size>quota||existing.files.length>=maxFiles)return fail(409,'media_quota');
   temp=join(dir,'.upload-'+randomUUID());await writeFile(temp,bytes,{flag:'wx',mode:0o600});
   await rename(temp,join(dir,id));temp=undefined;
   return {status:201,body:{id,url:url(id),type,size,created:Date.now(),duplicate:false}};
  }finally{if(temp)await unlink(temp).catch(()=>{});busy=false;}
 }
 async function serve(req,res,name){
  if(!names.test(name)||!['GET','HEAD'].includes(req.method))return false;
  const path=join(dir,name);
  let info;try{info=await stat(path);}catch(e){if(e.code==='ENOENT')return false;throw e;}
  if(!info.isFile())return false;
  const size=info.size;let start=0,end=size-1,status=200;
  const headers={'Content-Type':typeFor(name),'Cache-Control':'public,max-age=86400,immutable','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Accept-Ranges':'bytes'};
  if(req.headers.range){
   const m=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
   if(m&&(m[1]||m[2])){if(m[1]){start=Number(m[1]);end=m[2]?Math.min(Number(m[2]),size-1):size-1;}else{start=Math.max(0,size-Number(m[2]));}}
   if(!m||(!m[1]&&!m[2])||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>end||start>=size){res.writeHead(416,{...headers,'Content-Range':'bytes */'+size});res.end();return true;}
   status=206;headers['Content-Range']='bytes '+start+'-'+end+'/'+size;
  }
  headers['Content-Length']=end-start+1;res.writeHead(status,headers);
  if(req.method==='HEAD')res.end();else await pipeline(createReadStream(path,{start,end}),res).catch(e=>{if(!res.destroyed)throw e;});
  return true;
 }
 return {list,upload,serve};
}
