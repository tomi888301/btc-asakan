// 新しい日報が公開URLで読めるようになってから、登録済みの端末へ通知する。
// 通知の鍵と登録端末は push.enc.json に暗号化してあり、Secret の ASAKAN_PASS(合言葉)で開く。
import fs from 'node:fs';
import webpush from 'web-push';

async function unlock(box, pass) {
  const un = s => Buffer.from(s, 'base64');
  const raw = await crypto.subtle.importKey('raw', Buffer.from(pass), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un(box.salt), iterations: box.iter }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  return JSON.parse(Buffer.from(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(box.iv) }, key, un(box.data))).toString());
}

const pass = process.env.ASAKAN_PASS?.trim();
if (!pass) { console.log('Secret の ASAKAN_PASS が未設定のため通知しません'); process.exit(0); }
const cfg = await unlock(JSON.parse(fs.readFileSync('push.enc.json')), pass);
if (!cfg.subscriptions.length) { console.log('登録された端末がまだありません'); process.exit(0); }
const [owner, repo] = process.env.GITHUB_REPOSITORY.split('/');
const site = `https://${owner}.github.io/${repo}/`;
const { reportDate: date, iv: local } = JSON.parse(fs.readFileSync('docs/reports.enc.json'));

let live = false;
for (let i = 0; i < 60 && !live; i++) {
  if (i) await new Promise(r => setTimeout(r, 10000));
  live = await fetch(`${site}reports.enc.json?t=${Date.now()}`).then(r => r.json()).then(b => b.iv === local, () => false);
}
if (!live) throw new Error('公開URLに新しい日報が出ませんでした');

const [y, m, d] = date.split('-').map(Number);
const label = `${m}/${d}(${'日月火水木金土'[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]})`;
let failed = 0;
for (const [i, sub] of cfg.subscriptions.entries()) {
  try {
    await webpush.sendNotification(sub, JSON.stringify({ date, label }), { TTL: 43200, urgency: 'high', vapidDetails: { subject: site, publicKey: cfg.publicKey, privateKey: cfg.privateKey } });
    console.log(`端末${i + 1}: 送信しました`);
  } catch (e) { failed++; console.log(`端末${i + 1}: 失敗 ${e.statusCode ?? e.message}${e.statusCode === 410 ? '(登録切れ。アプリで通知を登録し直してください)' : ''}`); }
}
if (failed) process.exit(1);
