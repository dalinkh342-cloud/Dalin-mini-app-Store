import {statfsSync,statSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const size=path=>{try{return statSync(path).size;}catch(e){if(e.code==='ENOENT')return 0;throw e;}};
export function systemSnapshot({store,config,time}){
 let database={status:'unavailable',counts:[]},jobs=[],storage={status:'unknown'};
 try{const d=store.diagnostics(time);database={status:d.check?'reachable':'unavailable',counts:d.counts};jobs=d.jobs;}catch{}
 if(config.dataDir){
  try{
   const fs=statfsSync(config.dataDir),total=fs.blocks*fs.bsize,available=fs.bavail*fs.bsize;
   const media=join(config.dataDir,'marketplace-media');
   let entries=[];try{entries=readdirSync(media,{withFileTypes:true}).filter(e=>e.isFile()&&/^[a-f0-9]{64}\.(jpg|png|mp4)$/.test(e.name));}catch(e){if(e.code!=='ENOENT')throw e;}
   storage={status:'measured',total,available,dbBytes:['sales.sqlite','sales.sqlite-wal','sales.sqlite-shm'].reduce((n,p)=>n+size(join(config.dataDir,p)),0),mediaBytes:entries.reduce((n,e)=>n+size(join(media,e.name)),0),mediaFiles:entries.length};
  }catch{}
 }
 const m=config.monitor;
 const bot=!m?'unknown':m.pollFailures>0?'poll_error':!m.lastPollAt?'starting':time-m.lastPollAt>90000?'stale':'recent';
 const totals=jobs.reduce((a,r)=>{if(r.state==='failed')a.failed+=r.count;if(r.state==='pending'){a.pending+=r.count;a.due+=r.due;a.retrying+=r.retrying;}if(r.state==='done')a.done+=r.count;return a;},{failed:0,pending:0,due:0,retrying:0,done:0});
 return {checkedAt:time,server:{status:'responding',uptimeSeconds:Math.floor(process.uptime()),rssBytes:process.memoryUsage().rss},database,storage,bot:{status:bot,lastPollAt:m?.lastPollAt||null,lastPollErrorAt:m?.lastPollErrorAt||null,consecutiveFailures:m?.pollFailures??null},jobs,totals,backup:'unverified'};
}
