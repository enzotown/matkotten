/* Mät med Kotten — jämför längd, vikt och rymd i gläntan (och lyssna på lägesord).
   Fyra stationer i samma skogsglänta:
     langd   — tre pinnar mot samma mätlinje och en linjal med tolv steg: vilken är längst/kortast?
     vikt    — tre saker hänger i var sin fjäder: den tunga drar ner, den lätta sitter högt.
     burk    — tre burkar i olika storlek: vilken rymmer mest/minst vatten?
     lageord — var är bollen? i, på, under eller bredvid lådan (bild mot bild, inga ord att läsa).
   Barnet trycker på det den tror är rätt. Rätt svar: pling, stjärna och ett kvitto i ord.
   Fel svar: vänlig skakning + "Prova igen!" — aldrig minuspoäng, aldrig förlust.
   Tränar: jämförelseord (längst, kortast, tyngst, lättast, mest, minst), mätning som jämförelse
   (Lgr22: mätning, storlek och jämförelser), lägesord och ordförråd.
   Figuren är Kotten (kotten.js). Allt ritas i canvas — inget CDN, inga emoji. */
'use strict';

/* Skolappars kodsnutt: rapportera omgångar */
function skolStart() { try { window.skolappar?.event('round_start'); } catch (e) {} }
function skolKlar(pct) { try { window.skolappar?.event('round_done', Math.max(0, Math.min(100, Math.round(pct)))); } catch (e) {} }
function skolNiva(n) { try { window.skolappar?.event('level', Math.max(1, Math.min(50, Math.round(n)))); } catch (e) {} }

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');

/* ---------------- färger ---------------- */
const COL = {
  ink: '#3f3a34', dim: '#7d766c', cream: '#fffaf3', paper: '#fdf4e6',
  sky1: '#fdf4e6', sky2: '#f4e3c6',
  grass: '#c6d9a5', grassD: '#a4bd7f', grassL: '#dbe8be',
  wood: '#d9a35f', woodD: '#a8722f', woodL: '#e8c894',
  stone: '#b7bec3', stoneL: '#e2e7ea', stoneD: '#8f979d',
  water: '#4fb4e0', waterL: '#a8e0f4',
  star: '#f7c948', starD: '#dfa616',
  coral: '#ef8064', coralD: '#c9553f',
  mint: '#7bcbb6', mintD: '#4fae94',
  leaf: '#7cbe92', leafD: '#4f9d74',
  ball: '#ef7d52', ballD: '#c9553f'
};

/* ---------------- saker att mäta ---------------- */
const STEG = 12;                                   /* linjalen har tolv steg */
const PIN_TINT = ['#d9a35f', '#c08a4a', '#e0b47c']; /* tre träslag, en per pinne */

/* vikt 1 (lätt) till 4 (tung) — fjädern drar ner ju tyngre saken är */
const TUNGA = {
  fjader: { namn: 'Fjädern', vikt: 1 },
  apple:  { namn: 'Äpplet',  vikt: 2 },
  stock:  { namn: 'Stocken', vikt: 3 },
  sten:   { namn: 'Stenen',  vikt: 4 }
};

const BURKAR = [
  { id: 'liten',  namn: 'lilla burken',  w: 0.55, h: 0.58 },
  { id: 'mellan', namn: 'mellanburken',  w: 0.76, h: 0.80 },
  { id: 'stor',   namn: 'stora burken',  w: 1.00, h: 1.00 }
];

const LAGEN = {
  i:       { kvitto: 'Bollen ligger i lådan!' },
  pa:      { kvitto: 'Bollen ligger på lådan!' },
  under:   { kvitto: 'Bollen ligger under lådan!' },
  bredvid: { kvitto: 'Bollen ligger bredvid lådan!' }
};

/* åtta rundor: varje station två gånger, med olika fråga andra gången */
const PLAN = [
  { st: 'langd',   variant: 'langst' },
  { st: 'vikt',    variant: 'tyngst' },
  { st: 'burk',    variant: 'mest' },
  { st: 'lageord', variant: 'i' },
  { st: 'langd',   variant: 'kortast' },
  { st: 'vikt',    variant: 'lattast' },
  { st: 'burk',    variant: 'minst' },
  { st: 'lageord', variant: 'under' }
];
const ANTAL = PLAN.length;

/* ---------------- tillstånd ---------------- */
let W = 0, H = 0, DPR = 1;
const L = {};
const G = {
  screen: 'intro', runda: 0, data: null, stjarnor: 0,
  vald: null, solved: false, fel: 0, wrongId: null, wrongT: 0,
  t: 0, until: 0, pop: -9, fyll: 0, skaka: 0, bubble: null, free: null, freeT: 0
};
G.hits = [];

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function rundaNu() { return G.data; }

/* ---------------- slump och urval ---------------- */
function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
  }
  return a;
}
function pick3(a) { return shuffle(a.slice()).slice(0, 3); }

/* ---------------- rundorna byggs ---------------- */
function byggRunda(i) {
  const p = PLAN[i % ANTAL];
  const d = { st: p.st, variant: p.variant, opts: [], ratt: null, fraga: '', kvitto: '', scene: null };

  if (p.st === 'langd') {
    const vals = pick3([3, 4, 5, 6, 7, 8, 9, 10]);
    let bäst = 0;
    for (let k = 0; k < 3; k++) {
      if (p.variant === 'langst' ? vals[k] > vals[bäst] : vals[k] < vals[bäst]) bäst = k;
    }
    d.opts = vals.map((v, k) => ({ id: 'p' + k, kind: 'pinne', steg: v, tint: PIN_TINT[k % 3] }));
    d.ratt = 'p' + bäst;
    d.fraga = p.variant === 'langst' ? 'Vilken pinne är längst?' : 'Vilken pinne är kortast?';
    d.kvitto = (p.variant === 'langst' ? 'Den längsta' : 'Den kortaste') + ' pinnen! ' + vals[bäst] + ' steg.';

  } else if (p.st === 'vikt') {
    const ids = pick3(Object.keys(TUNGA));
    let bäst = ids[0];
    for (const id of ids) {
      const nu = TUNGA[id].vikt, b = TUNGA[bäst].vikt;
      if (p.variant === 'tyngst' ? nu > b : nu < b) bäst = id;
    }
    d.opts = shuffle(ids).map(id => ({ id: id, kind: 'sak', sak: id }));
    d.ratt = bäst;
    d.fraga = p.variant === 'tyngst' ? 'Vilken är tyngst?' : 'Vilken är lättast?';
    d.kvitto = TUNGA[bäst].namn + ' är ' + (p.variant === 'tyngst' ? 'tyngst' : 'lättast') + '!';

  } else if (p.st === 'burk') {
    let bäst = BURKAR[0];
    for (const b of BURKAR) {
      const yta = b.w * b.h, by = bäst.w * bäst.h;
      if (p.variant === 'mest' ? yta > by : yta < by) bäst = b;
    }
    d.opts = shuffle(BURKAR.slice()).map(b => ({ id: b.id, kind: 'burk', burk: b.id }));
    d.ratt = bäst.id;
    d.fraga = p.variant === 'mest' ? 'Vilken burk rymmer mest?' : 'Vilken burk rymmer minst?';
    d.kvitto = 'Det var ' + bäst.namn + '!';

  } else {
    const rel = p.variant;
    const andra = shuffle(Object.keys(LAGEN).filter(k => k !== rel));
    const kort = shuffle([rel, andra[0], andra[1]]);
    d.opts = kort.map((r, k) => ({ id: 'c' + k, kind: 'kort', rel: r }));
    d.ratt = 'c' + kort.indexOf(rel);
    d.scene = rel;
    d.fraga = 'Var är bollen?';
    d.kvitto = LAGEN[rel].kvitto;
  }
  return d;
}

