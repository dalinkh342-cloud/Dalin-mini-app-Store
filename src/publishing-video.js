import { createHmac, timingSafeEqual } from 'node:crypto';

export const maxVideoBytes = 20 * 1024 * 1024;
const receiptLifetime = 60 * 60 * 1000;

function signature(payload, user, token) {
  return createHmac('sha256', token).update('publishing-video:' + user + ':' + payload).digest();
}

export function uploadReceipt(fileId, user, token, now) {
  const payload = Buffer.from(JSON.stringify({ fileId, expires: now + receiptLifetime })).toString('base64url');
  return payload + '.' + signature(payload, user, token).toString('base64url');
}

export function readUploadReceipt(receipt, user, token, now) {
  if (!token || typeof receipt !== 'string' || receipt.length > 1800) return '';
  const [payload, mac] = /^([\w-]+)\.([\w-]{43})$/.exec(receipt)?.slice(1) || [];
  if (!payload) return '';
  const received = Buffer.from(mac, 'base64url');
  if (received.length !== 32 || !timingSafeEqual(received, signature(payload, user, token))) return '';
  try {
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return claims.expires > now && typeof claims.fileId === 'string' ? claims.fileId : '';
  } catch {
    return '';
  }
}

export async function readVideo(request) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > maxVideoBytes) {
      request.resume();
      return null;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, bytes);
}
