import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {openStore} from '../src/store.js';
import {createBot} from '../src/bot.js';
import {catalogHandler} from '../src/catalog-http.js';
const dir=await mkdtemp(join(tmpdir(),'dalin-browser-'));
const store=openStore(join(dir,'sales.sqlite'));
const config={token:'local-test-token',owners:new Set(['1']),sellers:new Set(['2']),salesChat:'-10',botUsername:'DalinTestBot',botId:9,stars:true,trialDays:14,dataDir:dir};
let handler;
const server=createServer((req,res)=>handler(req,res));
await new Promise(r=>server.listen(0,'127.0.0.1',r));
config.catalogOrigin='http://127.0.0.1:'+server.address().port;
const bot=createBot(store,config);
handler=catalogHandler({config,bot});
const now=Date.now();
for(const id of ['1','2','3'])store.setLanguage(id,'en');
store.save('shop_products',{id:'fleetday',name:'FleetDay',km:'កម្មវិធី',en:'Vehicle booking',category:'transport',status:'live',stars:500,cents:null,image:'fleetday.webp',imageUrl:'',trialUrl:'',presentation:{coverUrl:'',screenshots:[],demoUrl:'https://example.com/demo.mp4',featured:false,releases:[]}},now);
store.save('shop_orders',{id:'DS-9901',buyer:'3',product:'fleetday',name:'FleetDay',company:'Sample company',status:'paid',method:'stars',currency:'XTR',amount:500,created:now,paidAt:now,updated:now},now);
function sign(id){const p=new URLSearchParams({auth_date:String(Math.floor(Date.now()/1000)),user:JSON.stringify({id,first_name:'Test'})});p.sort();const secret=createHmac('sha256','WebAppData').update(config.token).digest();p.set('hash',createHmac('sha256',secret).update([...p].map(([k,v])=>k+'='+v).join('\n')).digest('hex'));return p.toString();}
let browser;
try{
 browser=await chromium.launch({headless:true});
 for(const [id,width,height] of [[3,320,700],[3,390,844],[1,1280,900],[2,390,844]]){
  const page=await browser.newPage({viewport:{width,height}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://telegram.org/**',r=>r.fulfill({contentType:'text/javascript',body:''}));
  await page.route('https://example.com/**',r=>r.fulfill({status:404,body:''}));
  await page.addInitScript(({initData})=>{window.Telegram={WebApp:{initData,colorScheme:'light',ready(){},expand(){},close(){},onEvent(){},openTelegramLink(){},openLink(){},showConfirm(_m,cb){cb(true);},BackButton:{onClick(){},offClick(){},show(){},hide(){}}}};},{initData:sign(id)});
  await page.goto(config.catalogOrigin+'/catalog/');
  await page.locator('.market-grid [data-product="fleetday"]').waitFor();
  assert.equal(await page.locator('.premium-bottom-nav button').count(),5);
  const search=page.locator('.market-search');await search.fill('FleetDay');
  assert.equal(await page.locator('.market-grid .shop-product').count(),1);
  await page.locator('.market-grid [data-product="fleetday"]').getByRole('button',{name:'View details',exact:true}).click();
  await page.locator('#shop-dialog video.presentation-video').waitFor({state:'visible'});
  await page.getByRole('button',{name:'Close',exact:true}).click();
  const widthCheck=await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+2);
  assert.ok(widthCheck,'page overflows at '+width);
  await page.locator('.notification-bell').click();
  await page.locator('#shop-dialog .notification-card').first().waitFor({state:'visible',timeout:3000}).catch(()=>{});
  await page.getByRole('button',{name:'Close',exact:true}).click();
  await page.locator('.premium-bottom-nav button[aria-label="Profile"]').click();
  await page.locator('[data-view="profile"] .profile-stats').waitFor();
  const work=page.locator('.workspace-switch select');
  const values=await work.locator('option').evaluateAll(a=>a.map(x=>x.value));
  assert.ok(values.includes('owner')===(id===1));
  if(id===1){
   await work.selectOption('owner');
   await page.locator('.compact-owner-switch button').nth(1).click();
   await page.getByRole('button',{name:'System monitoring',exact:true}).click();
   await page.locator('#shop-dialog .monitor-card').first().waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Business reports',exact:true}).click();
   await page.locator('#shop-dialog .report-content').waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Media Library',exact:true}).click();
   await page.locator('#shop-dialog input[type=file]').waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Manage products',exact:true}).click();
   await page.locator('#shop-dialog .compact-owner-product').first().waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).click();
   await page.getByRole('button',{name:'Add product',exact:true}).click();
   await page.locator('#shop-dialog input[name=imageUrl]').waitFor();
   await page.getByRole('button',{name:'Close',exact:true}).click();
  }
  await work.selectOption('developer');
  await page.getByRole('button',{name:'Register as developer',exact:true}).waitFor();
  assert.equal(await page.locator('.premium-bottom-nav').count(),0);
  assert.deepEqual(errors,[],'uncaught JS errors at '+width+' for role '+id);
  await page.close();
  console.log('Browser smoke passed: role '+id+', '+width+'x'+height);
 }
}finally{await browser?.close();await new Promise(r=>server.close(r));store.close();await rm(dir,{recursive:true,force:true});}
