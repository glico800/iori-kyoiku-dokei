'use strict';
{
// 教育時計 … 時・分・秒の 針を うごかして、出された 時間に ぴったり 合わせる

// ===== ここを かえると あそびかたが かわる =====
const TOL = 0;            // 何秒まで ずれても 正解に するか（0＝ぴったり）
const PERSON_FIRST = 7;   // はじめに 人が 通るまで 何秒か
const PERSON_WAIT = 16;   // つぎの 人が 通るまで 何秒か（だいたい）
const PERSON_TIME = 4.2;  // 人が 通りすぎるのに 何秒 かかるか
const PEOPLE = [          // 通る 人。go＝行く ときの ことば、back＝もどって くる ときの ことば
  { go: 'トイレ行ってきます', back: 'スッキリ！', skin: '#ffd2a6', hair: '#3a2a22', top: '#ff8a3d', legs: '#2f62c4', style: 'short' },
  { go: 'トイレ行ってきます', back: '間に合った！', skin: '#f2b98a', hair: '#8a4b1f', top: '#8b5fd6', legs: '#3a3a52', style: 'long' },
  { go: 'トイレ行ってきます', back: '手も洗ったよ', skin: '#ffd2a6', hair: '#c9c9c9', top: '#3d9b6b', legs: '#7a5232', style: 'hige' },
  { go: 'トイレ行ってきます', back: 'ふう〜', skin: '#e3a06c', hair: '#22222e', top: '#e8413c', legs: '#22222e', style: 'cap' },
];
const HOUR_FOLLOWS = true;// 長い 針を うごかすと、短い 針も 本物の 時計みたいに ついてくる
// 空の 色。[何時, 上の 色, 下の 色]。針を まわすと 朝から 夜へ かわっていく
const SKY = [[0, '#1b2358', '#38479a'], [4.5, '#2a3375', '#6a5fb0'], [6, '#7fb2ee', '#ffc19a'], [8, '#6cc6ff', '#c9efff'], [15.5, '#6cc6ff', '#d6f0ff'], [17.5, '#f08a5a', '#ffd27a'], [19, '#3a3f8c', '#a868a8'], [21, '#1b2358', '#38479a'], [24, '#1b2358', '#38479a']];
// =============================================

const $ = id => document.getElementById(id);
const rnd = n => Math.floor(Math.random() * n), mod = (a, n) => ((a % n) + n) % n, TAU = Math.PI * 2;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const INK = '#2b2140', FONT = '"Mochiy Pop One","Hiragino Maru Gothic ProN",sans-serif';

// ----- きろく（この ブラウザの 中にだけ のこる） -----
const KEY = 'iori-kyoiku-dokei';
let save = { mute: false, look: 0 };
try { save = Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { /* のこせなくても あそべる */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* なにもしない */ } };

// ----- 音（ボタンを おしてから なる） -----
let ac, out;
function wake() {
  if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.connect(ac.destination); out.gain.value = save.mute ? 0 : 1; }
  if (ac.state !== 'running') ac.resume();
}
// 音を 1つ ならす（高さ、いつ、長さ、かたち、大きさ、さいごの 高さ）
function tone(f, at = 0, len = .15, type = 'triangle', vol = .2, to = f) {
  if (!ac) return;
  const n = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(to, n + len);
  a.gain.setValueAtTime(.0001, n); a.gain.linearRampToValueAtTime(vol, n + .005); a.gain.exponentialRampToValueAtTime(.0001, n + len);
  o.connect(a).connect(out); o.start(n); o.stop(n + len + .02);
}
// 音は 時計の チッチッ だけ。k＝0か 1で すこし 高さが かわる
function tick(k = 0) { tone(k ? 1500 : 1900, 0, .03, 'square', .09, 500); tone(3200, 0, .012, 'triangle', .1); }

