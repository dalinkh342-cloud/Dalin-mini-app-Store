import { randomUUID } from 'node:crypto';
const ok=body=>({status:200,body});
const fail=(error,status=400)=>({status,body:{error}});
const reference=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,79}$/.test(value.trim())?value.trim():'';
const money=value=>Number.isSafeInteger(value)&&value>0&&value<=100000000;
const sum=(rows,key)=>rows.reduce((n,r)=>n+r[key],0);
export function createFinance({store,product,productsList,developer,owner,now}){
  const settlements=()=>store.all('shop_settlements');
  const payouts=()=>store.all('shop_payouts');
  const totals=(sales,requests)=>{
    const valid=sales.filter(r=>r.state==='recorded');
    const gross=sum(valid,'gross'),commission=sum(valid,'commission'),earnings=sum(valid,'earnings');
    const pending=sum(requests.filter(r=>r.state==='requested'),'amount'),paid=sum(requests.filter(r=>r.state==='paid'),'amount');
    return {gross,commission,earnings,pending,paid,available:earnings-pending-paid};
  };
  const balance=id=>totals(settlements().filter(r=>r.developerId===id),payouts().filter(r=>r.developerId===id));
  const newest=(a,b)=>b.created-a.created;
  function audit(user,action,row){store.save('shop_finance_audit',{id:randomUUID(),actor:user,action,target:row.id,developerId:row.developerId,created:now(),snapshot:{...row}},now());}
  function read(user,admin){
    if(admin?!owner(user):developer(user)?.state!=='approved')return fail('forbidden',403);
    const sales=settlements().filter(r=>admin||r.developerId===user);
    const requests=payouts().filter(r=>admin||r.developerId===user);
    const safe=r=>{const {createdBy,resolvedBy,voidedBy,developerId,...rest}=r;return rest;};
    return ok({currency:'USD',totals:totals(sales,requests),sales:sales.sort(newest).slice(0,100).map(r=>admin?r:safe(r)),payouts:requests.sort(newest).slice(0,100).map(r=>admin?r:safe(r)),truncated:sales.length>100||requests.length>100,
      ...(admin?{apps:productsList().filter(p=>p.developerId&&developer(p.developerId)?.state==='approved').map(p=>({id:p.id,name:p.name,developerName:p.developerName})),audit:store.all('shop_finance_audit').sort(newest).slice(0,100)}:{})});
  }
  function write(user,body){
    if(body.action!=='shop-payout-request'&&!owner(user))return fail('forbidden',403);
    if(body.action==='shop-finance-record'){
      const app=product(body.product),ref=reference(body.reference),gross=body.gross,bps=body.bps;
      if(!app?.developerId||developer(app.developerId)?.state!=='approved'||!ref||!money(gross)||!Number.isInteger(bps)||bps<0||bps>10000||body.confirmed!==true)return fail('finance_invalid');
      if(settlements().some(r=>r.reference.toLowerCase()===ref.toLowerCase()))return fail('finance_duplicate',409);
      const commission=Math.floor((gross*bps+5000)/10000);
      const row=store.save('shop_settlements',{id:randomUUID(),product:app.id,name:app.name,developerId:app.developerId,developerName:app.developerName,reference:ref,gross,bps,commission,earnings:gross-commission,currency:'USD',state:'recorded',created:now(),createdBy:user},now());
      audit(user,'record',row);return ok({id:row.id,state:row.state});
    }
    if(body.action==='shop-finance-void'){
      const row=typeof body.id==='string'&&store.get('shop_settlements',body.id);
      if(!row||row.state!=='recorded'||balance(row.developerId).available<row.earnings)return fail('finance_conflict',409);
      const reason=typeof body.reason==='string'?body.reason.trim():'';
      if(!reason||reason.length>240)return fail('finance_invalid');
      const saved=store.save('shop_settlements',{...row,state:'voided',reason,voidedBy:user,voidedAt:now()},now());
      audit(user,'void',saved);return ok({id:saved.id,state:saved.state});
    }
    if(body.action==='shop-payout-request'){
      if(developer(user)?.state!=='approved')return fail('forbidden',403);
      if(!money(body.amount))return fail('finance_invalid');
      if(balance(user).available<body.amount)return fail('finance_balance',409);
      const row=store.save('shop_payouts',{id:randomUUID(),developerId:user,developerName:developer(user).name,amount:body.amount,currency:'USD',state:'requested',created:now()},now());
      audit(user,'request',row);return ok({id:row.id,state:row.state});
    }
    if(body.action==='shop-payout-resolve'){
      const row=typeof body.id==='string'&&store.get('shop_payouts',body.id);
      if(!row||row.state!=='requested'||!['paid','rejected'].includes(body.state))return fail('finance_conflict',409);
      const ref=reference(body.reference);
      if(body.state==='paid'&&(!ref||body.confirmed!==true))return fail('finance_invalid');
      if(body.state==='paid'&&payouts().some(r=>r.state==='paid'&&r.reference?.toLowerCase()===ref.toLowerCase()))return fail('finance_duplicate',409);
      const saved=store.save('shop_payouts',{...row,state:body.state,reference:body.state==='paid'?ref:'',resolvedBy:user,resolvedAt:now()},now());
      audit(user,body.state,saved);return ok({id:saved.id,state:saved.state});
    }
    return fail('finance_invalid');
  }
  return {read,write};
}
