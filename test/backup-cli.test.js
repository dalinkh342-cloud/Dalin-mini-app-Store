import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,stat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from '../src/store.js';
import {backupSqlite} from '../scripts/backup-sqlite.mjs';
test('backup command preserves live WAL records and refuses overwrite',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'dalin-backup-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const src=join(dir,'sales.sqlite'),dst=join(dir,'copy.sqlite'),store=openStore(src);
 try{store.save('shop_trials',{id:'synthetic',status:'pending'},1);
 assert.equal((await backupSqlite(src,dst)).integrity,'ok');
 assert.equal((await stat(dst)).mode&0o777,0o600);
 await assert.rejects(backupSqlite(src,dst));await assert.rejects(backupSqlite(src,src));
 store.save('shop_trials',{id:'later',status:'active'},2);
 const restored=openStore(dst);try{assert.equal(restored.get('shop_trials','synthetic').status,'pending');assert.equal(restored.get('shop_trials','later'),null);}finally{restored.close();}
 }finally{store.close();}
});
