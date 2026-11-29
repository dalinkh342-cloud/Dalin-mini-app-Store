import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync,backup} from 'node:sqlite';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openStore} from '../src/store.js';
test('online SQLite backup of synthetic records can be restored and passes integrity check',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'marketplace-restore-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const src=join(dir,'source.sqlite'),dst=join(dir,'restore.sqlite');
 const store=openStore(src);
 try{
  store.save('shop_products',{id:'demo',name:'Synthetic app',status:'live'},1);
  store.save('shop_orders',{id:'DS-1',buyer:'fake',product:'demo',status:'paid'},1);
  store.queue('telegram','synthetic-job',{demo:true},1);
  const reader=new DatabaseSync(src,{readOnly:true});
  try{await backup(reader,dst);}finally{reader.close();}
  store.save('shop_orders',{id:'DS-2',status:'pending'},2);
 }finally{store.close();}
 const db=new DatabaseSync(dst,{readOnly:true});
 try{assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');}finally{db.close();}
 const restored=openStore(dst);
 try{assert.equal(restored.get('shop_products','demo').name,'Synthetic app');assert.equal(restored.get('shop_orders','DS-1').status,'paid');assert.equal(restored.get('shop_orders','DS-2'),null);assert.equal(restored.due('telegram',1).payload.demo,true);}finally{restored.close();}
});
