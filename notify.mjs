// 新しい日報が公開URLで読めるようになってから、登録済みの端末へ通知する。
// PUSH_CONFIG = {"publicKey","privateKey","subscriptions":[...]}
import fs from 'node:fs';
import webpush from 'web-push';

if (!process.env.PUSH_CONFIG) { console.log('PUSH_CONFIG が未設定のため通知しません'); process.exit(0); }
const cfg = JSON.parse(process.env.PUSH_CONFIG);
const [owner, repo] = process.env.GITHUB_REPOSITORY.split('/');
const site = `https://${owner}.github.io/${repo}/`;
const date = JSON.parse(fs.readFileSync('docs/reports.enc.json')).reportDate;
const local = JSON.parse(fs.readFileSync('docs/reports.enc.json')).iv;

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