// ----- 時計 -----
// 針：len＝長さ、knob＝つまみの 場所、n＝1まわりの めもりの 数（どれも 時計の 半径を 1とする）
const HANDS = [
  { id: 'h', kanji: '時', color: '#e8413c', knob: .40, w: .085, n: 12 },
  { id: 'm', kanji: '分', color: '#1f6fe0', knob: .64, w: .06, n: 60 },
  { id: 's', kanji: '秒', color: '#12965a', knob: 1.0, w: .025, n: 60 },
];
const t = { h: 10, m: 8, s: 35 };                         // いまの 針。時は 0〜23（短い 針が 2回転で 24時間）
let live = false;                                         // true＝本当の 今の 時間で うごく
const at0 = a => 1 / Math.max(Math.abs(Math.sin(a)), Math.abs(Math.cos(a)));   // 四角の ふちまでの ながさ
const angle = i => TAU * (i === 0 ? (t.h + (HOUR_FOLLOWS || live ? t.m / 60 : 0)) / 12 : t[HANDS[i].id] / 60);
// 針 i を、めもり d 個ぶん すすめる。分が 12を またぐと、時も かわる
function turn(i, d) {
  if (i === 0) t.h = mod(t.h + d, 24);
  else if (i === 1) { const m = t.m + d; if (HOUR_FOLLOWS) t.h = mod(t.h + Math.floor(m / 60), 24); t.m = mod(m, 60); }
  else t.s = mod(t.s + d, 60);
}

// 見えている 針の 向き。本当の 向きへ すばやく おいかける。spin＝合わせた あとの くるくる
const show = [0, 0, 0]; let spin = 0;
const now = () => { const d = new Date(); t.h = d.getHours(); t.m = d.getMinutes(); t.s = d.getSeconds(); return t.h; };