/* ---------------- canvas och layout ---------------- */
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2.5);
  W = Math.max(300, window.innerWidth || 300);
  H = Math.max(300, window.innerHeight || 300);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  layout();
}

function layout() {
  L.portrait = H >= W;
  L.starR = clamp(Math.min(W, H) * 0.016, 8, 14);
  L.spkR = clamp(Math.min(W, H) * 0.032, 19, 30);
  L.hudCy = Math.max(L.starR + 12, H * 0.040);
  L.spkX = W - L.spkR - 12; L.spkY = L.hudCy;
  L.titleFs = clamp(W * 0.028, 12, 20);
  L.qFs = clamp(Math.min(W * 0.042, H * 0.038), 14, 26);
  L.qY = L.hudCy + Math.max(L.starR, L.spkR) + L.qFs * 0.95;
  L.kvittoFs = clamp(Math.min(W, H) * 0.026, 12, 18);
  L.kottenW = clamp(Math.min(W * 0.155, H * 0.185), 58, 190);
  L.kottenX = Math.max(L.kottenW * 0.52, W * 0.105);
  L.groundY = H * 0.985;

  const top = L.qY + L.qFs * 0.9;

  /* linjalen och pinnarna */
  L.px0 = W * 0.075;
  L.pmax = W * 0.855;
  L.ry = H * (L.portrait ? 0.735 : 0.755);
  L.rh = clamp(H * 0.055, 20, 44);
  L.pitch = (L.ry - 16 - top) / 3;
  L.pth = clamp(L.pitch * 0.40, 14, 34);

  /* fjädrarna med sakerna */
  L.hookY = top + clamp(H * 0.022, 12, 28);
  L.objR = clamp(Math.min(W * 0.085, H * 0.062), 26, 66);
  L.vBase = H * 0.055;
  L.vStep = H * 0.072;
  L.vX = [W * 0.22, W * 0.50, W * 0.78];

  /* burkarna på bänken */
  L.tableY = H * 0.815;
  const availH = Math.max(120, L.tableY - top);
  const gap = Math.min(W * 0.055, 26);
  L.uw = Math.min(availH * 0.44, (W * 0.90 - 2 * gap) / (1.00 + 0.76 + 0.55));
  L.burkGap = gap;
  L.burkTop = top;

  /* lådan och korten */
  L.kistaS = clamp(Math.min(W * 0.20, H * 0.17), 46, 190);
  L.kistaCx = W * 0.62;
  L.ballR = L.kistaS * 0.22;
  L.sceneBase = H * (L.portrait ? 0.44 : 0.46);
  L.cardY0 = H * 0.52;
  L.cardY1 = H * 0.92;
  L.cardGap = Math.max(8, Math.min(W * 0.035, 22));
}

/* ---------------- små rit-hjälpare ---------------- */
function rr(x, y, w, h, r) {
  r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function el(x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill; ctx.fill();
}
function setFont(fs, bold) {
  ctx.font = (bold === false ? '' : 'bold ') + fs.toFixed(1) + 'px ui-rounded, "Trebuchet MS", system-ui, sans-serif';
}
function mw(str, fs, bold) { setFont(fs, bold); return ctx.measureText(str).width; }
function text(str, x, y, fs, col, align, bold) {
  setFont(fs, bold);
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = col || COL.ink;
  ctx.fillText(str, x, y);
}
function textFit(str, x, y, fs, col, maxW, bold) {
  let f = fs;
  while (f > 11 && mw(str, f, bold) > maxW) f -= 1;
  text(str, x, y, f, col, 'center', bold);
}
function starPath(x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? r * 0.45 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function starP(x, y, r, fill, stroke) {
  starPath(x, y, r);
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = Math.max(1, r * 0.16); ctx.stroke(); }
}

/* ---------------- ljud ---------------- */
let actx = null;
function audio() {
  if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { actx = null; } }
  if (actx && actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}
function tone(freq, dur, type, vol, delay, slideTo) {
  const a = actx; if (!a) return;
  const t0 = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol || 0.05, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(a.destination);
  o.start(t0); o.stop(t0 + dur + 0.03);
}
const SND = {
  tryck: () => tone(520, 0.08, 'sine', 0.03),
  ratt: () => { [784, 1047, 1319].forEach((f, i) => tone(f, 0.15, 'triangle', 0.05, i * 0.06)); },
  fel: () => { tone(420, 0.13, 'sine', 0.03, 0, 320); tone(320, 0.15, 'sine', 0.024, 0.12, 240); },
  vatten: () => { [0, 0.10, 0.20, 0.30].forEach(d => tone(600, 0.09, 'sine', 0.022, d, 900)); },
  win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.12)); }
};

/* ---------------- röst ---------------- */
let voice = null;

function speak(str, now) {
  /* rösten är en inspelad mp3-fil (Shipholm TTS) – saknas den är appen tyst */
  if (!str) return;
  if (window.__rost && window.__rost(str)) return;
}
function say(str, sec) { G.bubble = { text: str, t: sec || 1.9 }; }

