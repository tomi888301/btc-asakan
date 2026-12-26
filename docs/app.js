'use strict';
{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const n0 = n => n.toLocaleString('en-US'), usd = n => n == null ? '未確認' : '$' + n0(n);
const md = d => `${+d.date.slice(5, 7)}/${+d.date.slice(8)}`, day = d => `${md(d)}(${d.weekday})`;
const MARK = { '当たり': ['hit', '○'], '一部当たり': ['part', '△'], '外れ': ['miss', '×'] };
const badge = d => d.verdict ? `<span class="v ${MARK[d.verdict][0]}">${MARK[d.verdict][1]} ${d.verdict}</span>` : '<span class="v wait">結果待ち</span>';
const move = (a, b) => a?.price && b.price ? `${md(a)}の朝から${b.price >= a.price ? '+' : '−'}${Math.abs((b.price / a.price - 1) * 100).toFixed(1)}%` : '';
const today = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Tokyo' });
const TERMS = { '建玉': 'まだ決済されていない先物の残高。多いほど急変しやすくなります。', '清算': '証拠金が足りなくなった取引が、強制的に決済されること。', 'ショート': '値下がりで利益が出る売りの取引。', 'ロング': '値上がりで利益が出る買いの取引。', '踏み上げ': '売り手の買い戻しが重なって、価格が急に上がること。', 'EMA': '直近の値動きを重く見た平均価格。', 'RSI': '買われすぎ・売られすぎの目安。30以下は売られすぎ、70以上は買われすぎとされます。', '資金調達率': '先物の買い手と売り手の間で払う手数料。プラスなら買い手が多め。', 'Fear & Greed': '市場の心理を0(恐怖)〜100(強欲)で表す指数。', 'ETF': '株のように売買できる投資信託。資金の流入は現物の買いにつながります。', '押し目': '上昇の途中で一時的に下げた場面。', '戻り売り': '下落後に少し上がった場面で売ること。', '損切り': '損失を広げないために決済すること。', '時間足終値': 'その時間の区切りでついた最後の価格。', 'SOPR': '動いたBTCが利益と損失のどちらで売られたかの目安。1未満は損失売りが多い状態。', 'MVRV': '時価と、保有者の平均取得額の比率。1未満は平均で含み損。', '満期': '先物やオプションの期限。前後で値動きが荒くなることがあります。' };
let docs = [], homeY = 0, wasHome = true;

const sentences = t => { let depth = 0, cur = '', out = []; for (const c of t) { cur += c; if (c === '(') depth++; if (c === ')') depth = Math.max(0, depth - 1); if (c === '。' && !depth) { out.push(cur); cur = ''; } } return cur ? [...out, cur] : out; };
const paras = t => sentences(t).map(x => `<p>${esc(x)}</p>`).join('');
const split = l => { const m = l.match(/^([^::。、]{1,16})[::]\s*(.+)$/); return m ? [m[1], m[2]] : ['', l]; };
const alts = t => '<ul>' + t.split(/\/(?=\D)/).map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
const fold = (title, inner) => `<details><summary>${esc(title)}</summary><div>${inner}</div></details>`;
const lesson = d => split(d.review.find(l => l.startsWith('教訓')) || '')[1];

const forecast = d => `<p class="mute">${day(d)}朝から24時間の予想</p><p class="call">${esc(d.call)}</p>${d.range ? `<p class="rng">${usd(d.range[0])}〜${n0(d.range[1])}</p>` : ''}<p class="mute">${[d.main && `メイン ${usd(d.main[0])}〜${n0(d.main[1])}`, d.confidence && `確度${d.confidence}%`].filter(Boolean).join('、')}</p>`;
const doubt = d => d.confidence ? `<p class="mute">確度${d.confidence}%は、${100 - d.confidence}%は外れる見込みという意味です。</p>` : '';

// 直近7日の予想幅と毎朝の価格
function drawTrend(svg) {
  const d = docs.slice(-7), W = svg.clientWidth, H = 250, L = 2, R = 34, T = 26, B = 28, last = d.length - 1;
  const vals = d.flatMap(q => [...(q.range || []), q.price]).filter(Boolean), pad = (Math.max(...vals) - Math.min(...vals)) * .06;
  const lo = Math.min(...vals) - pad, hi = Math.max(...vals) + pad, step = (W - L - R) / (d.length + 1.2), x = i => L + i * step, w = i => (i === last ? step * 2.2 : step) - 3, y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const tick = [500, 1000, 2000, 5000, 10000, 20000].find(t => (hi - lo) / t <= 4.5) || 50000;
  let s = '';
  for (let v = Math.ceil(lo / tick) * tick; v < hi; v += tick) s += `<line x1="0" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--plane)" stroke-width=".7"/><text x="${W}" y="${y(v) + 4}" text-anchor="end">${v / 1000}k</text>`;
  const box = (i, r, fill, edge, sw) => `<rect x="${x(i) + 1.5}" y="${y(r[1])}" width="${w(i)}" height="${y(r[0]) - y(r[1])}" fill="${fill}" stroke="${edge}" stroke-width="${sw}"/>`;
  d.forEach((q, i) => {
    const l = i === last, cx = x(i) + 1.5 + w(i) / 2;
    if (q.range) s += box(i, q.range, l ? 'var(--y)' : 'var(--plane)', 'none', 0) + (q.main ? box(i, q.main, l ? 'var(--y2)' : 'var(--deep)', 'none', 0) : '') + box(i, q.range, 'none', l ? 'var(--ink)' : 'var(--edge)', l ? 1.5 : 1);
    s += `<text x="${cx}" y="${H - 6}" text-anchor="middle" class="${l ? 'k' : ''}">${l ? day(q) : md(q)}</text>`;
    if (l && q.range) s += `<text class="k halo" x="${cx}" y="${y(q.range[1]) - 7}" text-anchor="middle">${n0(q.range[1])}</text><text class="k halo" x="${cx}" y="${y(q.range[0]) + 16}" text-anchor="middle">${n0(q.range[0])}</text>`;
  });
  const p = d.map((q, i) => q.price && [x(i) + 1.5, y(q.price)]).filter(Boolean), e = p.at(-1);
  s += `<polyline points="${p.map(a => a.join()).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round"/>` + p.map(a => `<circle cx="${a[0]}" cy="${a[1]}" r="3" fill="var(--ink)"/>`).join('') + `<circle cx="${e[0]}" cy="${e[1]}" r="6" fill="#111" stroke="#fff" stroke-width="2"/><text x="${e[0] + 12}" y="${e[1] + 5}" style="fill:#111;font-weight:600">${n0(d.at(-1).price)}</text>`;
  svg.innerHTML = s;
}
// 1日分: 予想幅と実際の高値・安値
function drawDay(svg, d) {
  const W = svg.clientWidth, has = d.high && d.low, H = has ? 104 : 72, v = [...d.range, d.price, d.high, d.low].filter(Boolean), lo = Math.min(...v), hi = Math.max(...v), x = a => 24 + (a - lo) / (hi - lo) * (W - 48);
  svg.style.height = H + 'px';
  const col = d.verdict ? ['var(--plane)', 'var(--deep)', 'var(--edge)'] : ['var(--y)', 'var(--y2)', 'var(--ink)'];
  const ends = (r, yy) => `<text class="k" x="${Math.max(0, x(r[0]) - 22)}" y="${yy}">${n0(r[0])}</text><text class="k" x="${Math.min(W, x(r[1]) + 22)}" y="${yy}" text-anchor="end">${n0(r[1])}</text>`;
  const mid = r => (x(r[0]) + x(r[1])) / 2, wd = r => x(r[1]) - x(r[0]);
  let s = `<text x="${mid(d.range)}" y="13" text-anchor="middle">予想</text>` + ends(d.range, 13) + `<rect x="${x(d.range[0])}" y="20" width="${wd(d.range)}" height="24" fill="${col[0]}"/>` + (d.main ? `<rect x="${x(d.main[0])}" y="20" width="${wd(d.main)}" height="24" fill="${col[1]}"/>` : '') + `<rect x="${x(d.range[0])}" y="20" width="${wd(d.range)}" height="24" fill="none" stroke="${col[2]}"/><circle cx="${x(d.price)}" cy="32" r="6" fill="#111" stroke="#fff" stroke-width="2"/>`;
  if (has) { const r = [d.low, d.high]; s += `<rect x="${x(d.low)}" y="58" width="${wd(r)}" height="10" fill="var(--ink)"/><text x="${mid(r)}" y="88" text-anchor="middle">実際</text>` + ends(r, 88); }
  else s += `<text x="${Math.min(W - 60, Math.max(60, x(d.price)))}" y="64" text-anchor="middle">朝の価格 ${n0(d.price)}</text>`;
  svg.innerHTML = s;
}

function home() {
  const t = docs.at(-1), p = docs.at(-2), done = docs.filter(d => d.verdict), c = k => done.filter(d => d.verdict === k).length, fresh = t.date === today();
  return `${fresh ? '' : `<div class="note"><p>いちばん新しい日報は${day(t)}です。今日の分はまだ届いていません。</p></div>`}
<div class="day mute">${esc(t.date.replaceAll('-', '/'))}(${esc(t.weekday)})朝の価格</div><h1>${usd(t.price)}</h1><p>${[t.yen && '約' + esc(t.yen), move(p, t)].filter(Boolean).join('、')}</p>
${t.summary ? `<ul>${t.summary.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
<div class="fc">${forecast(t)}${doubt(t)}<a class="btn" href="#d-${t.date}">${fresh ? '今日' : day(t)}の日報を読む</a></div>
<h2>予想と実際の価格</h2><svg id="trend" style="height:250px" role="img" aria-label="直近7日の予想幅と毎朝の価格"></svg>
<div class="key"><span><i style="background:var(--y)"></i>最新の予想</span><span><i style="background:var(--plane)"></i>過去の予想</span><span>● 朝の価格</span></div><p class="mute">帯は、その朝から24時間の予想幅です。濃い部分がメインの予想です。</p>
${p?.verdict ? `<h2>前回の予想の結果</h2><a class="note" style="display:block;color:inherit;text-decoration:none" href="#d-${p.date}"><span class="day" style="margin:0"><b>${day(p)}</b>${badge(p)}</span><p>${esc(lesson(p))}</p></a>` : ''}
<h2>予想の成績</h2><div class="marks">${done.slice(-30).map(d => `<span class="m ${MARK[d.verdict][0]}">${MARK[d.verdict][1]}</span>`).join('')}</div><p>○当たり${c('当たり')}回、△一部当たり${c('一部当たり')}回、×外れ${c('外れ')}回</p>${done.length < 30 ? `<p class="mute">まだ${done.length}回分なので、傾向とまでは言えません。</p>` : ''}
<h2>これまでの日報</h2><div class="list">${[...docs].reverse().map(d => `<a href="#d-${d.date}"><b>${md(d)}<small>${esc(d.weekday)}</small></b><span><b>${usd(d.price)}</b><small>${esc(d.call)}</small></span>${badge(d)}</a>`).join('')}</div>`;
}

function detail(i) {
  const d = docs[i], a = docs[i - 1], b = docs[i + 1], L = lesson(d);
  const result = d.verdict ? `<h2>この日の予想の結果</h2><p>${badge(d)}</p>${L ? `<div class="lesson"><b>教訓</b>${paras(L)}</div>` : ''}<dl>${d.review.filter(l => !l.startsWith('教訓')).map((l, k) => { const [h, t] = k ? split(l) : ['実際の動き', l.replace(/^実際は/, '')]; return `<dt>${esc(h)}</dt><dd>${paras(t)}</dd>`; }).join('')}</dl>` : '';
  const old = d.date !== today() ? `<p class="mute">${day(d)}の朝に書いた内容です。価格や売買の考え方は、今の相場には当てはまりません。</p>` : '';
  const part = ([h, t]) => /^トレード/.test(h) ? fold('売買の考え方の例(条件がそろったときだけ)', alts(t)) : /^サブ/.test(h) ? fold('ほかのシナリオ', alts(t)) : fold(h || '補足', paras(t));
  const main = d.body ? `<div class="toc"></div>${old}<div class="body">${d.body}</div>${result}` : `${result}<h2>予想の中身</h2>${old}${d.forecast.slice(1).map(split).map(part).join('')}${fold('予想したときの状況', paras(d.priceNote))}<p class="mute">この日は要点だけを保存しています。全文はGmailの日報メールにあります。</p>`;
  const text = (d.body || '').replace(/&amp;/g, '&') + d.forecast.join() + d.review.join(), terms = Object.keys(TERMS).filter(k => text.includes(k));
  return `<div class="day mute"><span>朝の価格</span>${badge(d)}</div><h1>${usd(d.price)}</h1><p>${[d.yen && '約' + esc(d.yen), move(a, d)].filter(Boolean).join('、')}</p>
<div class="fc">${forecast(d)}${d.range && d.price ? `<svg id="one" style="margin-top:14px" role="img" aria-label="予想幅${d.high ? 'と実際の値幅' : 'と朝の価格'}"></svg>${d.high ? '<p class="mute">●は朝の価格。実際の値幅は記事などからの目安です。</p>' : ''}` : ''}</div>
${main}${terms.length ? fold('この日報に出てくる用語', '<dl>' + terms.map(k => `<dt>${esc(k)}</dt><dd>${esc(TERMS[k])}</dd>`).join('') + '</dl>') : ''}
<nav>${a ? `<a href="#d-${a.date}">← ${day(a)}</a>` : '<span></span>'}${b ? `<a href="#d-${b.date}">${day(b)} →</a>` : ''}</nav>`;
}

function dress() {
  $$('.body table').forEach(t => {
    const rows = [...t.rows], cols = rows[0].cells.length, head = [...rows[0].cells].every(c => c.tagName === 'TH');
    if (cols === 2) t.className = 'two';
    else if (head && cols <= 4) { t.className = 'card'; const h = [...rows[0].cells].map(c => c.textContent); rows.slice(1).forEach(r => [...r.cells].forEach((c, i) => { c.dataset.l = h[i]; const s = document.createElement('span'); s.append(...c.childNodes); c.append(s); })); }
    else t.className = 'wide';
    const w = document.createElement('div'); w.className = 'scroll'; t.replaceWith(w); w.append(t);
  });
  const toc = $('.toc'); if (!toc) return;
  $$('#view h2').forEach(h => { const b = document.createElement('button'); b.className = 'sub'; b.textContent = h.textContent.replace(/^[①-⑳]\s*/, '').replace(/[::(].*$/, ''); b.onclick = () => h.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); toc.append(b); });
}
const at = () => docs.findIndex(d => location.hash === '#d-' + d.date);
function draw() { const i = at(); if (!$('#view').clientWidth) return; if ($('#trend')) drawTrend($('#trend')); if ($('#one') && i >= 0) drawDay($('#one'), docs[i]); }
function render() {
  if (!docs.length) return;
  const i = at(); $('#view').innerHTML = i < 0 ? home() : detail(i);
  $('#back').textContent = i < 0 ? 'BTC朝刊' : '← 一覧'; $('#title').textContent = i < 0 ? '' : day(docs[i]);
  dress(); draw();
}
addEventListener('scroll', () => { if (wasHome) homeY = scrollY; }, { passive: true });
addEventListener('hashchange', () => { wasHome = false; render(); const h = at() < 0; scrollTo(0, h ? homeY : 0); wasHome = h; });
let rw = 0; const ro = new ResizeObserver(([e]) => { const w = Math.round(e.contentRect.width); if (w && w !== rw) { rw = w; draw(); } }); ro.observe($('#view'));
let shown; window.showReports = list => { const s = JSON.stringify(list) + today(); if (shown === s) return; shown = s; docs = [...list].sort((a, b) => a.date < b.date ? -1 : 1); const y = scrollY; render(); wasHome = at() < 0; scrollTo(0, y); };
}
