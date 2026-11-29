import {t,element,button,sheet} from './ui-core.js';
export function helpPage(){
 const panel=sheet('helpCenter');
 for(const key of ['helpCustomer','helpDeveloper','helpPayment','helpPrivacy']){
  const card=element('section',undefined,'shop-row');
  card.append(element('h3',t(key)),element('p',t(key+'Text')));
  panel.append(card);
 }
 panel.append(button('helpSupport',async()=> (await import('./view-chat.js')).startChat(),true));
}