/* ---------------- gläntan ---------------- */
function drawSky() {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, COL.sky1); g.addColorStop(1, COL.sky2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  /* sol uppe till höger, bakom allt annat */
  el(W * 0.90, H * 0.075, Math.min(W, H) * 0.055, Math.min(W, H) * 0.055, 'rgba(255,224,138,.75)');
}
function drawBuske(x, baseY, w, seed) {
  el(x, baseY - w * 0.30, w * 0.52, w * 0.46, COL.leaf);
  el(x - w * 0.34, baseY - w * 0.18, w * 0.34, w * 0.30, COL.leafD);
  el(x + w * 0.34, baseY - w * 0.20, w * 0.32, w * 0.28, COL.leafD);
  el(x + w * 0.10 + Math.sin(seed) * 4, baseY - w * 0.52, w * 0.16, w * 0.13, COL.leaf);
}
function drawGround() {
  const gy = H * 0.86;
  ctx.fillStyle = COL.grass;
  ctx.beginPath();
  ctx.moveTo(0, gy + Math.sin(0.7) * 6);
  ctx.quadraticCurveTo(W * 0.5, gy - H * 0.05, W, gy + Math.sin(2.1) * 5);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = COL.grassD;
  ctx.beginPath();
  ctx.moveTo(0, H * 0.94);
  ctx.quadraticCurveTo(W * 0.5, H * 0.90, W, H * 0.945);
  ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath();
  ctx.fill();
  /* några strån */
  ctx.strokeStyle = 'rgba(79,157,116,.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = W * (0.06 + i * 0.105) + (i % 3) * 9;
    const y = H * 0.965 + (i % 2) * 8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 4, y - 12, x + 9, y - 17); ctx.stroke();
  }
  drawBuske(W * 0.035, H * 0.90, Math.min(W, H) * 0.075, 1.1);
  drawBuske(W * 0.965, H * 0.91, Math.min(W, H) * 0.065, 2.3);
}

