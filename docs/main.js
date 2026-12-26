'use strict';
{
const q = s => document.querySelector(s), hide = (s, v) => { q(s).hidden = v; };
const standalone = matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
const phone = /iPhone|iPad|Android/.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.userAgent));
let key, box, started = false;
const label = b => { const [, m, d] = b.reportDate.split('-'); return `${+m}/${+d}`; };
async function show() { showReports(await open_(key, box)); hide('#lock', true); hide('#wait', true); offerPush().catch(() => {}); }
function status(failed) { q('#status').textContent = !box || !key ? '' : `${label(box)}まで保存済み${failed ? '(更新できず)' : ''}`; }
async function refresh() {
  let failed = false;
  try { await sync(); } catch { failed = true; }
  box = await load('box');
  if (box && key) await show();
  if (!box) q('#wait').textContent = '日報を取得できませんでした。電波のある所で開き直してください。';
  status(failed);
}
q('#lock').addEventListener('submit', async e => {
  e.preventDefault(); const err = t => { q('#err').textContent = t; }; err('');
  if (!box) return err('日報を取得できていません。電波のある所で開き直してください。');
  const k = await makeKey(q('#pass').value, box);
  try { await open_(k, box); } catch { return err('合言葉が違うようです。もう一度入力してください。'); }
  key = k; q('#pass').value = '';
  try { await save('key', key); } catch { err('端末に保存できませんでした。空き容量を確認してください。'); }
  await show(); status();
});
q('#peek').onclick = () => { const p = q('#pass'); p.type = p.type === 'password' ? 'text' : 'password'; };
q('#stay').onclick = () => { hide('#install', true); start(); };

const b64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function offerPush() {
  if (!VAPID_PUBLIC || !('PushManager' in window) || Notification.permission === 'denied') return;
  const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
  // 登録が消えたり変わったりしたら、もう一度案内する
  if (sub && await load('sentEndpoint') === sub.endpoint) return hide('#push', true);
  if (!sub && Date.now() < (await load('pushLater') || 0)) return;
  hide('#push', false); if (sub) giveCode(sub);
}
function giveCode(sub) { q('#code').value = JSON.stringify(sub); hide('#codeBox', false); hide('#pushOn', true); q('#pushMsg').textContent = '最後に、このコードをコピーしてClaudeとの会話に貼り付けてください。'; }
q('#pushOn').onclick = async () => {
  if (await Notification.requestPermission() !== 'granted') { q('#pushMsg').textContent = '通知はオフのままです。アプリを開いたときに保存します。'; return; }
  try { giveCode(await (await navigator.serviceWorker.ready).pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) })); }
  catch { q('#pushMsg').textContent = '通知を登録できませんでした。電波のある所でもう一度押してください。'; }
};
q('#pushNo').onclick = async () => { await save('pushLater', Date.now() + 7 * 864e5); hide('#push', true); };
q('#copy').onclick = async () => { try { await navigator.clipboard.writeText(q('#code').value); q('#copy').textContent = 'コピーしました'; } catch { q('#code').select(); } };
q('#sent').onclick = async () => { await save('sentEndpoint', JSON.parse(q('#code').value).endpoint); hide('#push', true); };

async function start() {
  started = true; hide('#wait', false);
  key = await load('key'); box = await load('box');
  if (key && box) { try { await show(); } catch { key = null; } status(); }
  if (!key) hide('#lock', false);
  await refresh(); if (box) hide('#wait', true);
}
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
  navigator.serviceWorker.addEventListener('message', async e => { if (e.data === 'latest') location.hash = '#top'; box = await load('box'); if (box && key) { await show(); status(); } });
}
navigator.storage?.persist?.();
if (phone && !standalone) { hide('#install', false); hide('#wait', true); } else start();
document.addEventListener('visibilitychange', () => { if (!document.hidden && started) refresh(); });
}
