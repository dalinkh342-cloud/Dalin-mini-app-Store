import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { mediaLibrary } from './media-library.js';
import { maxVideoBytes, readVideo, uploadReceipt } from './publishing-video.js';

const maxBody = 16_384;
const maxAge = 3600;
const root = '/catalog/';
const files = {
  '': ['index.html', 'text/html; charset=utf-8'],
  'catalog.css': ['catalog.css', 'text/css; charset=utf-8'],
  'catalog.js': ['catalog.js', 'text/javascript; charset=utf-8'],
  'owner-dashboard.js': ['owner-dashboard.js', 'text/javascript; charset=utf-8'],
  'telegram-ui.js': ['telegram-ui.js', 'text/javascript; charset=utf-8'],
  'ui-core.js': ['ui-core.js', 'text/javascript; charset=utf-8'],
  'view-shop.js': ['view-shop.js', 'text/javascript; charset=utf-8'],
  'view-chat.js': ['view-chat.js', 'text/javascript; charset=utf-8'],
  'view-finance.js': ['view-finance.js', 'text/javascript; charset=utf-8'],
  'view-developer.js': ['view-developer.js', 'text/javascript; charset=utf-8'],
  'view-orders.js': ['view-orders.js', 'text/javascript; charset=utf-8'],
  'view-owner.js': ['view-owner.js', 'text/javascript; charset=utf-8'],
  'view-notifications.js': ['view-notifications.js', 'text/javascript; charset=utf-8'],
  'view-help.js': ['view-help.js', 'text/javascript; charset=utf-8'],
  'view-monitor.js': ['view-monitor.js', 'text/javascript; charset=utf-8'],
  'view-reports.js': ['view-reports.js', 'text/javascript; charset=utf-8'],
  'report-csv.js': ['report-csv.js', 'text/javascript; charset=utf-8'],
  'view-media.js': ['view-media.js', 'text/javascript; charset=utf-8'],
  'view-studio.js': ['view-studio.js', 'text/javascript; charset=utf-8'],
  'workspace-nav.js': ['workspace-nav.js', 'text/javascript; charset=utf-8'],
  'premium.css': ['premium.css', 'text/css; charset=utf-8'],
  'premium-nav.js': ['premium-nav.js', 'text/javascript; charset=utf-8'],
  'shop-ui.js': ['shop-ui.js', 'text/javascript; charset=utf-8'],
  'shop-ui.css': ['shop-ui.css', 'text/css; charset=utf-8'],
  'staffday.webp': ['staffday.webp', 'image/webp'],
  'inventra.webp': ['inventra.webp', 'image/webp'],
  'luyvio.webp': ['luyvio.webp', 'image/webp'],
  'fleetday.webp': ['fleetday.webp', 'image/webp'],
  'dalin-family.webp': ['dalin-family.webp', 'image/webp'],
  'welcome.webp': ['welcome.webp', 'image/webp'],
  'khmer.woff2': ['khmer.woff2', 'font/woff2'],
  'khmer-bold.woff2': ['khmer-bold.woff2', 'font/woff2'],
  'welcome.jpg': ['welcome.jpg', 'image/jpeg'],
  'khmer.ttf': ['khmer.ttf', 'font/ttf'],
  'khmer-bold.ttf': ['khmer-bold.ttf', 'font/ttf'],
};
const chatActions = new Set(['staffday', 'inventra', 'luyvio', 'fleetday', 'mine', 'contact']);
const languages = new Set(['km', 'en']);

export function telegramProfile(initData, token, now = Date.now()) {
  if (typeof initData !== 'string' || initData.length > 16384) return;
  const fields = new URLSearchParams(initData);
  if (new Set(fields.keys()).size !== fields.size) return;
  const hash = fields.get('hash');
  if (!hash || !/^[a-f0-9]{64}$/i.test(hash)) return;
  const date = Number(fields.get('auth_date'));
  const age = Math.floor(now / 1000) - date;
  if (!Number.isSafeInteger(date) || age < -60 || age > maxAge) return;
  fields.delete('hash');
  fields.sort();
  const checkString = [...fields].map(([key, value]) => key + '=' + value).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token).digest();
  const expected = createHmac('sha256', secret).update(checkString).digest();
  if (!timingSafeEqual(expected, Buffer.from(hash, 'hex'))) return;
  try {
    const user = JSON.parse(fields.get('user'));
    if (Number.isSafeInteger(user?.id) && user.id > 0 && !user.is_bot) return user;
  } catch {
    return;
  }
}

function json(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  let bytes = 0;
  const chunks = [];
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > maxBody) {
      req.resume();
      return;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return;
  }
}