/* ---------------- delar som återanvänds ---------------- */
function drawPinne(x, y, len, th, tint) {
  const r = th / 2;
  el(x + len / 2, y + th * 0.80, len * 0.5, th * 0.20, 'rgba(80,70,55,.13)');
  ctx.fillStyle = tint;
  rr(x, y - r, len, th, r); ctx.fill();
  ctx.save();
  rr(x, y - r, len, th, r); ctx.clip();
  ctx.strokeStyle = 'rgba(120,86,40,.28)'; ctx.lineWidth = Math.max(1, th * 0.07);
  for (let k = 1; k <= 3; k++) {
    const px = x + len * k / 4;
    ctx.beginPath(); ctx.moveTo(px, y - r); ctx.lineTo(px, y + r); ctx.stroke();
  }
  ctx.restore();
  el(x, y, r, r, '#f3ddb4');
  ctx.strokeStyle = 'rgba(120,86,40,.45)'; ctx.lineWidth = Math.max(1, th * 0.06);
  ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(90,62,30,.35)'; ctx.lineWidth = Math.max(1.5, th * 0.06);
  rr(x, y - r, len, th, r); ctx.stroke();
}
function drawLinjal(x, y, w, h) {
  rr(x, y, w, h, h * 0.30);
  ctx.fillStyle = '#f3ddb4'; ctx.fill();
  rr(x + 2, y + h * 0.06, w - 4, h * 0.30, h * 0.15);
  ctx.fillStyle = COL.woodL; ctx.fill();
  ctx.strokeStyle = 'rgba(120,86,40,.45)'; ctx.lineWidth = 2;
  rr(x, y, w, h, h * 0.30); ctx.stroke();
  const step = w / STEG;
  for (let i = 1; i < STEG; i++) {
    const px = x + i * step;
    const tall = i % 3 === 0;
    ctx.strokeStyle = tall ? 'rgba(120,86,40,.75)' : 'rgba(120,86,40,.45)';
    ctx.lineWidth = tall ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(px, y + h * 0.34);
    ctx.lineTo(px, y + h * (tall ? 0.90 : 0.68));
    ctx.stroke();
  }
}
function drawFjaderband(x, y0, y1, amt) {
  ctx.strokeStyle = '#8e8578'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  const turns = Math.max(4, Math.round((y1 - y0) / (amt * 0.55)));
  ctx.beginPath();
  for (let i = 0; i <= turns; i++) {
    const py = y0 + (y1 - y0) * i / turns;
    const px = x + (i % 2 ? amt : -amt);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
}
function drawSten(cx, cy, r) {
  ctx.beginPath();
  for (let i = 0; i < 7; i++) {
    const a = Math.PI * 2 * i / 7 + 0.4;
    const rad = r * (0.86 + 0.15 * Math.sin(i * 2.3));
    const px = cx + Math.cos(a) * rad * 1.10, py = cy + Math.sin(a) * rad * 0.88;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fillStyle = COL.stone; ctx.fill();
  ctx.strokeStyle = 'rgba(70,78,84,.35)'; ctx.lineWidth = Math.max(1.5, r * 0.08); ctx.stroke();
  el(cx - r * 0.28, cy - r * 0.26, r * 0.34, r * 0.24, COL.stoneL);
}
function drawStock(cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy - r * 0.10); ctx.rotate(-0.12);
  ctx.fillStyle = COL.woodD;
  rr(-r * 1.35, -r * 0.42, r * 2.7, r * 0.84, r * 0.42); ctx.fill();
  ctx.strokeStyle = 'rgba(90,62,30,.4)'; ctx.lineWidth = Math.max(1.4, r * 0.07);
  for (let k = -1; k <= 1; k++) {
    ctx.beginPath(); ctx.moveTo(k * r * 0.6, -r * 0.36); ctx.lineTo(k * r * 0.6, r * 0.36); ctx.stroke();
  }
  el(r * 1.35, 0, r * 0.42, r * 0.42, '#f3ddb4');
  ctx.strokeStyle = 'rgba(120,86,40,.5)'; ctx.lineWidth = Math.max(1.2, r * 0.06);
  ctx.beginPath(); ctx.arc(r * 1.35, 0, r * 0.24, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}
function drawApple(cx, cy, r) {
  el(cx, cy, r * 0.95, r * 0.92, '#d8544c');
  el(cx - r * 0.28, cy - r * 0.26, r * 0.28, r * 0.24, 'rgba(255,220,210,.75)');
  ctx.strokeStyle = '#7b4f38'; ctx.lineWidth = Math.max(2, r * 0.12); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx + r * 0.06, cy - r * 0.88); ctx.lineTo(cx + r * 0.12, cy - r * 1.24); ctx.stroke();
  ctx.fillStyle = COL.leaf;
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.45, cy - r * 1.10, r * 0.36, r * 0.18, -0.5, 0, Math.PI * 2);
  ctx.fill();
}
function drawFjader(cx, cy, r) {
  // a feather: a pointed vane with a notch, slanted barbs and a bare quill at the bottom
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(-0.55);
  ctx.fillStyle = COL.mint;
  ctx.beginPath();
  ctx.moveTo(0, -r * 1.25);
  ctx.quadraticCurveTo(r * 0.52, -r * 0.70, r * 0.40, r * 0.10);
  ctx.lineTo(r * 0.20, r * 0.02);
  ctx.quadraticCurveTo(r * 0.36, r * 0.50, 0, r * 0.82);
  ctx.quadraticCurveTo(-r * 0.46, r * 0.40, -r * 0.42, -r * 0.30);
  ctx.quadraticCurveTo(-r * 0.36, -r * 0.90, 0, -r * 1.25);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COL.mintD; ctx.lineWidth = Math.max(1.2, r * 0.05); ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const y = -r * 0.95 + i * r * 0.30;
    const half = r * (0.30 - Math.abs(i - 2.2) * 0.04);
    ctx.beginPath(); ctx.moveTo(0, y + r * 0.10); ctx.lineTo(half, y - r * 0.08); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, y + r * 0.10); ctx.lineTo(-half, y - r * 0.08); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(79,120,110,.95)'; ctx.lineWidth = Math.max(2, r * 0.10);
  ctx.beginPath(); ctx.moveTo(0, r * 1.25); ctx.lineTo(0, -r * 1.15); ctx.stroke();
  ctx.restore();
}
function drawTung(id, cx, cy, r) {
  if (id === 'sten') drawSten(cx, cy, r);
  else if (id === 'stock') drawStock(cx, cy, r);
  else if (id === 'apple') drawApple(cx, cy, r);
  else drawFjader(cx, cy, r);
}
function drawBurk(x, y, w, h, fyll) {
  const lidH = Math.max(8, h * 0.10);
  const innerY = y + lidH;
  const innerH = h - lidH;
  const bx = x + w * 0.05, bw = w * 0.90;
  /* glaset */
  rr(bx, innerY, bw, innerH, Math.min(w * 0.16, innerH * 0.30));
  ctx.fillStyle = 'rgba(214,240,250,.62)'; ctx.fill();
  /* vattnet */
  const wh = innerH * clamp(fyll, 0, 1) * 0.94;
  if (wh > 1) {
    const wy = innerY + innerH - wh;
    ctx.save();
    rr(bx, innerY, bw, innerH, Math.min(w * 0.16, innerH * 0.30));
    ctx.clip();
    ctx.fillStyle = COL.water;
    ctx.fillRect(bx, wy + 3, bw, wh);
    ctx.fillStyle = COL.waterL;
    ctx.beginPath();
    ctx.moveTo(bx, wy + 5);
    ctx.quadraticCurveTo(bx + bw * 0.5, wy - 5, bx + bw, wy + 5);
    ctx.lineTo(bx + bw, wy + 16); ctx.lineTo(bx, wy + 16);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  /* glans */
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  rr(bx + bw * 0.16, innerY + innerH * 0.16, bw * 0.12, innerH * 0.55, bw * 0.06); ctx.fill();
  ctx.strokeStyle = 'rgba(120,150,165,.65)'; ctx.lineWidth = Math.max(2, w * 0.035);
  rr(bx, innerY, bw, innerH, Math.min(w * 0.16, innerH * 0.30)); ctx.stroke();
  /* locket */
  rr(x - w * 0.02, y, w * 1.04, lidH * 1.20, lidH * 0.55);
  ctx.fillStyle = COL.mintD; ctx.fill();
  rr(x + w * 0.06, y + lidH * 0.12, w * 0.88, lidH * 0.50, lidH * 0.25);
  ctx.fillStyle = COL.mint; ctx.fill();
}
function drawBoll(cx, cy, r, t) {
  const bob = Math.sin(t * 3.1) * r * 0.04;
  el(cx, cy + r * 1.02 + bob, r * 0.95, r * 0.26, 'rgba(80,70,55,.16)');
  el(cx, cy + bob, r, r, COL.ball);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy + bob, r, 0, Math.PI * 2); ctx.clip();
  ctx.strokeStyle = COL.ballD; ctx.lineWidth = Math.max(2, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(cx - r, cy + bob - r * 0.20);
  ctx.quadraticCurveTo(cx, cy + bob + r * 0.34, cx + r, cy + bob - r * 0.20);
  ctx.stroke();
  ctx.restore();
  el(cx - r * 0.32, cy + bob - r * 0.34, r * 0.24, r * 0.18, 'rgba(255,240,225,.75)');
}
/* lådan (kistan) med bollen i, på, under eller bredvid — bak kant, sak, framsida */
function drawKista(cx, baseY, s, rel, ballR, t) {
  const w = 2 * s, h = 0.86 * s;
  const lift = (rel === 'under') ? ballR * 1.85 : 0;
  const bot = baseY - lift;
  const x0 = cx - s, yTop = bot - h;
  const back = h * 0.45;
  /* insidan — trapets, bredare upptill */
  ctx.beginPath();
  ctx.moveTo(x0 - s * 0.07, yTop);
  ctx.lineTo(x0 + w + s * 0.07, yTop);
  ctx.lineTo(x0 + w - s * 0.02, yTop + back);
  ctx.lineTo(x0 + s * 0.02, yTop + back);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, yTop, 0, yTop + back);
  g.addColorStop(0, '#33291f'); g.addColorStop(1, '#6b5747');
  ctx.fillStyle = g; ctx.fill();
  /* ljus bakkant */
  ctx.strokeStyle = 'rgba(255,246,230,.55)'; ctx.lineWidth = Math.max(1.5, s * 0.035);
  ctx.beginPath();
  ctx.moveTo(x0 - s * 0.05, yTop + 1); ctx.lineTo(x0 + w + s * 0.05, yTop + 1);
  ctx.stroke();
  /* bollen: under lådan ritas den före framsidan, i lådan efter insidan */
  if (rel === 'under') drawBoll(cx, baseY - ballR * 0.95, ballR, t);
  else if (rel === 'i') drawBoll(cx, yTop + back - ballR * 0.25, ballR, t);
  /* framsidan */
  rr(x0, yTop + back, w, h - back, s * 0.05);
  ctx.fillStyle = COL.wood; ctx.fill();
  ctx.save();
  rr(x0, yTop + back, w, h - back, s * 0.05); ctx.clip();
  ctx.strokeStyle = 'rgba(120,86,40,.30)'; ctx.lineWidth = Math.max(1.5, s * 0.035);
  for (let k = 1; k <= 2; k++) {
    const py = yTop + back + (h - back) * k / 3;
    ctx.beginPath(); ctx.moveTo(x0, py); ctx.lineTo(x0 + w, py); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90,62,30,.45)'; ctx.lineWidth = Math.max(3, s * 0.07);
  ctx.beginPath(); ctx.moveTo(cx, yTop + back); ctx.lineTo(cx, yTop + h); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(90,62,30,.45)'; ctx.lineWidth = Math.max(2, s * 0.045);
  rr(x0, yTop + back, w, h - back, s * 0.05); ctx.stroke();
  /* bollen på eller bredvid lådan */
  if (rel === 'pa') drawBoll(cx, yTop - ballR * 0.88, ballR, t);
  else if (rel === 'bredvid') drawBoll(cx + s + ballR * 1.15, bot - ballR * 0.92, ballR, t);
  else el(cx, bot + 2, s * 0.94, s * 0.12, 'rgba(80,70,55,.14)');
  /* under lådan: lådan står på två ben så bollen syns ligga under den */
  if (rel === 'under') {
    ctx.fillStyle = COL.woodD;
    ctx.strokeStyle = 'rgba(90,62,30,.45)';
    ctx.lineWidth = Math.max(1.5, s * 0.03);
    for (const lx of [x0 + s * 0.14, x0 + w - s * 0.28]) {
      rr(lx, bot, s * 0.14, lift, s * 0.05);
      ctx.fill(); ctx.stroke();
    }
  }
}

