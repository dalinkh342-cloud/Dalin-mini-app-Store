import {DatabaseSync,backup} from 'node:sqlite';
import {open,stat,chmod,unlink,realpath} from 'node:fs/promises';
import {resolve,dirname,basename,join} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function backupSqlite(source,destination){
 if(!source||!destination)throw new Error('Specify source and new destination paths');
 const src=await realpath(source),dst=join(await realpath(dirname(resolve(destination))),basename(destination));
 if(src===dst||!((await stat(src)).isFile()))throw new Error('Invalid backup paths');
 // Exclusive creation protects existing files; destination directory must be private.
 const handle=await open(dst,'wx',0o600);await handle.close();
 let db,copy;
 try{
  db=new DatabaseSync(src,{readOnly:true});await backup(db,dst);db.close();db=undefined;
  await chmod(dst,0o600);
  copy=new DatabaseSync(dst,{readOnly:true});
  const rows=copy.prepare('PRAGMA integrity_check').all();
  if(rows.length!==1||rows[0].integrity_check!=='ok')throw new Error('Backup integrity check failed');
  copy.close();copy=undefined;
  return {bytes:(await stat(dst)).size,integrity:'ok'};
 }catch(error){copy?.close();db?.close();await unlink(dst).catch(()=>{});throw error;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{console.log(JSON.stringify(await backupSqlite(process.argv[2],process.argv[3])));}
 catch{console.error('Backup failed: check paths, permissions, free space and integrity. Existing files are not overwritten.');process.exitCode=1;}
}