export function catalogHandler({ config, bot, telegram }) {
  if (!config.catalogOrigin) return;
  let uploading = false;
  const media=mediaLibrary(config);
  return async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    try {
      const path = req.url.split('?', 1)[0].slice(root.length);
      if(path.startsWith('media/')){
        if(!media||!await media.serve(req,res,path.slice(6)))return json(res,404,{error:'not_found'});
        return;
      }
      if(path==='media-upload'||path==='media-list'){
        const reject=(status,error)=>{req.resume();return json(res,status,{error});};
        if(req.method!=='POST')return reject(405,'method');
        if(req.headers.origin&&req.headers.origin!==config.catalogOrigin)return reject(403,'origin');
        const profile=telegramProfile(req.headers['x-telegram-init-data'],config.token);
        if(!profile)return reject(401,'telegram_session');
        if(!config.owners?.has(String(profile.id)))return reject(403,'forbidden');
        if(!media)return reject(503,'media_unavailable');
        if(path==='media-list'){req.resume();return json(res,200,await media.list());}
        const answer=await media.upload(req);return json(res,answer.status,answer.body);
      }
      if (path === 'publishing-video') {
        const reject = (status, error) => {
          req.resume();
          return json(res, status, { error });
        };
        if (req.method !== 'POST') return reject(405, 'method');
        if (req.headers.origin && req.headers.origin !== config.catalogOrigin) return reject(403, 'origin');
        const profile = telegramProfile(req.headers['x-telegram-init-data'], config.token);
        if (!profile) return reject(401, 'telegram_session');
        const user = String(profile.id);
        if (!config.owners?.has(user)) return reject(403, 'forbidden');
        if (req.headers['content-type'] !== 'video/mp4') return reject(415, 'update_video_invalid');
        if (Number(req.headers['content-length']) > maxVideoBytes) return reject(413, 'update_video_size');
        if (uploading) return reject(429, 'update_video_busy');
        uploading = true;
        try {
          const video = await readVideo(req);
          if (!video) return json(res, 413, { error: 'update_video_size' });
          if (video.length < 12 || video.toString('ascii', 4, 8) !== 'ftyp') {
            return json(res, 415, { error: 'update_video_invalid' });
          }
          const form = new FormData();
          form.append('chat_id', user);
          form.append('video', new Blob([video], { type: 'video/mp4' }), 'publishing-video.mp4');
          form.append('supports_streaming', 'true');
          form.append('disable_notification', 'true');
          form.append('caption', 'Dalin Apps · Publishing Studio');
          const message = await telegram('sendVideo', form, { timeout: 60_000 });
          const fileId = message?.video?.file_id;
          if (!fileId) return json(res, 502, { error: 'update_video_upload' });
          return json(res, 200, { receipt: uploadReceipt(fileId, user, config.token, Date.now()) });
        } catch {
          return json(res, 502, { error: 'update_video_upload' });
        } finally {
          uploading = false;
        }
      }
      if (path === 'api') {
        if (req.method !== 'POST') return json(res, 405, { error: 'method' });
        if (req.headers.origin && req.headers.origin !== config.catalogOrigin) {
          return json(res, 403, { error: 'origin' });
        }
        if (req.headers['content-type']?.split(';', 1)[0] !== 'application/json') {
          return json(res, 415, { error: 'content_type' });
        }
        const body = await readBody(req);
        if (!body || typeof body !== 'object' || Array.isArray(body)) return json(res, 400, { error: 'invalid_request' });
        const profile = telegramProfile(body.initData, config.token);
        if (!profile) return json(res, 401, { error: 'telegram_session' });
        const { action, language, requestId } = body;
        if (action === 'shop-open-bot' && bot.shop.isLive(body.product) &&
            typeof requestId === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId)) {
          return json(res, 200, bot.catalogAction({ profile, action: body.product, requestId }));
        }
        if (typeof action === 'string' && action.startsWith('shop-')) {
          const answer = bot.shop.api(String(profile.id), body, profile);
          return json(res, answer.status, answer.body);
        }
        const valid = action === 'session' || (action === 'language' && languages.has(language)) ||
          (chatActions.has(action) && typeof requestId === 'string' &&
            /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(requestId));
        if (!valid) return json(res, 400, { error: 'invalid_action' });
        return json(res, 200, bot.catalogAction({ profile, action, language, requestId }));
      }
      if (!Object.hasOwn(files, path)) return json(res, 404, { error: 'not_found' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'method' });
      const [name, type] = files[path];
      const content = await readFile(new URL('../public/catalog/' + name, import.meta.url));
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': content.length,
        'Cache-Control': path && !path.endsWith('.js') && !path.endsWith('.css') ? 'public, max-age=3600' : 'no-cache',
        'Content-Security-Policy': "default-src 'none'; script-src 'self' https://telegram.org; style-src 'self'; img-src 'self' https:; font-src 'self'; media-src https: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self' https://web.telegram.org",
      });
      res.end(req.method === 'HEAD' ? undefined : content);
    } catch (error) {
      console.error('Catalog request failed:', error.code || error.name);
      if (!res.headersSent && !res.destroyed) json(res, 500, { error: 'unavailable' });
    }
  };
}