/* ---------------- Kotten ---------------- */
function drawKotten(glad) {
  const fy = L.groundY;
  el(L.kottenX, fy + 2, L.kottenW * 0.30, L.kottenW * 0.075, 'rgba(80,70,55,.16)');
  const bob = Math.sin(G.t * 2.6) * L.kottenW * 0.010;
  KOTTEN.drawAtFeet(ctx, L.kottenX, fy + bob, L.kottenW,
    { wave: (glad || G.solved) ? 0.65 + Math.sin(G.t * 5) * 0.28 : 0.12 });
}

/* ---------------- HUD ---------------- */
function drawHud() {
  /* stjärnorna till vänster */
  const r = L.starR, gap = r * 2.5, x0 = Math.max(12, 76) + r, y = L.hudCy;
  for (let i = 0; i < ANTAL; i++) {
    const x = x0 + i * gap;
    if (i < G.stjarnor) {
      const pop = (i === G.stjarnor - 1) ? 1 + Math.max(0, 0.5 - G.pop * 0.8) : 1;
      starP(x, y, r * pop, COL.star, COL.starD);
    } else {
      starPath(x, y, r * 0.9);
      ctx.strokeStyle = 'rgba(63,58,52,.22)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
  /* titeln i mitten av HUD-raden */
  const titel = 'Mät med Kotten';
  if (mw(titel, L.titleFs) < W - 2 * (x0 + ANTAL * gap + L.spkR * 2 + 16)) {
    text(titel, W / 2, y, L.titleFs, COL.dim);
  }
  /* högtalaren till höger — frågan läses upp igen */
  el(L.spkX, L.spkY, L.spkR, L.spkR, 'rgba(255,250,243,.95)');
  ctx.strokeStyle = 'rgba(63,58,52,.16)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(L.spkX, L.spkY, L.spkR, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COL.ink;
  ctx.beginPath();
  ctx.moveTo(L.spkX - L.spkR * 0.46, L.spkY - L.spkR * 0.16);
  ctx.lineTo(L.spkX - L.spkR * 0.14, L.spkY - L.spkR * 0.16);
  ctx.lineTo(L.spkX + L.spkR * 0.20, L.spkY - L.spkR * 0.46);
  ctx.lineTo(L.spkX + L.spkR * 0.20, L.spkY + L.spkR * 0.46);
  ctx.lineTo(L.spkX - L.spkR * 0.14, L.spkY + L.spkR * 0.16);
  ctx.lineTo(L.spkX - L.spkR * 0.46, L.spkY + L.spkR * 0.16);
  ctx.closePath(); ctx.fill();
  if (r) { }
  /* frågan */
  const d = rundaNu();
  if (d) textFit(d.fraga, W / 2, L.qY, L.qFs, COL.dim, W - 24, false);
  G.hits.push({ id: 'spk', kind: 'spk', x: L.spkX, y: L.spkY, w: L.spkR * 2.4, h: L.spkR * 2.4 });
}

/* ---------------- station: längd ---------------- */
function drawLangd(d) {
  const step = L.pmax / STEG;
  /* mätlinjen: alla pinnar börjar på samma ställe */
  ctx.save();
  ctx.setLineDash([7, 7]);
  ctx.strokeStyle = 'rgba(63,58,52,.30)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(L.px0, L.qY + L.qFs * 0.8);
  ctx.lineTo(L.px0, L.ry + L.rh * 0.5);
  ctx.stroke();
  ctx.restore();
  /* pinnarna */
  for (let k = 0; k < d.opts.length; k++) {
    const o = d.opts[k];
    const y = L.qY + L.qFs * 0.9 + L.pitch * (k + 0.5);
    const len = o.steg * step;
    const ratt = G.solved && o.id === d.ratt;
    const skak = (G.wrongId === o.id && G.wrongT > 0) ? Math.sin(G.t * 60) * 5 : 0;
    if (o.id === G.vald && !G.solved) {
      ctx.save();
      ctx.shadowColor = 'rgba(123,203,182,.9)'; ctx.shadowBlur = 16;
      drawPinne(L.px0 + skak, y, len, L.pth, o.tint);
      ctx.restore();
    } else {
      drawPinne(L.px0 + skak, y, len, L.pth, o.tint);
    }
    if (ratt) {
      const p = 0.5 + 0.5 * Math.sin(G.t * 4.2);
      ctx.strokeStyle = 'rgba(79,174,148,' + (0.55 + 0.4 * p) + ')';
      ctx.lineWidth = Math.max(4, L.pth * 0.22);
      rr(L.px0 - 7, y - L.pth * 0.75, len + 14, L.pth * 1.5, L.pth);
      ctx.stroke();
      /* antalet steg skrivs ut på linjalen */
      text(o.steg + ' steg', Math.min(L.px0 + len + 44, W - 30), y, clamp(L.pth * 0.72, 12, 20), COL.mintD);
    }
    G.hits.push({
      id: o.id, kind: 'opt', x: L.px0 + len / 2, y: y,
      w: Math.max(70, len), h: Math.max(62, Math.min(L.pitch - 6, L.pth * 2.6))
    });
  }
  drawLinjal(L.px0, L.ry, L.pmax, L.rh);
}

/* ---------------- station: vikt ---------------- */
function drawVikt(d) {
  const r = L.objR;
  /* mätlinjen: hit når en lätt sak upp */
  ctx.save();
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = 'rgba(63,58,52,.28)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.08, L.hookY + L.vBase + r * 0.92);
  ctx.lineTo(W * 0.92, L.hookY + L.vBase + r * 0.92);
  ctx.stroke();
  ctx.restore();
  for (let k = 0; k < d.opts.length; k++) {
    const o = d.opts[k];
    const x = L.vX[k];
    const vikt = TUNGA[o.sak].vikt;
    const y = L.hookY + L.vBase + (vikt - 1) * L.vStep + r;
    /* krok och fjäder */
    ctx.fillStyle = COL.woodD;
    rr(x - r * 0.55, L.hookY - r * 0.60, r * 1.10, r * 0.46, r * 0.14); ctx.fill();
    ctx.strokeStyle = 'rgba(90,62,30,.35)'; ctx.lineWidth = 2;
    rr(x - r * 0.55, L.hookY - r * 0.60, r * 1.10, r * 0.46, r * 0.14); ctx.stroke();
    drawFjaderband(x, L.hookY - r * 0.14, y - r * 0.85, Math.max(3, r * 0.16));
    const ratt = G.solved && o.id === d.ratt;
    const skak = (G.wrongId === o.id && G.wrongT > 0) ? Math.sin(G.t * 60) * 5 : 0;
    if (ratt) {
      const p = 0.5 + 0.5 * Math.sin(G.t * 4.2);
      ctx.strokeStyle = 'rgba(79,174,148,' + (0.55 + 0.4 * p) + ')';
      ctx.lineWidth = Math.max(4, r * 0.16);
      ctx.beginPath(); ctx.arc(x + skak, y, r * 1.34, 0, Math.PI * 2); ctx.stroke();
    } else if (o.id === G.vald && !G.solved) {
      ctx.save();
      ctx.shadowColor = 'rgba(123,203,182,.9)'; ctx.shadowBlur = 16;
    }
    drawTung(o.sak, x + skak, y, r);
    if (!ratt && o.id === G.vald && !G.solved) ctx.restore();
    G.hits.push({
      id: o.id, kind: 'opt', x: x, y: y,
      w: Math.max(76, r * 2.7), h: Math.max(76, r * 2.6)
    });
  }
}

/* ---------------- station: burkar ---------------- */
function drawBurkBana(d) {
  const r = L.uw;
  const totalW = (1.00 + 0.76 + 0.55) * r + 2 * L.burkGap;
  let x = (W - totalW) / 2;
  /* bänken */
  ctx.fillStyle = 'rgba(195,154,99,.35)';
  rr(x - 14, L.tableY - 6, totalW + 28, 14, 7); ctx.fill();
  ctx.fillStyle = COL.woodD;
  rr(x - 14, L.tableY + 4, totalW + 28, 12, 6); ctx.fill();
  const ordning = d.opts;
  for (let k = 0; k < ordning.length; k++) {
    const o = ordning[k];
    const b = BURKAR.filter(q => q.id === o.burk)[0];
    const w = b.w * r, h = b.h * (L.tableY - L.burkTop);
    const bx = x + w / 2;
    const ratt = G.solved && o.id === d.ratt;
    const fyll = G.solved ? (ratt ? G.fyll : G.fyll * 0.98) : 0;
    const skak = (G.wrongId === o.id && G.wrongT > 0) ? Math.sin(G.t * 60) * 5 : 0;
    if (ratt) {
      const p = 0.5 + 0.5 * Math.sin(G.t * 4.2);
      ctx.strokeStyle = 'rgba(79,174,148,' + (0.55 + 0.4 * p) + ')';
      ctx.lineWidth = Math.max(4, w * 0.05);
      rr(x - w * 0.12, L.tableY - h - 18, w * 1.24, h + 26, w * 0.14); ctx.stroke();
      text(b.namn, bx, L.tableY - h - 34, clamp(w * 0.20, 12, 19), COL.mintD);
    } else if (o.id === G.vald && !G.solved) {
      ctx.save();
      ctx.shadowColor = 'rgba(123,203,182,.9)'; ctx.shadowBlur = 16;
    }
    drawBurk(x + skak, L.tableY - h, w, h, fyll);
    if (!ratt && o.id === G.vald && !G.solved) ctx.restore();
    G.hits.push({
      id: o.id, kind: 'opt', x: bx, y: L.tableY - h * 0.55,
      w: Math.max(76, w * 1.15), h: Math.max(76, h * 1.05)
    });
    x += w + L.burkGap;
  }
}

/* ---------------- station: lägesord ---------------- */
function drawLageord(d) {
  const s = L.kistaS, ballR = L.ballR;
  /* scenen: lådan och bollen */
  drawKista(L.kistaCx, L.sceneBase, s, d.scene, ballR, G.t);
  /* korten */
  const n = 3;
  const cw = Math.min((W - 2 * L.cardGap * (n - 1) - 2 * 16) / n, W * 0.30);
  const ch = L.cardY1 - L.cardY0;
  const total = cw * n + L.cardGap * (n - 1);
  let cx = (W - total) / 2;
  for (let k = 0; k < n; k++) {
    const o = d.opts[k];
    const ratt = G.solved && o.id === d.ratt;
    const skak = (G.wrongId === o.id && G.wrongT > 0) ? Math.sin(G.t * 60) * 5 : 0;
    const cs = Math.min(cw * 0.28, ch * 0.26);
    ctx.save();
    ctx.translate(skak, 0);
    rr(cx, L.cardY0, cw, ch, Math.min(cw, ch) * 0.10);
    ctx.fillStyle = ratt ? '#e9faf2' : 'rgba(255,250,243,.96)'; ctx.fill();
    ctx.lineWidth = Math.max(3, Math.min(cw, ch) * 0.018);
    ctx.strokeStyle = ratt ? COL.mintD
      : (G.wrongId === o.id && G.wrongT > 0 ? COL.coral
        : (G.vald === o.id && !G.solved ? COL.mint : 'rgba(63,58,52,.18)'));
    ctx.stroke();
    if (ratt) {
      const p = 0.5 + 0.5 * Math.sin(G.t * 4.2);
      ctx.save();
      ctx.shadowColor = 'rgba(79,174,148,.65)'; ctx.shadowBlur = 14 + 8 * p;
      rr(cx, L.cardY0, cw, ch, Math.min(cw, ch) * 0.10);
      ctx.strokeStyle = 'rgba(79,174,148,' + (0.5 + 0.4 * p) + ')';
      ctx.stroke();
      ctx.restore();
    }
    drawKista(cx + cw / 2, L.cardY0 + ch * 0.80, cs, o.rel, cs * 0.22, G.t);
    ctx.restore();
    G.hits.push({ id: o.id, kind: 'opt', x: cx + cw / 2, y: L.cardY0 + ch / 2, w: cw, h: ch });
    cx += cw + L.cardGap;
  }
}

/* ---------------- kvittot längst ner ---------------- */
function drawKvitto() {
  if (G.screen !== 'spel') return;
  if (G.bubble && G.bubble.t > 0) {
    const fs = L.kvittoFs;
    const tw = Math.min(W - 24, mw(G.bubble.text, fs) + fs * 2.4);
    const h = fs * 2.1;
    const y = H - h - 8;
    ctx.save();
    ctx.globalAlpha = clamp(G.bubble.t / 0.35, 0, 1);
    rr(W / 2 - tw / 2, y, tw, h, h / 2);
    ctx.fillStyle = 'rgba(255,250,243,.96)'; ctx.fill();
    ctx.strokeStyle = 'rgba(63,58,52,.14)'; ctx.lineWidth = 2; ctx.stroke();
    text(G.bubble.text, W / 2, y + h / 2, fs, COL.ink);
    ctx.restore();
  }
}

/* ---------------- knappar ---------------- */
function drawVidare(cx, cy, r, typ, tint, tintD) {
  const pulse = 1 + 0.035 * Math.sin(G.t * 6.2);
  el(cx, cy + r * 0.12, r * 0.98, r * 0.32, 'rgba(80,70,55,.16)');
  el(cx, cy, r * 1.02 * pulse, r * 1.02 * pulse, tintD);
  el(cx, cy - r * 0.03, r * 0.94 * pulse, r * 0.94 * pulse, tint);
  ctx.fillStyle = '#fff';
  if (typ === 'play') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.22, cy - r * 0.36);
    ctx.lineTo(cx + r * 0.44, cy);
    ctx.lineTo(cx - r * 0.22, cy + r * 0.36);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.17; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.40, Math.PI * 0.35, Math.PI * 1.85); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.14, cy - r * 0.58);
    ctx.lineTo(cx + r * 0.52, cy - r * 0.36);
    ctx.lineTo(cx + r * 0.20, cy - r * 0.06);
    ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill();
  }
}
function drawKnapp(cx, cy, r, typ, text_under, tint, tintD) {
  drawVidare(cx, cy, r, typ, tint, tintD);
  if (text_under) text(text_under, cx, cy + r + 20, clamp(r * 0.32, 12, 17), COL.ink);
  G.hits.push({ id: 'start', kind: 'knapp', x: cx, y: cy, w: r * 2.3, h: r * 2.3 });
}

