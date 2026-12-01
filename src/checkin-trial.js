import { randomBytes, randomUUID } from 'node:crypto';
import { DAY, formattedDate } from './config.js';

const button = (text, callback_data) => ({ text, callback_data });
const pending = lead => lead?.product === 'staffday-checkin' && lead.stage === 'new' && !lead.adminConfirmed;
const normalize = value => value.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
const existingTrial=(store,user)=>store.all('shop_trials').some(r=>r.product==='staffday-checkin'&&r.buyer===user)||store.all('shop_orders').some(r=>r.product==='staffday-checkin'&&r.buyer===user&&['paid','delivered'].includes(r.status));
const choices = (id, tr) => [[button(tr('ខ្ញុំជា Admin', 'I am the admin'), 'sc-self:' + id),
  button(tr('Admin ជាមនុស្សផ្សេង', 'Another admin'), 'sc-other:' + id)]];

export function showCheckinLead(lead, { say, config, tr }) {
  const status = lead.stage === 'closed' ? tr('បានបិទសំណើ', 'Request closed') :
    lead.stage === 'trial' && lead.trialEnd <= Date.now() ? tr('Trial ផុតកំណត់', 'Trial expired') :
    lead.stage === 'trial' ? tr('Trial កំពុងដំណើរការ', 'Trial started') :
    lead.checkinRequestId ? tr('កំពុងបើក Trial', 'Preparing trial') :
    lead.adminConfirmed ? tr('រង់ចាំអនុម័ត', 'Awaiting approval') : tr('រង់ចាំ Admin បញ្ជាក់', 'Awaiting admin confirmation');
  const rows = pending(lead) ? choices(lead.id, tr) : [];
  if (lead.companyCode) rows.push([{ text: tr('បើក StaffDay Checkin', 'Open StaffDay Checkin'), url: config.checkinUrl }]);
  if (lead.stage !== 'closed') rows.push([
    button(tr('ស្នើបន្តប្រើ', 'Request renewal'), 'renew:' + lead.id),
    button(tr('សុំជំនួយ', 'Support'), 'help:' + lead.id),
  ]);
  return say('StaffDay Checkin · ' + lead.id + ' · ' + lead.company + '\n' + status +
    (lead.trialEnd ? '\n' + tr('Trial ផុតកំណត់ ', 'Trial expires ') + formattedDate(lead.trialEnd) : ''), rows);
}

