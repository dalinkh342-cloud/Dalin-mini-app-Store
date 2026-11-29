const OFFSET=7*3600000,DAY=86400000;
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const num=n=>integer(n)?n:0;
const states=new Set(['paid','delivered','refund_pending','refund_failed','refunded']);
export function monthBounds(month,time){
 if(typeof month!=='string'||!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month))return null;
 const [year,m]=month.split('-').map(Number);
 const start=Date.UTC(year,m-1,1)-OFFSET,end=Date.UTC(year,m,1)-OFFSET;
 if(start>time)return null;
 return {start,end,through:Math.min(time,end-1),days:(end-start)/DAY};
}
export function monthlyReport({store,product,now,user,admin,month}){
 const time=now(),bounds=monthBounds(month,time);
 if(!bounds)return {status:400,body:{error:'report_month_invalid'}};
 const {start,end,through,days}=bounds,within=n=>Number.isSafeInteger(n)&&n>=start&&n<=through;
 const totals={orders:0,stars:0,khqrCents:0,refundedStars:0,refundedKhqrCents:0,buyers:0,newBuyers:0,gross:0,commission:0,earnings:0,payouts:0};
 const daily=Array.from({length:days},(_,i)=>({day:i+1,orders:0,stars:0,khqrCents:0,earnings:0}));
 const ranking=new Map(),rowFor=(id,name)=>{if(!ranking.has(id))ranking.set(id,{name:product(id)?.name||name||id,orders:0,stars:0,khqrCents:0,earnings:0});return ranking.get(id);};
 const orders=admin?store.all('shop_orders'):[],first=new Map(),buyers=new Set();
 for(const r of orders){
  if(r.paymentMode==='sandbox')continue;
  if(!states.has(r.status)||!integer(r.paidAt)||r.paidAt>time||!integer(r.amount)||r.amount===0)continue;
  const stars=r.method==='stars'&&r.currency==='XTR',khqr=r.method==='khqr'&&r.currency==='USD';
  if(!stars&&!khqr)continue;
  if(stars&&r.buyer)first.set(r.buyer,Math.min(first.get(r.buyer)??Infinity,r.paidAt));
  if(!within(r.paidAt))continue;
  if(r.status==='refunded'){totals[stars?'refundedStars':'refundedKhqrCents']+=r.amount;continue;}
  if(stars&&r.buyer)buyers.add(r.buyer);
  const row=rowFor(r.product,r.name),bin=daily[Math.floor((r.paidAt-start)/DAY)],key=stars?'stars':'khqrCents';
  totals.orders++;totals[key]+=r.amount;row.orders++;row[key]+=r.amount;bin.orders++;bin[key]+=r.amount;
 }
 totals.buyers=buyers.size;totals.newBuyers=[...buyers].filter(id=>within(first.get(id))).length;
 for(const r of store.all('shop_settlements').filter(r=>(admin||r.developerId===user)&&r.state==='recorded'&&within(r.created))){
  for(const key of ['gross','commission','earnings'])totals[key]+=num(r[key]);
  rowFor(r.product,r.name).earnings+=num(r.earnings);daily[Math.floor((r.created-start)/DAY)].earnings+=num(r.earnings);
 }
 for(const r of store.all('shop_payouts').filter(r=>(admin||r.developerId===user)&&r.state==='paid'&&within(r.resolvedAt)))totals.payouts+=num(r.amount);
 const marketing=admin?store.all('shop_updates').filter(r=>within(r.queuedAt)).reduce((a,r)=>{a.campaigns++;for(const k of ['total','sent','failed','skipped','uncertain','remaining'])a[k]+=num(r[k]);return a;},{campaigns:0,total:0,sent:0,failed:0,skipped:0,uncertain:0,remaining:0}):null;
 return {status:200,body:{month,generatedAt:time,through,admin,totals,daily,ranking:[...ranking.values()].sort((a,b)=>b.orders-a.orders||b.earnings-a.earnings||String(a.name).localeCompare(String(b.name))),marketing}};
}