/* ---------------- skärmar ---------------- */
function drawIntro() {
  const fy = H * 0.70;
  const s = clamp(Math.min(W, H) * 0.055, 22, 60);
  /* de tre stationerna som en liten rad */
  drawPinne(W * 0.10, fy - s * 1.6, s * 3.0, s * 0.8, PIN_TINT[0]);
  drawSten(W * 0.42, fy - s * 1.3, s * 1.2);
  drawBurk(W * 0.62, fy - s * 3.2, s * 2.0, s * 3.2, 0.55);
  drawKista(W * 0.86, fy, s * 1.7, 'pa', s * 0.5, G.t);
  el(L.kottenX, L.groundY + 2, L.kottenW * 0.30, L.kottenW * 0.075, 'rgba(80,70,55,.16)');
  KOTTEN.drawAtFeet(ctx, L.kottenX, L.groundY, L.kottenW, { wave: 0.7 + Math.sin(G.t * 5) * 0.25 });

  textFit('Mät med Kotten', W / 2, H * 0.13, clamp(W * 0.075, 24, 52), COL.ink, W - 40);
  textFit('Längst, tyngst och mest i gläntan', W / 2, H * 0.13 + clamp(W * 0.062, 26, 52),
    clamp(W * 0.036, 14, 24), COL.dim, W - 30, false);
  const r = clamp(Math.min(W * 0.13, H * 0.10), 42, 96);
  drawKnapp(W / 2, Math.min(H * 0.885, H - r - 36), r, 'play', 'BÖRJA', COL.mint, COL.mintD);
}