export function handleCheckinCustomer({ store, config, saveLead, queueTelegram, user, profile, input, data, say, now, tr }) {
  const invite = /^\/start\s+scadmin_([\w-]{32})$/.exec(input);
  const choice = /^(sc-self|sc-other):(SC-\d+)$/.exec(data || '');
  const confirm = /^sc-confirm:([\w-]+)$/.exec(data || '');
  const draft = store.get('drafts', user);
  const typingCompany = draft?.step === 'sc-company' && input && !input.startsWith('/');
  if (data !== 'sc-trial' && !invite && !choice && !confirm && !typingCompany) return false;
  if (!config.checkinTrialApi) {
    say(tr('សូមទាក់ទងក្រុមលក់ ដើម្បីស្នើ Trial StaffDay Checkin។', 'Contact sales to request a StaffDay Checkin trial.'));
    return true;
  }
  const cancel = [[button(tr('បោះបង់', 'Cancel'), 'menu')]];
  if (data === 'sc-trial') {
    store.save('drafts', { id: user, step: 'sc-company', product: 'staffday-checkin',
      source: draft?.product === 'staffday-checkin' ? draft.source : 'direct', nonce: randomUUID().slice(0, 12) }, now);
    say(tr('សូមវាយឈ្មោះក្រុមហ៊ុនសម្រាប់ StaffDay Checkin។', 'Enter your company name for StaffDay Checkin.'), cancel);
    return true;
  }
  if (typingCompany) {
    if (input.length < 2 || input.length > 80 || /[\u0000-\u001f\u007f]/.test(input)) {
      say(tr('សូមវាយឈ្មោះក្រុមហ៊ុនមួយបន្ទាត់ ពី ២ ដល់ ៨០ តួអក្សរ។', 'Enter a company name of 2 to 80 characters on one line.'));
      return true;
    }
    store.save('drafts', { ...draft, company: input, step: 'sc-confirm' }, now);
    say('StaffDay Checkin · ' + input + '\n' + tr('សាកល្បង ', 'Trial for ') + (config.checkinTrialDays||14) + tr(' ថ្ងៃ', ' days'),
      [[button(tr('បញ្ជាក់សំណើ', 'Confirm request'), 'sc-confirm:' + draft.nonce),
        button(tr('កែព័ត៌មាន', 'Edit details'), 'sc-trial')], ...cancel]);
    return true;
  }
  if (confirm) {
    if (draft?.nonce !== confirm[1] || !['sc-confirm', 'sc-confirmed'].includes(draft.step)) {
      say(tr('សំណើនេះបានផ្លាស់ប្ដូរ។ សូមចុច /start។', 'This request changed. Send /start.'));
      return true;
    }
    if(existingTrial(store,user)||store.all('shop_trials').some(r=>r.product==='staffday-checkin'&&r.normalized===normalize(draft.company))){say(tr('អ្នកមានសំណើ Trial ពីមុន។ សូមទាក់ទងក្រុមលក់។','You have a previous trial request. Contact sales.'));return true;}
    const duplicate = store.all('leads').find(lead => lead.product === 'staffday-checkin' &&
      lead.buyer === user && lead.stage !== 'closed');
    const lead = duplicate || saveLead({
      id: store.serial('staffday-checkin', 'SC'), product: 'staffday-checkin', company: draft.company,
      buyer: user, source: draft.source, stage: 'new', created: now,
    }, {}, user, now);
    store.save('drafts', { ...draft, step: 'sc-confirmed', leadId: lead.id }, now);
    showCheckinLead(lead, { say, config, tr });
    return true;
  }
  const token = invite?.[1];
  const invitation = token && store.get('trial_invites', token);
  const lead = store.get('leads', choice?.[2] || invitation?.leadId || '');
  const allowed = pending(lead) && (choice ? lead.buyer === user :
    invitation?.expires > now && lead.adminInvite === token && lead.buyer !== user);
  if (!allowed) {
    say(tr('តំណនេះផុតកំណត់ ឬសំណើបានផ្លាស់ប្ដូរ។ សូមទាក់ទងអ្នកស្នើ។', 'The invitation expired or the request changed. Contact the requester.'));
    return true;
  }
  if (choice?.[1] === 'sc-other') {
    if(lead.adminInvite)store.forget('trial_invites',lead.adminInvite);
    const adminInvite = randomBytes(24).toString('base64url');
    store.setTrialInvite(adminInvite, { leadId: lead.id, expires: now + DAY }, now);
    saveLead(lead, { adminInvite }, user, now);
    say(tr('ផ្ញើតំណនេះទៅ Admin របស់អ្នក ហើយឱ្យគាត់ចុច Start ក្នុងរយៈពេល ២៤ ម៉ោង។',
      'Send this link to your admin and ask them to press Start within 24 hours.') +
      '\nhttps://t.me/' + config.botUsername + '?start=scadmin_' + adminInvite);
    return true;
  }
  if(config.owners.has(user)||existingTrial(store,user)||store.all('leads').some(row=>row.id!==lead.id&&row.product==='staffday-checkin'&&row.stage!=='closed'&&row.adminId===user)){
    say(tr('គណនី Admin នេះមានសំណើរួច ឬជាម្ចាស់កម្មវិធី។','This admin already has a request or is a platform owner.'));return true;
  }
  if(lead.adminInvite)store.forget('trial_invites',lead.adminInvite);
  const adminName = [profile.first_name, profile.last_name].filter(Boolean).join(' ')
    .replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, 100) || 'Administrator';
  saveLead(lead, { stage: 'ready', adminId: user, hrId:user, adminName, adminConfirmed: true,
    adminInvite: undefined }, user, now);
  queueTelegram('sc-approval:' + lead.id, 'sendMessage', {
    chat_id: config.salesChat,
    text: 'StaffDay Checkin · ' + lead.id + ' · ' + lead.company + '\nAdmin: ' + adminName + '\nTelegram ID: ' + user,
    reply_markup: { inline_keyboard: [[button('អនុម័ត Trial StaffDay Checkin', 'approve-sc:' + lead.id), button('បដិសេធ', 'reject-sc:' + lead.id)]] },
  }, now);
  say(tr('បានបញ្ជាក់ Admin រួច។ រង់ចាំអ្នកលក់អនុម័ត។', 'Admin confirmed. Awaiting seller approval.'));
  if (lead.buyer !== user) queueTelegram('sc-admin-confirmed:' + lead.id, 'sendMessage', {
    chat_id: lead.buyer, text: 'StaffDay Checkin · ' + lead.id + '\n' +
      tr('Admin បានបញ្ជាក់គណនីរួច។ រង់ចាំអនុម័ត។', 'Admin confirmed their account. Awaiting approval.'),
  }, now);
  return true;
}

export function approveCheckin({ store, config, saveLead, user, data, say, now, productLive }) {
  const match = /^(approve|reject)-sc:(SC-\d+)$/.exec(data || '');
  if (!match) return false;
  if (!config.owners.has(user)) {
    say('សកម្មភាពនេះសម្រាប់ Owner។');
    return true;
  }
  const lead = store.get('leads', match[2]);
  if (!config.checkinTrialApi || lead?.product !== 'staffday-checkin' || !lead.adminConfirmed) {
    say('សូមពិនិត្យការភ្ជាប់ StaffDay Checkin និងការបញ្ជាក់ Admin។');
    return true;
  }
  if (lead.checkinRequestId || lead.stage !== 'ready') {
    say('សំណើនេះបានដំណើរការរួច ឬបានផ្លាស់ប្ដូរ។');
    return true;
  }
  if (match[1] === 'reject') {
    saveLead(lead,{stage:'closed',rejectedBy:user,assigned:user},user,now);
    store.queue('telegram','sc-rejected:'+lead.id,{method:'sendMessage',body:{chat_id:lead.buyer,text:'StaffDay Checkin · '+lead.id+'\nRequest declined / សំណើមិនត្រូវបានអនុម័ត។'}},now);
    if(lead.adminId!==lead.buyer)store.queue('telegram','sc-admin-rejected:'+lead.id,{method:'sendMessage',body:{chat_id:lead.adminId,text:'StaffDay Checkin · '+lead.id+'\nRequest declined / សំណើមិនត្រូវបានអនុម័ត។'}},now);
    say('បានបដិសេធ '+lead.id);return true;
  }
  if(!productLive||existingTrial(store,lead.buyer)||existingTrial(store,lead.adminId)){say('Product unavailable or existing trial/order. Review manually before approval.');return true;}
  const requestId = randomBytes(16).toString('hex');
  saveLead(lead, { checkinRequestId: requestId, approvedBy: user, assigned: lead.assigned || user }, user, now);
  store.queue('staffday-checkin', 'staffday-checkin:trial:' + lead.id, { leadId: lead.id, requestId, trialDays: (config.checkinTrialDays||14) }, now);
  say('បានអនុម័ត ' + lead.id + '។ កំពុងបង្កើតក្រុមហ៊ុន StaffDay Checkin។');
  return true;
}
