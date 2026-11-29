import {state,t,api,element,button,sheet,field,formButton,dateFormat} from './ui-core.js';
import {csvText} from './report-csv.js';
const usd=n=>(n/100).toFixed(2);
const monthNow=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,7);
const ownMetrics=[['reportOrders','orders'],['reportStars','stars'],['reportKhqr','khqrCents',usd],['reportRefundStars','refundedStars'],['reportRefundKhqr','refundedKhqrCents',usd],['reportBuyers','buyers'],['reportNew','newBuyers']];
const financeMetrics=[['reportGross','gross',usd],['reportCommission','commission',usd],['reportEarnings','earnings',usd],['reportPayouts','payouts',usd]];
export async function reportPage(admin,month=monthNow()){
 const workspace=admin?'owner':'developer';
 const data=await api('shop-report',{workspace,month});
 if(state.workspace!==workspace)return;
 const panel=sheet('reportTitle');panel.classList.add('business-report');
 const form=element('form');form.append(field('reportMonth','month',{type:'month',value:month,required:true,max:monthNow()}));formButton(form,'reportLoad',async v=>reportPage(admin,v.month));panel.append(form);
 const content=element('section',undefined,'report-content');content.append(element('h2','Dalin App Marketplace · '+data.month),element('p',t('reportNotice'),'shop-muted'),element('small',dateFormat(data.generatedAt),'shop-muted'));
 if(admin)content.append(element('p',t('reportKhqrNotice'),'shop-note'));
 const metrics=[...(admin?ownMetrics:[]),...financeMetrics];
 const csv=[['Dalin App Marketplace',data.month],['Generated',new Date(data.generatedAt).toISOString()],['Method',t('reportNotice')],...(admin?[['KHQR',t('reportKhqrNotice')]]:[]),[],['Metric','Value']];
 const grid=element('div',undefined,'profile-stats');
 for(const [label,key,fmt] of metrics){const val=fmt?fmt(data.totals[key]):data.totals[key];const card=element('div',undefined,'shop-note');card.append(element('strong',fmt?'$'+val:String(val)),element('small',t(label)));grid.append(card);csv.push([t(label),fmt?Number(val):val]);}
 content.append(grid);
 function table(title,headers,rows){
  content.append(element('h3',t(title),'shop-section-title'));
  const wrap=element('div',undefined,'report-table-wrap'),table=element('table'),head=element('thead'),tr=element('tr');
  for(const h of headers)tr.append(element('th',h));head.append(tr);table.append(head);
  const body=element('tbody');for(const row of rows){const tr=element('tr');for(const val of row)tr.append(element('td',String(val)));body.append(tr);}table.append(body);wrap.append(table);content.append(wrap);
  csv.push([],[t(title)],headers,...rows);
 }
 const header=admin?['Day','Orders','Stars','KHQR USD','Developer USD']:['Day','Developer USD'];
 const daily=data.daily.filter(r=>Date.parse(data.month+'-'+String(r.day).padStart(2,'0')+'T00:00:00+07:00')<=data.through);
 table('reportDaily',header,daily.map(r=>admin?[r.day,r.orders,r.stars,Number(usd(r.khqrCents)),Number(usd(r.earnings))]:[r.day,Number(usd(r.earnings))]));
 table('reportRanking',admin?['Application','Orders','Stars','KHQR USD','Developer USD']:['Application','Developer USD'],data.ranking.map(r=>admin?[r.name,r.orders,r.stars,Number(usd(r.khqrCents)),Number(usd(r.earnings))]:[r.name,Number(usd(r.earnings))]));
 if(data.marketing)table('reportMarketing',['Metric','Count'],[['reportCampaigns','campaigns'],['reportTargets','total'],['reportSent','sent'],['reportFailed','failed'],['reportSkipped','skipped'],['reportUncertain','uncertain'],['reportRemaining','remaining']].map(([k,v])=>[t(k),data.marketing[v]]));
 panel.append(content);
 const actions=element('div',undefined,'shop-actions');
 actions.append(button('reportExport',()=>{const blob=new Blob([csvText(csv)],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob);const a=element('a');a.href=url;a.download='Dalin-'+workspace+'-'+month+'.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);},true),button('reportPrint',()=>window.print()));
 panel.append(actions,element('p',t('reportPrintHint'),'shop-muted'));
}