function drawKlar() {
  const fy = H * 0.62;
  el(L.kottenX, L.groundY + 2, L.kottenW * 0.30, L.kottenW * 0.075, 'rgba(80,70,55,.16)');
  KOTTEN.drawAtFeet(ctx, L.kottenX, L.groundY, L.kottenW, { wave: 0.7 + Math.sin(G.t * 5) * 0.3 });
  drawSten(W * 0.70, fy - L.objR * 2.3, L.objR * 0.9);
  drawPinne(W * 0.58, fy - L.objR * 0.6, L.pmax * 0.24, L.objR * 0.55, PIN_TINT[1]);
  drawBurk(W * 0.80, fy - L.objR * 2.4, L.objR * 1.5, L.objR * 2.4, 0.9);
  /* alla stjärnor */
  const r = clamp(L.starR * 1.9, 12, 26), gap = r * 2.6;
  const x0 = W / 2 - (ANTAL - 1) * gap / 2;
  for (let i = 0; i < ANTAL; i++) starP(x0 + i * gap, H * 0.16, r, COL.star, COL.starD);
  textFit('Bra jobbat!', W / 2, H * 0.30, clamp(W * 0.075, 24, 52), COL.ink, W - 40);
  textFit('Du mätte allt i gläntan.', W / 2, H * 0.30 + clamp(W * 0.058, 24, 48),
    clamp(W * 0.034, 14, 22), COL.dim, W - 30, false);
  const br = clamp(Math.min(W * 0.13, H * 0.10), 42, 96);
  drawKnapp(W / 2, Math.min(H * 0.885, H - br - 36), br, 'again', 'SPELA IGEN', COL.coral, COL.coralD);
}