// ----- 画面 -----
const cv = $('cv'), g = cv.getContext('2d');
let W, H, D, cx, cy, R;
const look = () => LOOKS[save.look] || LOOKS[0];
// うしろの 絵と 時計の 絵は、1回 かいて とっておく（毎回 かくと おもいので）
const back = document.createElement('canvas'), body = document.createElement('canvas');
function paint() {
  const L = look(); if (!W || R < 5) return;
  back.width = body.width = W * D; back.height = body.height = H * D;
  const b = back.getContext('2d'), c = body.getContext('2d');
  b.scale(D, D); L.bg(b, W, H, cx, cy, R);
  c.scale(D, D); c.translate(cx, cy); c.scale(R, R); drawBody(c, L);
}
// 時計の 絵（針いがい）。まん中が 0、半径が 1
function drawBody(c, L) {
  const far = a => (L.square ? at0(a) : 1), E = L.square ? 1.2 : 1.12;   // E＝いちばん 外の わく
  const ball = r => { c.beginPath(); if (L.square) c.rect(-r, -r, r * 2, r * 2); else c.arc(0, 0, r, 0, TAU); }, art = (r, f) => { if (!f) return; c.save(); ball(r); c.clip(); f.call(L, c); c.restore(); };
  if (L.behind) L.behind(c); else { c.save(); c.translate(0, .05); ball(E); c.fillStyle = INK; c.fill(); c.restore(); }
  ball(E); c.fillStyle = L.rim; c.fill(); art(E, L.ring); c.strokeStyle = INK; c.lineWidth = .035; ball(E); c.stroke();
  ball(.9); c.fillStyle = L.face; c.fill(); art(.9, L.dial); c.strokeStyle = INK; c.lineWidth = .03; ball(.9); c.stroke();
  c.lineCap = 'round';
  for (let k = 0; k < 60; k++) { const a = TAU * k / 60, f = far(a), q = k % 5 ? .835 : .8; c.beginPath(); c.moveTo(Math.sin(a) * .865 * f, -Math.cos(a) * .865 * f); c.lineTo(Math.sin(a) * q * f, -Math.cos(a) * q * f); c.lineWidth = k % 5 ? .011 : .025; c.stroke(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  c.save(); c.scale(.01, .01); c.font = `18px ${FONT}`;    // 文字は 小さすぎると かけないので 100ばいで かく
  for (let k = 1; k <= 12; k++) { const a = TAU * k / 12, f = 68 * far(a), x = Math.sin(a) * f, y = -Math.cos(a) * f + .7; c.lineWidth = 5; c.strokeStyle = L.face; c.strokeText(k, x, y); c.fillStyle = L.num; c.fillText(k, x, y); }
  c.restore(); if (L.front) L.front(c);
}
function size() {
  D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = W * D; cv.height = H * D;
  const r = $('face').getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; R = Math.min(r.width, r.height) / 2 / 1.16 * (look().size || 1); cy += R * (look().drop || 0); paint();
}
// つまみまでの 長さ。四角い 時計の 秒は、四角い わくの 上を 走る
const reach = (i, a) => HANDS[i].knob * (i === 2 && look().square ? at0(a) : 1);
const at = (a, r) => [cx + Math.sin(a) * r * R, cy - Math.cos(a) * r * R];
function disc(x, y, r, fill, lw) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); if (lw) { g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); } }
function text(s, x, y, px, c) { g.font = `${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y + px * .04); }
// 空。星は 夜だけ 見える
const rgb = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16));
const stars = Array.from({ length: 46 }, () => [Math.random(), Math.random(), 1 + Math.random() * 2]);
let skyH = 12;
function drawSky(dt, T) {
  const L = look();
  skyH = mod(skyH + (mod(t.h + t.m / 60 - skyH + 12, 24) - 12) * (calm ? 1 : Math.min(1, dt * 9)), 24);
  const k = Math.max(1, SKY.findIndex(q => q[0] > skyH)), [A, B] = [SKY[k - 1], SKY[k]], f = (skyH - A[0]) / (B[0] - A[0]);
  const night = Math.max(0, Math.min(1, skyH < 12 ? 6 - skyH : skyH - 18));
  const mix = n => { const a = rgb(A[n]), b = rgb(B[n]); return `rgb(${a.map((v, i) => v + (b[i] - v) * f)})`; };
  if (L.sky) { const s = g.createLinearGradient(0, 0, 0, H); s.addColorStop(0, mix(1)); s.addColorStop(1, mix(2)); g.fillStyle = s; g.fillRect(0, 0, W, H); }
  g.globalAlpha = L.sky ? 1 - night * .7 : 1; g.drawImage(back, 0, 0, W, H); g.globalAlpha = 1;
  if (L.live) L.live(g, calm ? 1 : T, W, H, cx, cy, R);
  if (night && !L.dark && !L.sky) { g.globalAlpha = night * .62; g.fillStyle = '#151a52'; g.fillRect(0, 0, W, H); g.globalAlpha = 1; } // 夜は くらくする
  if (night && !L.dark) { g.globalAlpha = night; g.fillStyle = '#fff6c8'; for (const [x, y, r] of stars) { g.beginPath(); g.arc(x * W, y * H, r, 0, TAU); g.fill(); } g.globalAlpha = 1; }
}
function drawClock() {
  g.drawImage(body, 0, 0, W, H);
  // 午前・午後の まど。太陽か 月が 出る
  const pm = t.h >= 12, bx = cx, by = cy + R * .36, bw = R * .5, bh = R * .19;
  g.beginPath(); g.roundRect(bx - bw / 2, by - bh / 2, bw, bh, bh / 2); g.fillStyle = pm ? '#3b4bb8' : '#ffb52e'; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  text(pm ? '午後' : '午前', bx, by, R * .12, pm ? '#fff' : INK);
  // さきに 針を ぜんぶ、あとで つまみを ぜんぶ かく（かさなっても 字が 読める）
  for (const knobs of [false, true]) for (let i = 0; i < 3; i++) {
    const h = HANDS[i], a = show[i], p = at(a, reach(i, a)), q = at(a + Math.PI, .1), r = R * (i === 0 ? .125 : .11) * (drag && drag.i === i ? 1.2 : 1);
    g.lineCap = 'round';
    if (!knobs) for (const [w, c] of [[h.w * R + 11, '#fff'], [h.w * R + 6, INK], [h.w * R, h.color]]) { g.beginPath(); g.moveTo(...q); g.lineTo(...p); g.lineWidth = w; g.strokeStyle = c; g.stroke(); }
    if (!knobs) continue;
    if (look().square) { g.fillStyle = '#fff'; g.fillRect(p[0] - r - 1, p[1] - r - 1, r * 2 + 2, r * 2 + 2); g.fillStyle = h.color; g.strokeStyle = INK; g.lineWidth = 3; g.fillRect(p[0] - r + 3, p[1] - r + 3, r * 2 - 6, r * 2 - 6); g.strokeRect(p[0] - r + 3, p[1] - r + 3, r * 2 - 6, r * 2 - 6); }
    else { disc(...p, r + 4, '#fff'); disc(...p, r, h.color, 3); }
    text(h.kanji, ...p, r * 1.15, '#fff');
  }
  disc(cx, cy, R * .06, INK);
}

// ----- 針を つまむ -----
let drag = null;
const pointerAngle = e => Math.atan2(e.clientX - cx, cy - e.clientY);
const wrap = a => mod(a + Math.PI, TAU) - Math.PI;
// さわった ところに いちばん 近い 針（つまみ、なければ 針の 線）
function near(e) {
  let best = -1, bd = R * .2;
  HANDS.forEach((h, i) => { const [x, y] = at(angle(i), reach(i, angle(i))), d = Math.hypot(e.clientX - x, e.clientY - y); if (d < bd) { bd = d; best = i; } });
  if (best >= 0) return best;
  const r = Math.hypot(e.clientX - cx, e.clientY - cy) / R, a = pointerAngle(e); bd = .14;
  if (r < 1.7) HANDS.forEach((h, i) => { if (r > reach(i, a) + .12) return; const d = Math.abs(wrap(a - angle(i))) * Math.max(r, .25); if (d < bd) { bd = d; best = i; } });
  return best;
}
cv.addEventListener('pointerdown', e => {
  if (drag || !playing) return;
  const i = near(e); if (i < 0) return;
  try { cv.setPointerCapture(e.pointerId); } catch (err) { /* なくても うごく */ }
  drag = { i, id: e.pointerId, a: pointerAngle(e), rest: 0 };
});
cv.addEventListener('pointermove', e => {
  if (!drag || drag.id !== e.pointerId) return;
  if (Math.hypot(e.clientX - cx, e.clientY - cy) < R * .08) { drag.a = pointerAngle(e); return; } // まん中は 向きが あばれるので むし
  const a = pointerAngle(e); drag.rest += wrap(a - drag.a); drag.a = a;
  const step = TAU / HANDS[drag.i].n, n = Math.round(drag.rest / step);
  if (n) { drag.rest -= n * step; turn(drag.i, n); tick(drag.i); }
});
const drop = e => { if (drag && drag.id === e.pointerId) { drag = null; if (playing && hit()) win(); } };
cv.addEventListener('pointerup', drop); cv.addEventListener('pointercancel', drop);

// ----- 問題 -----
let goal = { h: 3, m: 25, s: 40 };
const secs = o => mod(o.h, 12) * 3600 + o.m * 60 + o.s;
const hit = () => { const d = Math.abs(secs(t) - secs(goal)); return Math.min(d, 43200 - d) <= TOL; };
const say = o => `<b class="j">${o.h % 12 || 12}</b>時 <b class="f">${o.m}</b>分 <b class="b">${o.s}</b>秒`;
let playing = false, scene = 'title', shown = '';
// 場面を かえる： title / set（針を 合わせる） / now（今の 時間を うつす）
function go(name, msg = '') {
  scene = name; playing = name === 'set'; live = !playing; drag = null; shown = '';
  document.querySelector('h1').hidden = name !== 'title';
  $('ask').hidden = name === 'title'; $('toTitle').hidden = name === 'title';
  $('msg').hidden = name === 'title'; $('msg').textContent = msg;
  $('go').hidden = playing;
  $('go').textContent = name === 'title' ? 'はじめる' : 'もう1回'; $('goNow').hidden = name !== 'title';
  size();
}
function start() {
  goal = { h: 1 + rnd(12), m: rnd(60), s: rnd(60) };
  Object.assign(t, { h: 8, m: 0, s: 0 });   // 朝 8時から はじめる
  go('set', '針を合わせてね'); $('ask').innerHTML = say(goal);
}
// ぴったり！ 針が くるっと まわって、本当の 今の 時間に なる
function win() { go('now', 'ぴったり！今の時間は'); spin = 1; burst(); }
$('go').onclick = () => { wake(); start(); };
$('goNow').onclick = () => { wake(); go('now', '今の時間は'); };
$('toTitle').onclick = () => { go('title'); };
$('mute').onclick = () => { save.mute = !save.mute; store(); if (out) out.gain.value = save.mute ? 0 : 1; $('mute').setAttribute('aria-pressed', save.mute); };
$('mute').setAttribute('aria-pressed', save.mute);

// ----- 時計の 見た目を えらぶ -----
const cards = [];
function openLooks() {
  $('looks').hidden = false;
  if (!cards.length) LOOKS.forEach((L, i) => {
    const b = document.createElement('button'), c = document.createElement('canvas'), n = 260; b.type = 'button'; c.width = c.height = n;
    const x = c.getContext('2d'), r = n / 2 / 1.2 * (L.size || 1);
    x.save(); x.beginPath(); x.roundRect(0, 0, n, n, 36); x.clip();
    if (L.sky) { x.fillStyle = SKY[3][1]; x.fillRect(0, 0, n, n); }
    L.bg(x, n, n, n / 2, n / 2, r); x.translate(n / 2, n / 2 + (L.size < .8 ? n * .07 : 0)); x.scale(r, r); drawBody(x, L); x.restore();
    b.append(c, L.name); b.onclick = () => { save.look = i; store(); wake(); $('looks').hidden = true; size(); };
    $('lkGrid').append(b); cards.push(b);
  });
  cards.forEach((b, i) => b.classList.toggle('now', i === save.look)); cards[save.look].scrollIntoView({ block: 'nearest' });
}
$('goLooks').onclick = () => { wake(); openLooks(); };
$('looks').onclick = e => { if (e.target.id === 'looks' || e.target.id === 'lkGrid') $('looks').hidden = true; };

// ----- 説明書 -----
let page = 1;
function openBook() {
  $('book').hidden = false; $('page1').hidden = page !== 1; $('page2').hidden = page !== 2; $('flip').textContent = page === 1 ? '次のページ' : '前のページ';
  const c = $('bookCv'), b = c.getContext('2d'), n = c.clientWidth, o = n / 2, d = Math.min(3, devicePixelRatio || 1);
  c.width = c.height = n * d; b.scale(d, d); b.textAlign = 'center'; b.textBaseline = 'middle'; b.lineCap = 'round'; b.lineJoin = 'round'; b.strokeStyle = INK;
  const pos = (a, r) => [o + Math.sin(a) * r * o, o - Math.cos(a) * r * o];
  const word = (s, a, r, px, col) => { const [x, y] = pos(a, r); b.font = `${n * px}px ${FONT}`; b.fillStyle = col; b.fillText(s, x, y + n * px * .04); };
  const F = page === 1 ? .66 : .5;                        // 時計の 大きさ
  b.beginPath(); b.arc(o, o, o * F, 0, TAU); b.fillStyle = '#fff'; b.fill(); b.lineWidth = 4; b.stroke();
  for (let k = 0; k < 60; k++) { const a = TAU * k / 60; b.beginPath(); b.moveTo(...pos(a, F - .02)); b.lineTo(...pos(a, F - (k % 5 ? .05 : .09))); b.lineWidth = k % 5 ? 1.5 : 3.5; b.stroke(); }
  for (let k = 1; k <= 12; k++) { const a = TAU * k / 12; word(k, a, F - .21, F * .114, INK); if (page === 1) word(k * 5 % 60 + '分', a, .84, .058, '#1f6fe0'); }
  if (page === 2) {                                       // うずまきの やじるし。内がわ＝1回転目、外がわ＝2回転目
    const r = v => .6 + v * .15;
    [['#ff9a2e', 0], ['#3b4bb8', 1]].forEach(([col, k]) => {
      b.beginPath(); for (let v = 0; v <= .955; v += .015) b.lineTo(...pos(TAU * (v + .015), r(k + v))); b.strokeStyle = col; b.lineWidth = n * .05; b.stroke();
      const e = r(k + .97), a = TAU * .975; b.beginPath(); b.moveTo(...pos(a, e - .085)); b.lineTo(...pos(a, e + .085)); b.lineTo(...pos(a + .16 / e, e + .012)); b.closePath(); b.fillStyle = col; b.fill();
    });
    b.strokeStyle = INK; b.lineWidth = n * .035; b.beginPath(); b.moveTo(o, o); b.lineTo(...pos(0, .2)); b.stroke(); b.strokeStyle = '#e8413c'; b.lineWidth = n * .022; b.stroke();
  }
}
$('flip').onclick = () => { page = 3 - page; openBook(); };
$('toBook').onclick = () => { page = 1; openBook(); };
$('closeBook').onclick = () => { $('book').hidden = true; };
$('book').onclick = e => { if (e.target === $('book')) $('book').hidden = true; };

// ----- 時計の 前を 通る 人 -----
let person = null, nextPerson = Infinity, who = 0;
function drawPerson(T) {
  if (scene === 'title') { person = null; nextPerson = Infinity; return; }
  if (nextPerson === Infinity) nextPerson = T + PERSON_FIRST;
  if (!person) { if (T < nextPerson || !$('book').hidden || !$('looks').hidden) return; person = { p: PEOPLE[who % PEOPLE.length], back: false, t: T }; who++; }
  const f = (T - person.t) / PERSON_TIME;
  if (f >= 1) { nextPerson = T + (person.back ? PERSON_WAIT * (.8 + Math.random() * .5) : 3); if (person.back) person = null; else { person.back = true; person.t = T + 3; } return; }
  if (f < 0) return;                                      // いま トイレ
  const P = person.p, d = person.back ? -1 : 1, base = Math.min(W, H) * .43 / 1.16, s = Math.min(base * 1.25, H * .36), feet = Math.min(H - 8, cy + base * 1.5);
  const x = d > 0 ? -s * .6 + f * (W + s * 1.2) : W + s * .6 - f * (W + s * 1.2), fast = person.back ? 11 : 19, w = calm ? 0 : Math.sin(T * fast), up = Math.abs(w) * s * .03;
  const limb = (pts, col, lw) => { for (const [e, c] of [[6, INK], [0, col]]) { g.beginPath(); pts.forEach(q => g.lineTo(q[0] * s, q[1] * s)); g.lineWidth = lw * s + e; g.strokeStyle = c; g.lineCap = g.lineJoin = 'round'; g.stroke(); } };
  const round = (X, Y, r, c) => disc(X * s, Y * s, r * s, c, 3);
  g.save(); g.translate(x, feet - up); g.scale(d, 1); g.rotate(person.back ? 0 : .1);
  const k = person.back ? .16 : .11;                      // 行く ときは ひざを とじて 小またで いそぐ
  for (const q of [-1, 1]) { const o = w * q * k; limb([[0, -.32], [o * .5 + .02, -.17], [o, -.03 - Math.max(0, w * q) * .05]], P.legs, .09); limb([[o, -.02 - Math.max(0, w * q) * .05], [o + .07, -.02 - Math.max(0, w * q) * .05]], '#fff', .06); }
  limb([[0, -.55], [0, -.36]], P.top, .25);
  if (person.back) limb([[0, -.58], [w * .16, -.42], [w * .16 + .08, -.36]], P.top, .075);   // もどりは うでを ふる
  else { limb([[-.04, -.58], [.13, -.46], [.08, -.33]], P.top, .075); round(.09, -.31, .04, P.skin); }  // おなかを おさえる
  if (P.style === 'long') limb([[-.1, -.9], [-.17, -.62]], P.hair, .13);
  round(.02, -.83, .17, P.skin);
  g.beginPath(); g.arc(0, -.86 * s, .175 * s, Math.PI * .95, Math.PI * 1.85); g.quadraticCurveTo(.02 * s, -.93 * s, -.17 * s, -.8 * s); g.closePath(); g.fillStyle = P.style === 'cap' ? '#ffd43b' : P.hair; g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
  if (P.style === 'cap') limb([[.12, -.93], [.27, -.92]], '#ffd43b', .035);
  g.strokeStyle = INK; g.lineWidth = .022 * s; g.lineCap = 'round'; g.beginPath();
  if (person.back) { g.arc(.12 * s, -.83 * s, .03 * s, Math.PI, TAU); g.moveTo(.15 * s, -.76 * s); g.arc(.11 * s, -.77 * s, .045 * s, .1, Math.PI - .1); }   // にこにこ
  else { g.moveTo(.08 * s, -.87 * s); g.lineTo(.13 * s, -.84 * s); g.lineTo(.08 * s, -.81 * s); g.moveTo(.06 * s, -.74 * s); g.lineTo(.09 * s, -.755 * s); g.lineTo(.12 * s, -.735 * s); g.lineTo(.15 * s, -.75 * s); }   // がまん
  g.stroke();
  if (P.style === 'hige') limb([[.1, -.78], [.16, -.78]], P.hair, .025);
  if (!person.back) for (const q of [0, .5]) { const v = (T * 1.6 + q) % 1; g.globalAlpha = 1 - v; disc((-.2 - v * .16) * s, (-.95 - v * .1 + q * .14) * s, .025 * s, '#6fd3ff', 1.5); g.globalAlpha = 1; }   // あせ
  g.restore();
  // ふきだし。画面から はみ出さない
  const word = person.back ? P.back : P.go, px = Math.max(17, Math.min(28, s * .14)); g.font = `${px}px ${FONT}`;
  const bw = g.measureText(word).width + px * 1.4, bh = px * 1.9, bx = Math.max(8, Math.min(W - bw - 8, x - bw / 2)), by = feet - s * 1.08 - bh - px * .6, tx = Math.max(bx + px, Math.min(bx + bw - px, x));
  g.beginPath(); g.roundRect(bx, by, bw, bh, bh / 2.4); g.lineWidth = 3; g.strokeStyle = INK; g.fillStyle = '#fff'; g.fill(); g.stroke();
  g.beginPath(); g.moveTo(tx - px * .4, by + bh - 2); g.lineTo(tx, by + bh + px * .6); g.lineTo(tx + px * .4, by + bh - 2); g.fill(); g.stroke(); g.fillRect(tx - px * .4 + 1, by + bh - 5, px * .8 - 2, 5);
  text(word, bx + bw / 2, by + bh / 2, px, INK);
}

// ----- ぴったりの ときの 紙ふぶき -----
let paper = [];
function burst() { if (calm) return; for (let k = 0; k < 90; k++) { const a = Math.random() * TAU, v = R * (1 + Math.random() * 3); paper.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - R, r: Math.random() * 6, c: ['#e8413c', '#1f6fe0', '#12965a', '#ffd43b', '#ff8fb8', '#fff'][k % 6], t: 1.6 + Math.random() * .7 }); } }
function drawPaper(dt) {
  paper = paper.filter(p => (p.t -= dt) > 0);
  for (const p of paper) { p.vx *= 1 - dt * 1.4; p.vy += (R * 5 - p.vy * 1.2) * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += dt * 7; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.r * 1.7)); g.globalAlpha = Math.min(1, p.t * 2); g.fillStyle = p.c; g.fillRect(-R * .045, -R * .03, R * .09, R * .06); g.restore(); }
}

let last = 0, sec = -1;
function frame(ms) {
  const dt = Math.min(.05, ((ms || 0) - last) / 1000); last = ms || 0;
  if (live) {
    const h = now();
    if (scene === 'now' && sec !== t.s) { sec = t.s; tick(t.s % 2); }        // 1秒ごとに チッ、チッ
    if (scene === 'now' && shown !== `${h}${t.m}:${t.s}`) { shown = `${h}${t.m}:${t.s}`; $('ask').innerHTML = `<small>${h < 12 ? '午前' : '午後'}</small>` + say(t); }
  }
  spin = calm ? 0 : Math.max(0, spin - dt / 1.1);
  for (let i = 0; i < 3; i++) show[i] = calm ? angle(i) : show[i] + wrap(angle(i) + spin * spin * TAU * (i + 1) - show[i]) * (spin ? 1 : Math.min(1, dt * 28));
  g.setTransform(D, 0, 0, D, 0, 0); drawSky(dt, last / 1000); drawClock(); drawPerson(last / 1000); drawPaper(dt);
  requestAnimationFrame(frame);
}
addEventListener('resize', () => { size(); if (!$('book').hidden) openBook(); }); document.fonts.ready.then(size); go('title'); frame();
}
