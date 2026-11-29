import {state,t,api,element,button,sheet,dateFormat} from './ui-core.js';
const mb=n=>Number.isFinite(n)?(n/1048576).toFixed(1)+' MB':'—';
export async function monitorPage(){
 const data=await api('shop-system-health');
 if(state.workspace!=='owner')return;
 const panel=sheet('monitorTitle');
 panel.append(element('p',t('monitorNotice'),'shop-note'),element('small',t('monitorChecked')+': '+dateFormat(data.checkedAt),'shop-muted'),button('refresh',monitorPage));
 function card(title,status,metrics){
  const box=element('section',undefined,'shop-row monitor-card');
  box.append(element('h3',t(title)),element('p',t('monitor_'+status),'monitor-status'));
  for(const [key,v] of metrics){const line=element('div',undefined,'monitor-line');line.append(element('span',t(key)),element('strong',String(v)));box.append(line);}
  panel.append(box);
 }
 card('monitorServer',data.server.status,[['monitorUptime',Math.floor(data.server.uptimeSeconds/60)],['monitorMemory',mb(data.server.rssBytes)]]);
 card('monitorDB',data.database.status,[['monitorDBSize',mb(data.storage.dbBytes)]]);
 card('monitorBot',data.bot.status,[['monitorLastPoll',data.bot.lastPollAt?dateFormat(data.bot.lastPollAt):'—'],['monitorFailures',data.bot.consecutiveFailures??'—']]);
 card('monitorStorage',data.storage.status,[['monitorAvailable',mb(data.storage.available)],['monitorMedia',mb(data.storage.mediaBytes)],['monitorFiles',data.storage.mediaFiles??'—']]);
 panel.append(element('h3',t('monitorJobs')));
 const grid=element('div',undefined,'profile-stats');
 for(const [label,key] of [['monitorFailed','failed'],['monitorPending','pending'],['monitorDue','due'],['monitorRetry','retrying'],['monitorDone','done']]){const box=element('div',undefined,'shop-note');box.append(element('strong',data.database.status==='reachable'?String(data.totals[key]):'—'),element('small',t(label)));grid.append(box);}
 panel.append(grid);
 for(const row of data.jobs){const line=element('div',undefined,'monitor-line');line.append(element('span',row.type+' · '+t('monitor'+({failed:'Failed',pending:'Pending',done:'Done'}[row.state]||'Unknown'))),element('strong',String(row.count)));panel.append(line);}
 panel.append(element('p',t('monitorRecovery'),'shop-note'),element('h3',t('monitorRecords')));
 for(const row of data.database.counts){const line=element('div',undefined,'monitor-line');line.append(element('span',row.kind),element('strong',String(row.count)));panel.append(line);}
 panel.append(element('h3',t('monitorBackup')),element('p',t('monitorBackupHint'),'shop-note'));
}
