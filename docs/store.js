'use strict';
// アプリ画面と受信処理(sw.js)の両方で使う。暗号化された日報を端末に保存し、合言葉から作った鍵で開く。
const DB = () => new Promise((ok, ng) => { const r = indexedDB.open('btc-asakan', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ng(r.error); });
const kv = async (mode, f) => { const d = await DB(); return new Promise((ok, ng) => { const t = d.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => { d.close(); ok(q.result); }; t.onerror = () => { d.close(); ng(t.error); }; }); };
const load = k => kv('readonly', s => s.get(k));
const save = (k, v) => kv('readwrite', s => s.put(v, k));
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function makeKey(pass, box) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: un64(box.salt), iterations: box.iter }, raw, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
}
const open_ = async (key, box) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(box.iv) }, key, un64(box.data))));
// 最新の日報を取得する。鍵があれば開けることを確かめてから、保存済みと入れ替える。
// want(YYYY-MM-DD)を渡すと、その日の日報が配信されるまで数回取り直す
async function sync(want) {
  const key = await load('key'); let err;
  for (const wait of want ? [0, 4000, 8000] : [0]) {
    if (wait) await new Promise(r => setTimeout(r, wait));
    try {
      const r = await fetch('reports.enc.json?t=' + Date.now(), { cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const box = await r.json(), old = await load('box');
      if (key) await open_(key, box);
      if (!old || box.reportDate >= old.reportDate) await save('box', box);
      if (want && box.reportDate < want) throw new Error('まだ古い版です');
      return box;
    } catch (e) { err = e; }
  }
  throw err;
}