/* ---------------- ritning ---------------- */
function draw() {
  try {
    G.hits = [];
    drawSky();
    drawGround();
    if (G.screen === 'intro') {
      drawIntro();
    } else if (G.screen === 'klar') {
      drawKlar();
    } else {
      drawHud();
      const d = rundaNu();
      if (d) {
        if (d.st === 'langd') drawLangd(d);
        else if (d.st === 'vikt') drawVikt(d);
        else if (d.st === 'burk') drawBurkBana(d);
        else drawLageord(d);
      }
      drawKotten(false);
      drawKvitto();
    }
  } catch (e) {
    window.__errs = window.__errs || [];
    if (window.__errs.length < 40) window.__errs.push(String((e && e.stack) || e));
  }
}

/* ---------------- spellogik ---------------- */
function fraga() { return G.data ? G.data.fraga : ''; }

function startSpel() {
  audio(); SND.tryck();
  G.screen = 'spel'; G.runda = 0; G.stjarnor = 0; G.free = null; G.freeT = 0;
  startRunda();
}
function startRunda() {
  skolStart();
  G.data = byggRunda(G.runda);
  G.vald = null; G.solved = false; G.fel = 0; G.wrongId = null; G.wrongT = 0;
  G.until = 0; G.bubble = null; G.fyll = 0;
  speak(fraga(), true);
}
function nastaRunda() {
  G.runda++;
  if (G.runda >= ANTAL) {
    G.screen = 'klar';
    SND.win();
    speak('Bra jobbat! Du mätte allt i gläntan.', true);
  } else {
    startRunda();
  }
}
function valj(id) {
  if (!G.data || G.solved || G.screen !== 'spel') return;
  audio(); SND.tryck();
  G.vald = id;
  if (id === G.data.ratt) {
    G.solved = true; G.vald = null;
    skolKlar(100);
    G.stjarnor = Math.min(ANTAL, G.stjarnor + 1);
    G.pop = 0;
    if (G.data.st === 'burk') { G.fyll = 0; SND.vatten(); }
    SND.ratt();
    speak(G.data.kvitto, true);
    say(G.data.kvitto, 2.4);
    G.until = G.t + 2.6;
  } else {
    G.fel++;
    G.wrongId = id; G.wrongT = 1.1; G.vald = null;
    SND.fel();
    speak('Nja, prova igen!', true);
    say('Prova igen!', 1.8);
  }
}
function update(dt) {
  G.t += dt;
  if (G.wrongT > 0) G.wrongT = Math.max(0, G.wrongT - dt);
  if (G.pop > -5) G.pop += dt;
  if (G.bubble && G.bubble.t > 0) G.bubble.t -= dt;
  if (G.solved && G.data && G.data.st === 'burk') G.fyll = Math.min(1, G.fyll + dt / 1.1);
  if (G.freeT > 0) G.freeT = Math.max(0, G.freeT - dt);
  if (G.screen === 'spel' && G.until && G.t > G.until) {
    G.until = 0;
    nastaRunda();
  }
  if (Math.abs(window.innerWidth - W) > 2 || Math.abs(window.innerHeight - H) > 2) resize();
}

/* ---------------- pek ---------------- */
function hit(x, y) {
  for (let i = G.hits.length - 1; i >= 0; i--) {
    const h = G.hits[i];
    if (Math.abs(x - h.x) <= h.w / 2 && Math.abs(y - h.y) <= h.h / 2) return h;
  }
  return null;
}
function onDown(x, y) {
  audio(); SND.tryck();
  const h = hit(x, y);
  if (!h) {
    if (G.screen === 'spel' && !G.solved) speak(fraga(), true);
    return;
  }
  if (h.kind === 'knapp') { startSpel(); return; }
  if (h.kind === 'spk') { speak(G.solved ? (G.data ? G.data.kvitto : '') : fraga(), true); return; }
  if (h.kind === 'opt') valj(h.id);
}
cv.addEventListener('pointerdown', e => { e.preventDefault(); audio(); onDown(e.clientX, e.clientY); }, { passive: false });
cv.addEventListener('contextmenu', e => e.preventDefault());

/* ---------------- loop ---------------- */
let last = 0;
function frame(ts) {
  const now = ts / 1000;
  let dt = last ? now - last : 0.016;
  last = now;
  dt = Math.min(dt, 0.05);
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);
window.addEventListener('orientationchange', () => setTimeout(resize, 120));
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
}
requestAnimationFrame(frame);

/* ---------------- testkrok ---------------- */
window.__mk = {
  state: () => ({
    screen: G.screen, runda: G.runda, st: G.data ? G.data.st : null,
    variant: G.data ? G.data.variant : null, ratt: G.data ? G.data.ratt : null,
    fraga: fraga(), kvitto: G.data ? G.data.kvitto : '',
    val: G.data ? G.data.opts.map(o => o.id) : [],
    stjarnor: G.stjarnor, solved: G.solved, fel: G.fel, vald: G.vald, fyll: Math.round(G.fyll * 100) / 100
  }),
  hits: () => G.hits.map(h => ({ id: h.id, kind: h.kind, x: Math.round(h.x), y: Math.round(h.y), w: Math.round(h.w), h: Math.round(h.h) })),
  tap: (id) => valj(id),
  at: (x, y) => { onDown(x, y); },
  start: startSpel,
  next: nastaRunda,
  speak: speak,
  layout: () => ({ W: W, H: H, portrait: L.portrait, qY: Math.round(L.qY), pitch: Math.round(L.pitch) }),
  errs: () => window.__errs || []
};
