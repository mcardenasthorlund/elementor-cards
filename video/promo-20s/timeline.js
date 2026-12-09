const W = 1080;
const H = 1920;
const DURATION = 20;
const FPS = 60;

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, t) => clamp((t - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeIn = (t) => t * t * t;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};
const pulse = (t, a, b) => (t >= a && t <= b ? Math.sin(((t - a) / (b - a)) * Math.PI) : 0);
const fract = (v) => v - Math.floor(v);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(0xefa17);

const svgNS = 'http://www.w3.org/2000/svg';
function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

const EL = {
  fuego: { color: '#ef4444', glow: '#ff6a2a', bg: '#3a0d08' },
  agua: { color: '#3b82f6', glow: '#2f7cff', bg: '#071a3d' },
  rayo: { color: '#facc15', glow: '#ffe14a', bg: '#2a2205' },
  tierra: { color: '#b98236', glow: '#d7a45a', bg: '#24170a' },
  viento: { color: '#10b981', glow: '#3ef0b0', bg: '#052a22' },
  hielo: { color: '#67e8f9', glow: '#cffafe', bg: '#062b3a' },
  luz: { color: '#ffd754', glow: '#fff0a8', bg: '#3a2b06' },
  oscuridad: { color: '#7c3aed', glow: '#9b5cff', bg: '#180a2e' },
  gravedad: { color: '#a855f7', glow: '#c084fc', bg: '#210a35' },
  magma: { color: '#ff6a2a', glow: '#ff9f43', bg: '#3a0d08' },
  tsunami: { color: '#2563eb', glow: '#60a5fa', bg: '#071a3d' },
  tornado: { color: '#14b8a6', glow: '#5eead4', bg: '#052a22' },
  tormenta: { color: '#eab308', glow: '#fde047', bg: '#2a2205' },
  permafrost: { color: '#67e8f9', glow: '#e0fbff', bg: '#062b3a' },
  muerte: { color: '#94a3b8', glow: '#e2e8f0', bg: '#0b1220' },
  galaxia: { color: '#c084fc', glow: '#e9d5ff', bg: '#210a35' },
};

const SPR = {
  fuego: 'fuego',
  agua: 'agua',
  rayo: 'rayo',
  tierra: 'tierra',
  viento: 'aire',
  hielo: 'hielo',
  luz: 'luz',
  oscuridad: 'oscuridad',
  gravedad: 'gravedad',
  magma: 'fuego-nivel2',
  tsunami: 'agua-nivel2',
  tornado: 'aire-nivel2',
  tormenta: 'rayo-nivel2',
  permafrost: 'hielo-nivel2',
  muerte: 'oscuridad-nivel2',
  galaxia: 'gravedad-nivel2',
};

// ---------------------------------------------------------------------------
// Build helpers
// ---------------------------------------------------------------------------
function addText(parent, opts) {
  const {
    id,
    text,
    x,
    y,
    size,
    width = 1040,
    className = 'celtic',
    fill = '',
    letter = 0,
    opacity = 1,
    lineHeight = 0.84,
    maxWidth = 980,
  } = opts;
  const el = document.createElement('div');
  el.className = 'text-fx';
  el.id = id;
  el.dataset.maxWidth = String(maxWidth);
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.width = `${width}px`;
  el.style.fontSize = `${size}px`;
  el.style.letterSpacing = `${letter}em`;
  el.style.lineHeight = String(lineHeight);
  el.style.opacity = String(opacity);
  if (size <= 70) el.dataset.small = 'true';
  el.innerHTML = `
    <span class="txt-shadow ${className}">${text}</span>
    <span class="txt-fill ${className} ${fill}">${text}</span>`;
  parent.appendChild(el);
  return el;
}

function fitAllText() {
  document.querySelectorAll('.text-fx').forEach((el) => {
    const fill = el.querySelector('.txt-fill');
    if (!fill) return;
    const max = Number(el.dataset.maxWidth || 980);
    const range = document.createRange();
    range.selectNodeContents(fill);
    const w = range.getBoundingClientRect().width;
    if (w > max && w > 0) {
      const size = parseFloat(el.style.fontSize) * (max / w);
      el.style.fontSize = `${size.toFixed(2)}px`;
    }
  });
  document.querySelectorAll('.eyebrow').forEach((el) => {
    const max = Number(el.dataset.maxWidth || 960);
    const range = document.createRange();
    range.selectNodeContents(el);
    const w = range.getBoundingClientRect().width;
    if (w > max && w > 0) {
      const size = parseFloat(el.style.fontSize) * (max / w);
      el.style.fontSize = `${size.toFixed(2)}px`;
    }
  });
}
window.fitAllText = fitAllText;
document.fonts.ready.then(() => fitAllText());

function addEyebrow(parent, opts) {
  const { id, text, x, y, size = 24, letter = 0.34, width = 1000, opacity = 1 } = opts;
  const el = document.createElement('div');
  el.className = 'eyebrow';
  el.id = id;
  el.dataset.maxWidth = '960';
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.width = `${width}px`;
  el.style.textAlign = 'center';
  el.style.fontSize = `${size}px`;
  el.style.letterSpacing = `${letter}em`;
  el.style.opacity = String(opacity);
  el.style.transform = 'translate(-50%, -50%)';
  el.textContent = text;
  parent.appendChild(el);
  return el;
}

function createPanel(parent, opts) {
  const {
    id,
    x,
    y,
    w,
    h,
    pts,
    sprite,
    element = 'rayo',
    label = '',
    spriteScale = 1.06,
    spriteOpacity = 1,
    branch = false,
  } = opts;
  const theme = EL[element] || EL.rayo;
  const wrap = document.createElement('div');
  wrap.className = 'panel-wrap';
  wrap.id = id;
  wrap.style.left = `${x}px`;
  wrap.style.top = `${y}px`;
  wrap.style.width = `${w}px`;
  wrap.style.height = `${h}px`;

  const inner = document.createElement('div');
  inner.className = 'panel';
  const ptsStr = pts.map((p) => `${p[0]}px ${p[1]}px`).join(',');
  const ptsNum = pts.map((p) => `${p[0]},${p[1]}`).join(' ');
  inner.style.clipPath = `polygon(${ptsStr})`;

  const bg = document.createElement('div');
  bg.className = 'panel-bg';
  bg.style.setProperty('--panel-a', theme.bg);
  bg.style.setProperty('--panel-glow', `${theme.glow}66`);
  inner.appendChild(bg);

  const img = document.createElement('img');
  img.className = 'panel-sprite';
  img.src = `assets/${sprite}.png`;
  img.alt = '';
  img.draggable = false;
  img.style.transform = `translate(-50%, -50%) scale(${spriteScale})`;
  img.style.opacity = String(spriteOpacity);
  inner.appendChild(img);

  if (branch) {
    const b = document.createElement('div');
    b.className = 'panel-lines';
    inner.appendChild(b);
  }

  const shade = document.createElement('div');
  shade.className = 'panel-shade';
  inner.appendChild(shade);

  const half = document.createElement('div');
  half.className = 'panel-halftone';
  inner.appendChild(half);

  if (label) {
    const lab = document.createElement('div');
    lab.className = 'panel-label';
    lab.style.setProperty('--accent', theme.color);
    lab.textContent = label;
    inner.appendChild(lab);
  }

  const border = svgEl('svg', { class: 'panel-border', viewBox: `0 0 ${w} ${h}` });
  const polyOuter = svgEl('polygon', {
    points: ptsNum,
    fill: 'none',
    stroke: '#04060b',
    'stroke-width': 26,
    'stroke-linejoin': 'round',
  });
  const polyGold = svgEl('polygon', {
    points: ptsNum,
    fill: 'none',
    stroke: '#f2bf4c',
    'stroke-width': 4,
    'stroke-linejoin': 'round',
    opacity: 0.86,
  });
  border.appendChild(polyOuter);
  border.appendChild(polyGold);

  wrap.appendChild(inner);
  wrap.appendChild(border);
  parent.appendChild(wrap);
  return { wrap, inner, img, border, theme, labelEl: inner.querySelector('.panel-label') };
}

function makeCard(parent, opts) {
  const {
    id,
    x,
    y,
    sprite,
    name,
    element = 'fuego',
    tier = 0,
    atk = 6,
    ca = 3,
    val = 3,
    hp = 8,
    scale = 1,
    faceDown = false,
  } = opts;
  const theme = EL[element] || EL.fuego;
  const el = document.createElement('div');
  el.className = 'card';
  el.id = id;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  el.style.setProperty('--card-color', theme.color);
  el.style.transformOrigin = '0 0';
  el.dataset.baseScale = String(scale);
  el.innerHTML = `
    <div class="card-top">
      <span>${name}</span>
      ${tier === 2 ? '<span class="card-tier">Nv.2</span>' : ''}
    </div>
    <div class="card-hp"><i></i></div>
    <img class="card-art" src="assets/${sprite}.png" alt="" draggable="false">
    <div class="card-stats">
      <div class="stat"><small>ATQ</small>${atk}</div>
      <div class="stat"><small>CA</small>${ca}</div>
      <div class="stat"><small>VAL</small>${val}</div>
    </div>
    <div class="card-back" style="display:${faceDown ? 'grid' : 'none'}"><span>ELM</span></div>`;
  parent.appendChild(el);
  return {
    el,
    hp: el.querySelector('.card-hp > i'),
    art: el.querySelector('.card-art'),
    back: el.querySelector('.card-back'),
  };
}

// ---------------------------------------------------------------------------
// Canvas FX
// ---------------------------------------------------------------------------
const canvas = document.getElementById('fx-canvas');
const ctx = canvas.getContext('2d');
const embers = Array.from({ length: 120 }, () => ({
  x: rand() * W,
  y: rand() * H,
  r: 0.8 + rand() * 2.6,
  sp: 6 + rand() * 30,
  ph: rand() * Math.PI * 2,
  drift: 4 + rand() * 20,
  warm: rand() > 0.3,
}));
const stars = Array.from({ length: 160 }, () => ({
  x: rand() * W,
  y: rand() * H,
  r: 0.6 + rand() * 2.2,
  ph: rand() * Math.PI * 2,
}));
const motes = Array.from({ length: 70 }, () => ({
  x: rand() * W,
  y: rand() * H,
  r: 0.8 + rand() * 2.4,
  sp: 18 + rand() * 44,
  ph: rand() * Math.PI * 2,
}));

function drawFX(t) {
  ctx.clearRect(0, 0, W, H);

  // floating embers for the whole piece
  const emberAlpha = t < 9.4 ? 0.55 : 0.32;
  for (const e of embers) {
    let y = (e.y - t * e.sp) % H;
    if (y < 0) y += H;
    const x = e.x + Math.sin(t * 0.55 + e.ph) * e.drift;
    const a = (0.18 + 0.32 * (0.5 + 0.5 * Math.sin(t * 2.1 + e.ph))) * emberAlpha;
    ctx.beginPath();
    ctx.fillStyle = e.warm ? `rgba(255, 184, 86, ${a})` : `rgba(255, 226, 158, ${a})`;
    ctx.arc(x, y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // starfield / galaxy dust during the pizza section
  if (t > 9.3 && t < 18.4) {
    const fade = inv(9.3, 10.6, t) * (1 - inv(17.4, 18.4, t));
    for (const s of stars) {
      const a = (0.12 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.4 + s.ph))) * fade;
      ctx.beginPath();
      ctx.fillStyle = `rgba(220, 230, 255, ${a})`;
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // slow gold motes rising through the wheel
    for (const m of motes) {
      let y = (m.y - t * m.sp) % H;
      if (y < 0) y += H;
      const x = m.x + Math.sin(t * 0.7 + m.ph) * 12;
      const a = (0.08 + 0.2 * (0.5 + 0.5 * Math.sin(t * 3 + m.ph))) * fade;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 204, 120, ${a})`;
      ctx.arc(x, y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // speed lines during the pre-finale burst
  if (t > 8.45 && t < 9.55) {
    const k = pulse(t, 8.45, 9.55);
    ctx.save();
    ctx.translate(540, 960);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2 + 0.12;
      const r0 = 300 + ((i * 53) % 130);
      const r1 = r0 + 240 + 260 * Math.abs(Math.sin(t * 11 + i));
      ctx.beginPath();
      ctx.strokeStyle = `rgba(255, 245, 210, ${0.10 + 0.26 * k})`;
      ctx.lineWidth = 2 + (i % 4);
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // fusion sparks
  if (t > 5.5 && t < 7.35) {
    const local = t - 5.5;
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2 + local * 1.8;
      const d = 120 + ((i * 37 + local * 260) % 500);
      const alpha = 0.22 * (1 - d / 640);
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 210, 120, ${alpha})`;
      ctx.arc(540 + Math.cos(a) * d, 940 + Math.sin(a) * d * 0.8, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// ---------------------------------------------------------------------------
// Scene 1  comic mosaic / elements
// ---------------------------------------------------------------------------
const scene1 = document.getElementById('scene1');
const s1Bg = document.createElement('div');
s1Bg.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 22% 30%, rgba(180,40,20,.35), transparent 40%),radial-gradient(circle at 82% 60%, rgba(90,40,180,.32), transparent 44%),linear-gradient(180deg,#0c1220,#04070d 70%);';
scene1.appendChild(s1Bg);
const s1Lines = document.createElement('div');
s1Lines.className = 'panel-lines';
s1Lines.style.opacity = '0.18';
scene1.appendChild(s1Lines);

const p1a = createPanel(scene1, {
  id: 'p1a',
  x: 0,
  y: 0,
  w: 620,
  h: 1140,
  pts: [
    [0, 84],
    [620, 0],
    [562, 1140],
    [0, 1010],
  ],
  sprite: 'fuego',
  element: 'fuego',
  label: '',
  branch: true,
});
const p1b = createPanel(scene1, {
  id: 'p1b',
  x: 570,
  y: 0,
  w: 510,
  h: 760,
  pts: [
    [46, 0],
    [510, 72],
    [510, 760],
    [0, 700],
  ],
  sprite: 'rayo',
  element: 'rayo',
  label: '',
  branch: true,
});
const p1c = createPanel(scene1, {
  id: 'p1c',
  x: 548,
  y: 700,
  w: 532,
  h: 1220,
  pts: [
    [0, 74],
    [532, 0],
    [532, 1220],
    [26, 1130],
  ],
  sprite: 'oscuridad',
  element: 'oscuridad',
  label: '',
  branch: true,
});
const p1d = createPanel(scene1, {
  id: 'p1d',
  x: 0,
  y: 1080,
  w: 540,
  h: 840,
  pts: [
    [0, 0],
    [520, 72],
    [478, 840],
    [0, 780],
  ],
  sprite: 'agua',
  element: 'agua',
  label: '',
});
const p1e = createPanel(scene1, {
  id: 'p1e',
  x: 500,
  y: 1180,
  w: 580,
  h: 740,
  pts: [
    [54, 0],
    [580, 86],
    [580, 740],
    [0, 660],
  ],
  sprite: 'hielo',
  element: 'hielo',
  label: '',
});
const p1f = createPanel(scene1, {
  id: 'p1f',
  x: 250,
  y: 690,
  w: 470,
  h: 470,
  pts: [
    [20, 0],
    [470, 34],
    [440, 470],
    [0, 430],
  ],
  sprite: 'luz',
  element: 'luz',
  label: '',
});

const s1Title = addText(scene1, {
  id: 's1-title',
  text: '8 ELEMENTOS',
  x: 540,
  y: 600,
  size: 116,
  width: 1020,
  letter: 0.01,
  maxWidth: 980,
});
const s1Sub = addText(scene1, {
  id: 's1-sub',
  text: 'UN SOLO CAMPEON',
  x: 540,
  y: 725,
  size: 54,
  width: 900,
  className: 'cinzel',
  fill: 'txt-fill--cream',
  letter: 0.12,
  maxWidth: 760,
});
const s1Power = addText(scene1, {
  id: 's1-power',
  text: 'EL PODER DESPIERTA',
  x: 540,
  y: 900,
  size: 96,
  width: 1030,
  letter: 0.01,
  maxWidth: 960,
  fill: 'txt-fill--cream',
});
const s1Eyebrow = addEyebrow(scene1, {
  id: 's1-eyebrow',
  text: 'DUELO TACTICO DE CARTAS ELEMENTALES',
  x: 540,
  y: 1320,
  size: 23,
  letter: 0.3,
});

// ---------------------------------------------------------------------------
// Scene 2  deploy / dice / damage
// ---------------------------------------------------------------------------
const scene2 = document.getElementById('scene2');
const s2Bg = document.createElement('div');
s2Bg.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 26% 55%, rgba(30,70,140,.35), transparent 46%),linear-gradient(180deg,#0a1222,#04070d 75%);';
scene2.appendChild(s2Bg);
const s2Grid = document.createElement('div');
s2Grid.style.cssText = 'position:absolute;inset:0;opacity:.12;background-image:linear-gradient(rgba(120,180,255,.45) 1px,transparent 1px),linear-gradient(90deg,rgba(120,180,255,.45) 1px,transparent 1px);background-size:70px 70px;';
scene2.appendChild(s2Grid);

const p2a = createPanel(scene2, {
  id: 'p2a',
  x: 0,
  y: 0,
  w: 740,
  h: 1920,
  pts: [
    [0, 0],
    [704, 42],
    [660, 1878],
    [0, 1920],
  ],
  sprite: 'agua',
  element: 'agua',
  spriteScale: 1.55,
  spriteOpacity: 0.07,
});
const p2b = createPanel(scene2, {
  id: 'p2b',
  x: 656,
  y: 54,
  w: 424,
  h: 630,
  pts: [
    [26, 0],
    [424, 38],
    [404, 630],
    [0, 592],
  ],
  sprite: 'rayo',
  element: 'rayo',
  spriteScale: 1.1,
  spriteOpacity: 0.18,
});
const p2c = createPanel(scene2, {
  id: 'p2c',
  x: 656,
  y: 696,
  w: 424,
  h: 560,
  pts: [
    [0, 38],
    [424, 0],
    [424, 522],
    [22, 560],
  ],
  sprite: 'fuego',
  element: 'fuego',
  spriteScale: 1.2,
  spriteOpacity: 0.12,
});
const p2d = createPanel(scene2, {
  id: 'p2d',
  x: 612,
  y: 1268,
  w: 468,
  h: 600,
  pts: [
    [36, 0],
    [468, 54],
    [432, 600],
    [0, 548],
  ],
  sprite: 'oscuridad',
  element: 'oscuridad',
  spriteScale: 1.1,
  spriteOpacity: 0.14,
});

// mini cards inside the left board panel
const hand = [
  makeCard(p2a.inner, { id: 'h1', x: 44, y: 1330, sprite: 'fuego', name: 'Fuego', element: 'fuego', atk: 6, ca: 3, val: 3, hp: 8, scale: 0.64 }),
  makeCard(p2a.inner, { id: 'h2', x: 252, y: 1330, sprite: 'agua', name: 'Agua', element: 'agua', atk: 5, ca: 3, val: 4, hp: 9, scale: 0.64 }),
  makeCard(p2a.inner, { id: 'h3', x: 460, y: 1330, sprite: 'rayo', name: 'Rayo', element: 'rayo', atk: 7, ca: 2, val: 5, hp: 7, scale: 0.64 }),
];
const deployed = [
  makeCard(p2a.inner, { id: 'd1', x: 44, y: 690, sprite: 'fuego', name: 'Fuego', element: 'fuego', atk: 6, ca: 3, val: 3, hp: 8, scale: 0.62, faceDown: true }),
  makeCard(p2a.inner, { id: 'd2', x: 252, y: 690, sprite: 'agua', name: 'Agua', element: 'agua', atk: 5, ca: 3, val: 4, hp: 9, scale: 0.62, faceDown: true }),
  makeCard(p2a.inner, { id: 'd3', x: 460, y: 690, sprite: 'rayo', name: 'Rayo', element: 'rayo', atk: 7, ca: 2, val: 5, hp: 7, scale: 0.62, faceDown: true }),
];
const rivalBacks = [
  makeCard(p2a.inner, { id: 'r1', x: 44, y: 240, sprite: 'oscuridad', name: 'Rival', element: 'oscuridad', scale: 0.6, faceDown: true }),
  makeCard(p2a.inner, { id: 'r2', x: 252, y: 240, sprite: 'oscuridad', name: 'Rival', element: 'oscuridad', scale: 0.6, faceDown: true }),
  makeCard(p2a.inner, { id: 'r3', x: 460, y: 240, sprite: 'oscuridad', name: 'Rival', element: 'oscuridad', scale: 0.6, faceDown: true }),
];

rivalBacks.forEach((c) => {
  c.el.style.transform = `scale(${Number(c.el.dataset.baseScale || 1)})`;
});

const s2Deploy = addText(scene2, {
  id: 's2-deploy',
  text: 'DESPLIEGA',
  x: 360,
  y: 1040,
  size: 98,
  width: 740,
  letter: 0.01,
  maxWidth: 650,
});
const s2Sub = addText(scene2, {
  id: 's2-sub',
  text: 'ELIGE 1-3 CARTAS',
  x: 360,
  y: 1160,
  size: 42,
  width: 700,
  className: 'cinzel',
  fill: 'txt-fill--cream',
  letter: 0.12,
  maxWidth: 580,
});
const s2Risk = addText(scene2, {
  id: 's2-risk',
  text: 'ARRIESGA',
  x: 868,
  y: 145,
  size: 54,
  width: 420,
  letter: 0.01,
  maxWidth: 380,
});
const s2Dice = addText(scene2, {
  id: 's2-dice',
  text: '1d6',
  x: 868,
  y: 610,
  size: 48,
  width: 420,
  className: 'cinzel',
  fill: 'txt-fill--cream',
  letter: 0.08,
});

const die = document.createElement('div');
die.className = 'die';
const pips = [
  [24, 24], [83, 24], [142, 24],
  [24, 83], [83, 83], [142, 83],
  [24, 142], [83, 142], [142, 142],
];
for (const [x, y] of pips) {
  const p = document.createElement('div');
  p.className = 'pip';
  p.style.left = `${x}px`;
  p.style.top = `${y}px`;
  die.appendChild(p);
}
p2b.inner.appendChild(die);
const dicePct = document.createElement('div');
dicePct.className = 'text-fx';
dicePct.style.cssText = 'left:50%;top:78%;width:420px;font-size:58px;';
dicePct.innerHTML = '<span class="txt-shadow celtic">80%</span><span class="txt-fill celtic">80%</span>';
p2b.inner.appendChild(dicePct);

// HP bars
const hpWrap = document.createElement('div');
hpWrap.style.cssText = 'position:absolute;left:42px;top:170px;width:340px;';
hpWrap.innerHTML = `
  <div style="display:flex;justify-content:space-between;font:700 18px/1 'Cinzel Decorative',serif;color:#ffd993;margin-bottom:8px;letter-spacing:.1em"><span>J1</span><span>10</span></div>
  <div class="hud-bar"><i style="width:100%"></i></div>
  <div style="display:flex;justify-content:space-between;font:700 18px/1 'Cinzel Decorative',serif;color:#ffd993;margin:26px 0 8px;letter-spacing:.1em"><span>J2</span><span>10</span></div>
  <div class="hud-bar rival"><i style="width:100%"></i></div>`;
p2c.inner.appendChild(hpWrap);
const hpBars = hpWrap.querySelectorAll('.hud-bar > i');

const s2Stamp = document.createElement('div');
s2Stamp.className = 'stamp';
s2Stamp.textContent = 'SIN CUARTEL';
s2Stamp.style.cssText = 'left:50%;top:48%;font-size:38px;transform:translate(-50%,-50%) rotate(-7deg);opacity:0;';
p2d.inner.appendChild(s2Stamp);
const dmgS2 = document.createElement('div');
dmgS2.className = 'dmg';
dmgS2.textContent = '-6';
dmgS2.style.cssText = 'left:50%;top:32%;transform:translate(-50%,-50%);opacity:0;font-size:84px;';
p2d.inner.appendChild(dmgS2);

// ---------------------------------------------------------------------------
// Scene 3  fusion triptych
const scene3 = document.getElementById('scene3');
const s3Bg = document.createElement('div');
s3Bg.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 50% 46%, rgba(255,145,30,.20), transparent 60%), linear-gradient(180deg, #120b0a, #05080f 60%, #02040a);';
scene3.appendChild(s3Bg);

const FUSIONS = [
  { base: 'fuego', fused: 'fuego-nivel2', name: 'MAGMA', element: 'magma', x: 180 },
  { base: 'hielo', fused: 'hielo-nivel2', name: 'PERMAFROST', element: 'permafrost', x: 540 },
  { base: 'gravedad', fused: 'gravedad-nivel2', name: 'GALAXIA', element: 'galaxia', x: 900 },
];
const fusionColumns = [];
FUSIONS.forEach((f, i) => {
  const col = createPanel(scene3, {
    id: 'fcol' + i,
    x: f.x - 190,
    y: 0,
    w: 380,
    h: 1920,
    pts: [
      [0, 40 + i * 20],
      [360, 0],
      [340, 1870],
      [10, 1920 - i * 20],
    ],
    sprite: f.base,
    element: f.base,
    spriteOpacity: 0.10,
    spriteScale: 1.6,
  });
  col.wrap.style.filter = 'drop-shadow(0 20px 40px rgba(0,0,0,.65))';

  const cardL = document.createElement('div');
  cardL.className = 'fusion-card';
  cardL.style.cssText = 'left:' + (f.x - 200) + 'px;top:640px;width:210px;height:282px;';
  cardL.innerHTML = '<img src="assets/' + f.base + '.png" alt=""><div class="tag" style="font-size:15px">' + f.base + '</div>';

  const cardR = document.createElement('div');
  cardR.className = 'fusion-card';
  cardR.style.cssText = 'left:' + (f.x + 0) + 'px;top:640px;width:210px;height:282px;';
  cardR.innerHTML = '<img src="assets/' + f.base + '.png" alt=""><div class="tag" style="font-size:15px">' + f.base + '</div>';

  const result = document.createElement('div');
  result.className = 'fusion-card';
  result.style.cssText = 'left:' + (f.x - 155) + 'px;top:760px;width:310px;height:410px;border-color:' + EL[f.element].color + ';box-shadow:0 0 40px ' + EL[f.element].glow + '55, 0 26px 40px rgba(0,0,0,.65);';
  result.innerHTML = '<img src="assets/' + f.fused + '.png" alt=""><div class="tag" style="font-size:19px;color:' + EL[f.element].glow + '">' + f.name + ' - Nv.2</div>';
  const fx = document.createElement('div');
  fx.style.cssText = 'position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:2;';
  const particles = [];
  for (let k = 0; k < 16; k++) {
    const part = document.createElement('i');
    part.className = 'fusion-particle';
    fx.appendChild(part);
    particles.push(part);
  }
  result.appendChild(fx);
  let jet = null;
  if (f.name === 'MAGMA') {
    jet = document.createElement('div');
    jet.className = 'magma-jet';
    result.appendChild(jet);
  }

  const burst = document.createElement('div');
  burst.className = 'fusion-burst';
  burst.style.cssText = 'left:' + f.x + 'px;top:850px;width:520px;height:520px;opacity:0;';

  scene3.appendChild(cardL);
  scene3.appendChild(cardR);
  scene3.appendChild(result);
  scene3.appendChild(burst);
  fusionColumns.push({ ...f, col, cardL, cardR, result, burst, i, particles, jet });
});

const fusionWord = addText(scene3, {
  id: 'fusion-word',
  text: 'FUSION',
  x: 540,
  y: 900,
  size: 250,
  width: 1040,
  letter: 0.02,
  opacity: 0.10,
});
const s3Title = addText(scene3, {
  id: 's3-title',
  text: 'FUSIONA TU PODER',
  x: 540,
  y: 230,
  size: 102,
  width: 1040,
  letter: 0.01,
  maxWidth: 960,
});
const s3Sub = addText(scene3, {
  id: 's3-sub',
  text: 'DOS IGUALES / UN SOLO DESTINO',
  x: 540,
  y: 335,
  size: 26,
  width: 900,
  className: 'cinzel',
  fill: 'txt-fill--cream',
  letter: 0.18,
});
const s3Knot = document.createElement('div');
s3Knot.className = 'knot';
s3Knot.style.top = '390px';
s3Knot.style.width = '420px';
s3Knot.innerHTML = '<svg viewBox="0 0 420 50" width="420" height="50" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M6 25c15-18 30 18 45 0s30 18 45 0 30 18 45 0 30 18 45 0 30 18 45 0 30 18 45 0 30 18 45 0 30 18 45 0" stroke="#f2bf4c" stroke-width="3" stroke-linecap="round" opacity=".85"/><circle cx="210" cy="25" r="10" stroke="#ffe9a8" stroke-width="2.4"/></svg>';
scene3.appendChild(s3Knot);


// Scene 4  board mayhem
// ---------------------------------------------------------------------------
const scene4 = document.getElementById('scene4');
const s4Bg = document.createElement('div');
s4Bg.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 50% 45%, rgba(90,40,140,.35), transparent 60%), linear-gradient(180deg,#0a1020,#05080f 65%,#02040a);';
scene4.appendChild(s4Bg);

// faint hex grid
const hex = document.createElement('div');
hex.style.cssText = 'position:absolute;inset:0;opacity:.09;background-image:linear-gradient(30deg,transparent 48%,rgba(255,220,150,.5) 49%,transparent 51%),linear-gradient(150deg,transparent 48%,rgba(255,220,150,.5) 49%,transparent 51%);background-size:84px 146px;';
scene4.appendChild(hex);

const onlineChip = document.createElement('div');
onlineChip.className = 'ui-chip';
onlineChip.style.cssText = 'left:540px;top:94px;transform:translateX(-50%);opacity:0;font-size:18px;';
onlineChip.innerHTML = '<span class="dot"></span> EN LINEA / ELM-49K';
scene4.appendChild(onlineChip);

const boardTop = [
  makeCard(scene4, { id: 'b1', x: 60, y: 168, sprite: 'oscuridad', name: 'Oscuridad', element: 'oscuridad', atk: 6, ca: 4, val: 3, hp: 8, scale: 0.92 }),
  makeCard(scene4, { id: 'b2', x: 390, y: 168, sprite: 'hielo', name: 'Hielo', element: 'hielo', atk: 5, ca: 4, val: 3, hp: 8, scale: 0.92 }),
  makeCard(scene4, { id: 'b3', x: 720, y: 168, sprite: 'rayo-nivel2', name: 'Tormenta', element: 'tormenta', tier: 2, atk: 9, ca: 5, val: 5, hp: 11, scale: 0.92 }),
];
const boardBottom = [
  makeCard(scene4, { id: 'b4', x: 60, y: 1358, sprite: 'fuego', name: 'Fuego', element: 'fuego', atk: 6, ca: 3, val: 3, hp: 8, scale: 0.92 }),
  makeCard(scene4, { id: 'b5', x: 390, y: 1358, sprite: 'gravedad-nivel2', name: 'Galaxia', element: 'galaxia', tier: 2, atk: 10, ca: 5, val: 5, hp: 11, scale: 0.92 }),
  makeCard(scene4, { id: 'b6', x: 720, y: 1358, sprite: 'agua', name: 'Agua', element: 'agua', atk: 5, ca: 3, val: 4, hp: 9, scale: 0.92 }),
];

const s4Title = addText(scene4, {
  id: 's4-title',
  text: 'SOLO UNO DOMINARA',
  x: 540,
  y: 975,
  size: 104,
  width: 1040,
  letter: 0.01,
  maxWidth: 840,
  fill: 'txt-fill--cream',
});
const s4Sub = addText(scene4, {
  id: 's4-sub',
  text: 'ATAQUE DIVIDIDO / CD 3 / ONLINE',
  x: 540,
  y: 1085,
  size: 25,
  width: 900,
  className: 'cinzel',
  fill: 'txt-fill--cream',
  letter: 0.2,
});

const skull = document.createElement('img');
skull.src = 'assets/oscuridad-nivel2.png';
skull.style.cssText = 'position:absolute;left:50%;top:900px;width:640px;height:640px;object-fit:contain;transform:translate(-50%,-50%);opacity:0;filter:drop-shadow(0 0 50px rgba(180,200,255,.35));';
scene4.appendChild(skull);

const s4Stamp = document.createElement('div');
s4Stamp.className = 'stamp';
s4Stamp.textContent = 'ATAQUE DIVIDIDO';
s4Stamp.style.cssText = 'left:50%;top:1175px;font-size:30px;transform:translate(-50%,-50%) rotate(-6deg);opacity:0;';
scene4.appendChild(s4Stamp);

const projectiles = [];
function addProjectile(color, size, trail) {
  const el = document.createElement('div');
  el.style.cssText = `position:absolute;width:${size}px;height:${size}px;border-radius:50%;background:radial-gradient(circle at 40% 35%, #fff, ${color} 38%, rgba(0,0,0,0) 70%);box-shadow:0 0 ${size}px ${color}, 0 0 ${size * 2}px ${color}66;opacity:0;`;
  const tail = document.createElement('div');
  tail.style.cssText = `position:absolute;left:50%;top:50%;width:${trail}px;height:${size * 0.42}px;transform:translate(-50%,-50%) rotate(0deg);transform-origin:100% 50%;background:linear-gradient(90deg,transparent,${color});filter:blur(2px);opacity:.85;`;
  el.appendChild(tail);
  scene4.appendChild(el);
  projectiles.push({ el, tail });
  return { el, tail };
}
const projA = addProjectile('#ff5a2e', 64, 240);
const projB = addProjectile('#67e8f9', 46, 190);
const projC = addProjectile('#facc15', 54, 220);

const dmgNums = [];
function addDmg(x, y, text, color) {
  const el = document.createElement('div');
  el.className = 'dmg';
  el.textContent = text;
  el.style.cssText = `left:${x}px;top:${y}px;transform:translate(-50%,-50%);opacity:0;color:${color};`;
  scene4.appendChild(el);
  dmgNums.push(el);
  return el;
}
const dmg1 = addDmg(210, 560, '-8', '#ff6b5a');
const dmg2 = addDmg(540, 760, '-11', '#ffe28a');
const dmg3 = addDmg(840, 1040, '-6', '#8ff7ff');

const rapid = document.createElement('img');
rapid.style.cssText = 'position:absolute;left:50%;top:50%;width:1060px;height:1060px;object-fit:contain;transform:translate(-50%,-50%);opacity:0;filter:drop-shadow(0 0 60px rgba(255,190,80,.55));';
scene4.appendChild(rapid);
const rapidSprites = ['fuego', 'magma', 'agua', 'tsunami', 'aire', 'tornado', 'rayo', 'tormenta', 'tierra', 'hielo', 'permafrost', 'luz', 'oscuridad', 'muerte', 'gravedad', 'galaxia'];
const s4Ready = addText(scene4, {
  id: 's4-ready',
  text: 'PREPARATE',
  x: 540,
  y: 960,
  size: 132,
  width: 1040,
  letter: 0.02,
});
s4Ready.style.opacity = '0';

// ---------------------------------------------------------------------------
// Scene 5  pizza finale
// ---------------------------------------------------------------------------
const scene5 = document.getElementById('scene5');
const pizzaBg = document.createElement('div');
pizzaBg.style.cssText = 'position:absolute;inset:0;background:radial-gradient(circle at 50% 51%, rgba(255,180,70,.15), transparent 45%), radial-gradient(circle at 50% 50%, #0b1424 0%, #05080f 55%, #010205 100%);';
scene5.appendChild(pizzaBg);

const pizza = document.createElement('div');
pizza.id = 'pizza';
const pizzaSvg = svgEl('svg', { class: 'pizza-svg', viewBox: '0 0 1080 1920' });
const defs = svgEl('defs');
for (const [key, theme] of Object.entries(EL)) {
  const g = svgEl('radialGradient', {
    id: `pg-${key}`,
    gradientUnits: 'userSpaceOnUse',
    cx: 540,
    cy: 990,
    r: 790,
  });
  g.appendChild(svgEl('stop', { offset: '8%', 'stop-color': theme.color, 'stop-opacity': 0.03 }));
  g.appendChild(svgEl('stop', { offset: '58%', 'stop-color': theme.color, 'stop-opacity': 0.38 }));
  g.appendChild(svgEl('stop', { offset: '100%', 'stop-color': theme.color, 'stop-opacity': 0.88 }));
  defs.appendChild(g);
}
pizzaSvg.appendChild(defs);
const CX = 540;
const CY = 990;
const R_OUT_X = 522;
const R_OUT_Y = 834;
const R_IN_X = 0;
const R_IN_Y = 0;

const plate = svgEl('ellipse', {
  cx: CX,
  cy: CY,
  rx: R_OUT_X + 16,
  ry: R_OUT_Y + 16,
  fill: 'rgba(5, 8, 15, 0.72)',
  stroke: '#05080f',
  'stroke-width': 14,
});
pizzaSvg.appendChild(plate);
const plateGlow = svgEl('ellipse', {
  cx: CX,
  cy: CY,
  rx: R_OUT_X + 10,
  ry: R_OUT_Y + 10,
  fill: 'none',
  stroke: 'rgba(242, 191, 76, 0.16)',
  'stroke-width': 22,
});
pizzaSvg.appendChild(plateGlow);

const PIZZA = [
  { key: 'fuego', name: 'Fuego', sprite: 'fuego' },
  { key: 'magma', name: 'Magma', sprite: 'fuego-nivel2', tier: 2 },
  { key: 'agua', name: 'Agua', sprite: 'agua' },
  { key: 'tsunami', name: 'Tsunami', sprite: 'agua-nivel2', tier: 2 },
  { key: 'viento', name: 'Aire', sprite: 'aire' },
  { key: 'tornado', name: 'Tornado', sprite: 'aire-nivel2', tier: 2 },
  { key: 'rayo', name: 'Rayo', sprite: 'rayo' },
  { key: 'tormenta', name: 'Tormenta', sprite: 'rayo-nivel2', tier: 2 },
  { key: 'tierra', name: 'Tierra', sprite: 'tierra' },
  { key: 'hielo', name: 'Hielo', sprite: 'hielo' },
  { key: 'permafrost', name: 'Permafrost', sprite: 'hielo-nivel2', tier: 2 },
  { key: 'luz', name: 'Luz', sprite: 'luz' },
  { key: 'oscuridad', name: 'Oscuridad', sprite: 'oscuridad' },
  { key: 'muerte', name: 'La Muerte', sprite: 'oscuridad-nivel2', tier: 2 },
  { key: 'gravedad', name: 'Gravedad', sprite: 'gravedad' },
  { key: 'galaxia', name: 'Galaxia', sprite: 'gravedad-nivel2', tier: 2 },
];

const STEP = 360 / PIZZA.length;
const wedges = [];
const pizzaSprites = [];
const pizzaLabels = [];

function polar(cx, cy, rx, ry, deg) {
  const a = (deg * Math.PI) / 180;
  return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
}
function sectorPath(a0, a1, rInX, rInY, rOutX, rOutY) {
  const p1 = polar(CX, CY, rOutX, rOutY, a0);
  const p2 = polar(CX, CY, rOutX, rOutY, a1);
  if (rInX === 0 || rInY === 0) {
    return `M ${CX} ${CY} L ${p1[0]} ${p1[1]} A ${rOutX} ${rOutY} 0 0 1 ${p2[0]} ${p2[1]} Z`;
  }
  const p0 = polar(CX, CY, rInX, rInY, a0);
  const p3 = polar(CX, CY, rInX, rInY, a1);
  return `M ${p0[0]} ${p0[1]} L ${p1[0]} ${p1[1]} A ${rOutX} ${rOutY} 0 0 1 ${p2[0]} ${p2[1]} L ${p3[0]} ${p3[1]} A ${rInX} ${rInY} 0 0 0 ${p0[0]} ${p0[1]} Z`;
}

for (let i = 0; i < PIZZA.length; i++) {
  const item = PIZZA[i];
  const a0 = -90 + i * STEP;
  const a1 = a0 + STEP;
  const mid = a0 + STEP / 2;
  const g = svgEl('g', { class: 'pizza-wedge' });
  const path = svgEl('path', {
    d: sectorPath(a0 + 0.55, a1 - 0.55, R_IN_X, R_IN_Y, R_OUT_X, R_OUT_Y),
    fill: `url(#pg-${item.key})`,
    stroke: '#05080f',
    'stroke-width': 8,
    'stroke-linejoin': 'round',
  });
  const gold = svgEl('path', {
    d: sectorPath(a0 + 0.8, a1 - 0.8, R_IN_X, R_IN_Y, R_OUT_X - 4, R_OUT_Y - 5),
    fill: 'none',
    stroke: '#f2bf4c',
    'stroke-width': 3,
    opacity: 0.72,
  });
  g.appendChild(path);
  g.appendChild(gold);
  pizzaSvg.appendChild(g);
  wedges.push(g);

  const [sx, sy] = polar(CX, CY, 500, 770, mid);
  const img = document.createElement('img');
  img.className = 'pizza-sprite';
  img.src = `assets/${item.sprite}.png`;
  img.alt = '';
  img.draggable = false;
  img.style.left = `${sx}px`;
  img.style.top = `${sy}px`;
  img.style.zIndex = String(100 + Math.round(Math.sin((mid * Math.PI) / 180) * 10));
  pizza.appendChild(img);
  pizzaSprites.push({ el: img, x: sx, y: sy, item, i });

  const [lx, ly] = polar(CX, CY, 505, 870, mid);
  const lab = document.createElement('div');
  lab.className = 'pizza-name';
  lab.textContent = item.name + (item.tier === 2 ? ' - Nv.2' : '');
  lab.style.left = `${lx}px`;
  lab.style.top = `${ly}px`;
  lab.style.fontSize = item.name.length > 8 ? '11px' : '13px';
  lab.style.display = 'none';
  pizza.appendChild(lab);
  pizzaLabels.push(lab);
}
const pizzaRing = svgEl('ellipse', {
  cx: CX,
  cy: CY,
  rx: R_OUT_X + 8,
  ry: R_OUT_Y + 8,
  fill: 'none',
  stroke: '#f2bf4c',
  'stroke-width': 2.4,
  opacity: 0.55,
});
pizzaSvg.appendChild(pizzaRing);
const pizzaInnerRing = svgEl('ellipse', {
  cx: CX,
  cy: CY,
  rx: 252,
  ry: 402,
  fill: 'none',
  stroke: '#f2bf4c',
  'stroke-width': 2.2,
  opacity: 0.35,
});
pizzaSvg.appendChild(pizzaInnerRing);

pizza.appendChild(pizzaSvg);

const core = document.createElement('div');
core.className = 'pizza-core';
pizza.appendChild(core);
const sweep = document.createElement('div');
sweep.className = 'pizza-sweep';
pizza.appendChild(sweep);
scene5.appendChild(pizza);

const titleRing = document.createElement('div');
titleRing.className = 'impact-ring';
titleRing.style.cssText = 'left:540px;top:990px;width:600px;height:900px;border-width:9px;opacity:0;';
scene5.appendChild(titleRing);

const s5Eyebrow = addEyebrow(scene5, {
  id: 's5-eyebrow',
  text: 'DUELO TACTICO DE CARTAS ELEMENTALES',
  x: 540,
  y: 450,
  size: 22,
  letter: 0.32,
});
const s5Title1 = addText(scene5, {
  id: 's5-title1',
  text: 'ELEMENT',
  x: 540,
  y: 760,
  size: 128,
  width: 1040,
  letter: 0.02,
  maxWidth: 680,
});
const s5Title2 = addText(scene5, {
  id: 's5-title2',
  text: 'FIGHTS',
  x: 540,
  y: 892,
  size: 176,
  width: 1040,
  letter: 0.02,
  maxWidth: 700,
});
const s5Phrase = addText(scene5, {
  id: 's5-phrase',
  text: 'COMIENZA LA BATALLA',
  x: 540,
  y: 1160,
  size: 62,
  width: 1040,
  letter: 0.06,
  maxWidth: 760,
  fill: 'txt-fill--cream',
});
const s5Knot = document.createElement('div');
s5Knot.className = 'knot';
s5Knot.style.top = '1230px';
s5Knot.innerHTML = knotSVG();
scene5.appendChild(s5Knot);

const s5Logo = document.createElement('img');
s5Logo.src = 'assets/logo-definitivo.png';
s5Logo.alt = 'Elemental Fights';
s5Logo.style.cssText = 'position:absolute;left:50%;top:500px;width:860px;height:auto;transform:translate(-50%,0) scale(1.35);opacity:0;z-index:6;filter:drop-shadow(0 26px 40px rgba(0,0,0,.72)) drop-shadow(0 0 34px rgba(255,190,70,.28));will-change:transform,opacity;';
scene5.appendChild(s5Logo);
s5Title1.style.display = 'none';
s5Title2.style.display = 'none';

const endcard = document.createElement('div');
endcard.className = 'endcard';
endcard.style.opacity = '0';
const maniac = document.createElement('img');
maniac.className = 'maniac-logo';
maniac.src = 'assets/Logo-Maniac.png';
maniac.alt = 'ManIAc Studio';
endcard.appendChild(maniac);
const credit = document.createElement('div');
credit.className = 'credit';
credit.textContent = 'MUSIC: KEVIN MACLEOD - CC BY 4.0';
endcard.appendChild(credit);
document.getElementById('stage').appendChild(endcard);

function knotSVG() {
  return `<svg viewBox="0 0 560 64" width="560" height="64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M8 32C28 8 48 56 68 32S108 8 128 32s40 24 60 0 40-24 60 0 40 24 60 0 40-24 60 0 40 24 60 0" stroke="#f2bf4c" stroke-width="4" stroke-linecap="round" opacity=".95"/>
    <path d="M8 32c20 24 40-24 60 0s40 24 60 0 40-24 60 0 40 24 60 0 40-24 60 0 40 24 60 0 40-24 60 0" stroke="#8f5a1c" stroke-width="2" stroke-linecap="round" opacity=".7"/>
    <circle cx="280" cy="32" r="13" stroke="#ffe9a8" stroke-width="3"/>
    <circle cx="280" cy="32" r="4" fill="#ffe9a8"/>
    <path d="M0 32h8M552 32h8" stroke="#f2bf4c" stroke-width="2" opacity=".6"/>
  </svg>`;
}

// QR layer above the endcard
const qrLayer = document.createElement('div');
qrLayer.className = 'qr-card';
qrLayer.style.opacity = '0';
qrLayer.innerHTML = '<img src="assets/qr.png" alt="QR"><span>Escanea y juega</span>';
qrLayer.style.top = '1280px';
document.getElementById('stage').appendChild(qrLayer);

// ---------------------------------------------------------------------------
// Render
// ---------------------------------------------------------------------------
const flash = document.getElementById('flash');
const whiteout = document.getElementById('whiteout');

function setTextFx(el, t, start, end, opts = {}) {
  const { from = 0, scale = 1, shake = 0, rot = 0 } = opts;
  const a = inv(start, start + 0.16, t) * (1 - inv(end - 0.16, end, t));
  const appear = easeOutBack(inv(start, start + 0.28, t));
  const s = lerp(0.86, 1, appear) * scale;
  const sh = shake * pulse(t, start, end);
  el.style.opacity = String(clamp(a));
  el.style.transform = `translate(-50%, -50%) translate(${Math.sin(t * 70) * sh}px, ${Math.cos(t * 61) * sh}px) scale(${s}) rotate(${rot}deg)`;
}

function panelMotion(panel, t, start, opts = {}) {
  const {
    fromX = 0,
    fromY = 0,
    fromRot = 0,
    fromScale = 0.9,
    duration = 0.55,
    end = 99,
    exit = 0,
    drift = 0,
  } = opts;
  const p = easeOut(inv(start, start + duration, t));
  const out = easeIn(inv(end, end + 0.3, t));
  const x = lerp(fromX, 0, p) + Math.sin(t * 0.8) * drift;
  const y = lerp(fromY, 0, p);
  const r = lerp(fromRot, 0, p);
  const s = lerp(fromScale, 1, p) * (1 - out * 0.08);
  panel.wrap.style.opacity = String(clamp(p * (1 - out)));
  panel.wrap.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${r}deg) scale(${s})`;
}

function spriteMotion(panel, t, kind) {
  let sy = 1;
  let sx = 1;
  let rot = 0;
  let tx = 0;
  let ty = 0;
  let filter = '';
  const local = t;
  if (kind === 'fuego') {
    sy = 1.06 + Math.sin(t * 12) * 0.035 + Math.sin(t * 7.3) * 0.02;
    sx = 1.02 + Math.cos(t * 9) * 0.025;
    tx = Math.sin(t * 5.2) * 6;
    filter = `drop-shadow(0 0 ${18 + 10 * Math.sin(t * 9)}px rgba(255,110,40,.55)) drop-shadow(0 18px 26px rgba(0,0,0,.55))`;
  } else if (kind === 'agua') {
    sy = 1.02 + Math.sin(t * 4.4) * 0.035;
    sx = 1.03 + Math.cos(t * 3.7) * 0.03;
    ty = Math.sin(t * 4.2) * 10;
    filter = `drop-shadow(0 0 22px rgba(60,130,255,.45)) drop-shadow(0 18px 26px rgba(0,0,0,.55))`;
  } else if (kind === 'rayo') {
    rot = Math.sin(t * 9) * 2.5;
    sx = 1 + (Math.sin(t * 40) > 0.75 ? 0.05 : 0);
    filter = `drop-shadow(0 0 ${18 + 26 * Math.abs(Math.sin(t * 8))}px rgba(255,225,80,.8)) drop-shadow(0 18px 26px rgba(0,0,0,.55))`;
  } else if (kind === 'hielo') {
    rot = Math.sin(t * 1.8) * 5;
    sy = 1.03 + Math.sin(t * 3.2) * 0.025;
    filter = `drop-shadow(0 0 24px rgba(150,240,255,.55)) drop-shadow(0 18px 26px rgba(0,0,0,.55))`;
  } else if (kind === 'oscuridad') {
    tx = Math.sin(t * 2.1) * 14;
    ty = Math.cos(t * 1.7) * 10;
    sx = 1.02 + Math.sin(t * 2.3) * 0.03;
    filter = `drop-shadow(0 0 28px rgba(140,80,255,.5)) drop-shadow(0 18px 26px rgba(0,0,0,.55))`;
  } else if (kind === 'luz') {
    sy = 1.02 + Math.sin(t * 5.5) * 0.03;
    filter = `drop-shadow(0 0 ${26 + 18 * Math.sin(t * 5)}px rgba(255,230,120,.75)) drop-shadow(0 18px 26px rgba(0,0,0,.55))`;
  }
  panel.img.style.transform = `translate(-50%, -50%) translate(${tx}px, ${ty}px) scale(${sx}, ${sy}) rotate(${rot}deg)`;
  panel.img.style.filter = filter;
}

function sceneOpacity(el, t, a, b, c, d) {
  const op = inv(a, b, t) * (1 - inv(c, d, t));
  el.style.opacity = String(clamp(op));
  el.style.visibility = op > 0.001 ? 'visible' : 'hidden';
}

function flashPulse(t, times, strength = 0.8, decay = 0.12) {
  let v = 0;
  for (const time of times) {
    if (t >= time && t < time + decay * 3) {
      v = Math.max(v, strength * Math.exp(-(t - time) / decay));
    }
  }
  return v;
}

function renderAt(t) {
  drawFX(t);

  // ---------------- scene 1 ----------------
  sceneOpacity(scene1, t, 0, 0.16, 2.58, 2.95);
  if (t < 3.0) {
    panelMotion(p1a, t, 0.24, { fromX: -260, fromY: 40, fromRot: -8, fromScale: 0.9, duration: 0.55, end: 2.58, drift: 2 });
    panelMotion(p1b, t, 0.38, { fromX: 280, fromY: -40, fromRot: 8, fromScale: 0.9, duration: 0.55, end: 2.58 });
    panelMotion(p1c, t, 0.52, { fromX: 260, fromY: 220, fromRot: 6, fromScale: 0.9, duration: 0.6, end: 2.58 });
    panelMotion(p1d, t, 1.18, { fromX: -320, fromY: 120, fromRot: -7, fromScale: 0.82, duration: 0.55, end: 2.58 });
    panelMotion(p1e, t, 1.28, { fromX: 320, fromY: 160, fromRot: 7, fromScale: 0.82, duration: 0.55, end: 2.58 });
    panelMotion(p1f, t, 1.38, { fromX: 0, fromY: -180, fromRot: 3, fromScale: 0.8, duration: 0.55, end: 2.58 });

    spriteMotion(p1a, t, 'fuego');
    spriteMotion(p1b, t, 'rayo');
    spriteMotion(p1c, t, 'oscuridad');
    spriteMotion(p1d, t, 'agua');
    spriteMotion(p1e, t, 'hielo');
    spriteMotion(p1f, t, 'luz');

    setTextFx(s1Title, t, 0.62, 1.42, { shake: 6 });
    setTextFx(s1Sub, t, 0.82, 1.42, { scale: 0.98 });
    setTextFx(s1Power, t, 1.42, 2.72, { shake: 3 });
    setTextFx(s1Eyebrow, t, 1.55, 2.72, { scale: 0.96 });
  }

  // ---------------- scene 2 ----------------
  sceneOpacity(scene2, t, 2.74, 3.0, 5.42, 5.75);
  if (t > 2.7 && t < 5.8) {
    panelMotion(p2a, t, 2.74, { fromX: -280, fromY: 0, fromRot: -2, fromScale: 0.94, duration: 0.42, end: 5.42 });
    panelMotion(p2b, t, 2.82, { fromX: 300, fromY: -80, fromRot: 4, fromScale: 0.9, duration: 0.42, end: 5.42 });
    panelMotion(p2c, t, 2.9, { fromX: 300, fromY: 40, fromRot: 3, fromScale: 0.9, duration: 0.42, end: 5.42 });
    panelMotion(p2d, t, 2.98, { fromX: 300, fromY: 160, fromRot: 4, fromScale: 0.9, duration: 0.42, end: 5.42 });

    // hand cards rise
    const rise = easeOut(inv(2.95, 3.35, t));
    hand.forEach((c, i) => {
      const base = Number(c.el.dataset.baseScale || 1);
      const y = 1330 + (1 - rise) * 190 + Math.sin(t * 3 + i) * 4;
      c.el.style.transform = `translate(0px, ${y - 1330}px) scale(${base})`;
      c.el.style.opacity = String(rise);
    });

    // deploy movement
    const dep = easeOut(inv(3.32, 3.72, t));
    deployed.forEach((c, i) => {
      const startY = 1330;
      const endY = 690;
      const y = lerp(startY, endY, dep);
      const xJit = Math.sin(t * 2.4 + i) * (1 - dep) * 14;
      const base = Number(c.el.dataset.baseScale || 1);
      c.el.style.transform = `translate(${xJit}px, ${y - 690}px) scale(${base})`;
      c.el.style.opacity = String(inv(3.3, 3.45, t));
      const flip = clamp((t - (3.78 + i * 0.08)) / 0.22);
      const sx = Math.abs(Math.cos(flip * Math.PI));
      c.el.style.transform += ` scaleX(${Math.max(0.02, sx)})`;
      c.back.style.opacity = flip > 0.5 ? '0' : '1';
      c.art.style.opacity = flip > 0.5 ? '1' : '0';
    });

    // dice
    const spin = inv(3.9, 4.55, t);
    const settle = easeOutBack(inv(4.45, 4.85, t));
    const dieRot = lerp(0, 1080, spin) + Math.sin(t * 8) * 10 * (1 - settle);
    const dieScale = lerp(0.7, 1, settle) * (1 + 0.06 * pulse(t, 4.45, 4.8));
    die.style.left = '50%';
    die.style.top = '48%';
    die.style.transform = `translate(-50%,-50%) rotate(${dieRot}deg) scale(${dieScale})`;
    die.style.opacity = String(inv(3.85, 4.0, t));
    // show 5 pips
    const pipOn = [0, 2, 4, 6, 8];
    [...die.children].forEach((p, i) => {
      p.style.opacity = pipOn.includes(i) ? '1' : '0.08';
    });
    dicePct.style.opacity = String(inv(4.5, 4.7, t) * (1 - inv(5.4, 5.6, t)));
    dicePct.style.transform = `translate(-50%,-50%) scale(${lerp(1.6, 1, easeOut(inv(4.45, 4.75, t)))})`;

    // hp bars drain
    const drain = easeOut(inv(4.6, 5.2, t));
    hpBars[0].style.transform = `scaleX(${lerp(1, 0.62, drain)})`;
    hpBars[1].style.transform = `scaleX(${lerp(1, 0.3, drain)})`;

    // stamp
    const st = easeOutBack(inv(4.75, 4.95, t));
    s2Stamp.style.opacity = String(inv(4.75, 4.9, t) * (1 - inv(5.4, 5.6, t)));
    s2Stamp.style.transform = `translate(-50%,-50%) rotate(-7deg) scale(${lerp(1.8, 1, st)})`;
    dmgS2.style.opacity = String(inv(4.78, 4.9, t) * (1 - inv(5.25, 5.4, t)));
    dmgS2.style.transform = `translate(-50%,-50%) translateY(${lerp(40, -30, inv(4.78, 5.3, t))}px) scale(${lerp(1.5, 1, easeOut(inv(4.78, 5.0, t)))})`;

    setTextFx(s2Deploy, t, 2.92, 5.4, { shake: 3 });
    setTextFx(s2Sub, t, 3.08, 5.4, { scale: 0.96 });
    setTextFx(s2Risk, t, 3.85, 5.4, { scale: 0.9 });
    setTextFx(s2Dice, t, 4.35, 5.4, { scale: 0.9 });
  }

  // ---------------- scene 3 ----------------
  sceneOpacity(scene3, t, 5.46, 5.68, 7.1, 7.42);
  if (t > 5.4 && t < 7.45) {
    const t0 = 5.48;
    fusionColumns.forEach((col, i) => {
      const delay = i * 0.08;
      const enter = easeOut(inv(t0 + delay, t0 + delay + 0.3, t));
      const merge = easeOut(inv(t0 + 0.22 + delay, t0 + 0.42 + delay, t));
      const hit = inv(t0 + 0.42 + delay, t0 + 0.5 + delay, t);
      const resultIn = easeOutBack(inv(t0 + 0.44 + delay, t0 + 0.74 + delay, t));
      const out = easeIn(inv(7.12, 7.42, t));
      const fl = pulse(t, t0 + 0.41 + delay, t0 + 0.56 + delay);
      col.col.wrap.style.opacity = String(0.58 * enter * (1 - out));
      col.cardL.style.opacity = String(enter * (1 - hit) * (1 - out));
      col.cardR.style.opacity = String(enter * (1 - hit) * (1 - out));
      col.cardL.style.transform = `translate(${lerp(-110, 8, merge)}px, ${lerp(70, 0, enter)}px) rotate(${lerp(-16, -4, merge)}deg) scale(${lerp(0.85, 1, enter)})`;
      col.cardR.style.transform = `translate(${lerp(110, -8, merge)}px, ${lerp(70, 0, enter)}px) rotate(${lerp(16, 4, merge)}deg) scale(${lerp(0.85, 1, enter)})`;
      col.result.style.opacity = String(resultIn * (1 - out));
      col.result.style.transform = `translate(0px, ${lerp(50, 0, resultIn)}px) scale(${lerp(0.35, 1, resultIn)}) rotate(${Math.sin(t * 2 + i) * 1.2}deg)`;
      col.burst.style.opacity = String(fl * 0.9);
      col.burst.style.transform = `translate(-50%,-50%) scale(${lerp(0.4, 1.5, 1 - fl)})`;
      col.particles.forEach((part, k) => {
        const seed = k * 0.137;
        if (col.name === 'MAGMA') {
          const local = fract(t * 0.95 + seed);
          const x = 50 + (k % 5 - 2) * 3.2 + Math.sin(t * 3 + k) * 2.2;
          const y = 64 - local * 46;
          const size = 5 + (k % 4) * 2.4;
          part.style.left = x + '%';
          part.style.top = y + '%';
          part.style.width = size + 'px';
          part.style.height = size + 'px';
          part.style.background = k % 3 === 0 ? '#ffe08a' : '#ff6a2a';
          part.style.boxShadow = '0 0 ' + (8 + size) + 'px #ff6a2a';
          part.style.opacity = String((1 - local) * 0.95);
          part.style.transform = 'translate(-50%,-50%) scale(' + (0.5 + local * 1.5) + ')';
        } else if (col.name === 'PERMAFROST') {
          const a = t * 1.4 + seed * Math.PI * 2;
          const rad = 18 + (k % 5) * 4;
          part.style.left = (50 + Math.cos(a) * rad) + '%';
          part.style.top = (52 + Math.sin(a) * rad * 0.7) + '%';
          part.style.width = '5px'; part.style.height = '5px';
          part.style.background = '#bff7ff';
          part.style.boxShadow = '0 0 10px #9ff6ff';
          part.style.opacity = String(0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 4 + k)));
          part.style.transform = 'translate(-50%,-50%) rotate(' + (t * 40 + k * 20) + 'deg)';
        } else {
          const a = t * 0.9 + seed * Math.PI * 2;
          const rad = 12 + (k % 6) * 5;
          part.style.left = (50 + Math.cos(a) * rad) + '%';
          part.style.top = (50 + Math.sin(a) * rad * 0.8) + '%';
          part.style.width = '4px'; part.style.height = '4px';
          part.style.background = '#f0d6ff';
          part.style.boxShadow = '0 0 10px #c084fc';
          part.style.opacity = String(0.3 + 0.55 * (0.5 + 0.5 * Math.sin(t * 5 + k)));
          part.style.transform = 'translate(-50%,-50%)';
        }
      });
      if (col.jet) {
        col.jet.style.opacity = String(0.45 + 0.3 * Math.sin(t * 9));
        col.jet.style.transform = 'translateX(-50%) scaleY(' + (0.9 + 0.25 * Math.sin(t * 11)) + ') scaleX(' + (0.9 + 0.15 * Math.sin(t * 7)) + ')';
      }
      if (col.base === 'fuego') spriteMotion(col.col, t, 'fuego');
      else if (col.base === 'hielo') spriteMotion(col.col, t, 'hielo');
      else spriteMotion(col.col, t, 'oscuridad');
    });
    setTextFx(s3Title, t, 5.58, 7.12, { shake: 5 });
    setTextFx(s3Sub, t, 5.76, 7.12, { scale: 0.96 });
    fusionWord.style.opacity = String(0.08 + 0.06 * Math.sin(t * 4));
    fusionWord.style.transform = `translate(-50%,-50%) scale(${1 + 0.02 * Math.sin(t * 3)})`;
  }


  // ---------------- scene 4 ----------------
  sceneOpacity(scene4, t, 7.12, 7.35, 9.24, 9.58);
  if (t > 7.1 && t < 9.6) {
    const intro = easeOut(inv(7.12, 7.5, t));
    onlineChip.style.opacity = String(intro * (1 - inv(8.45, 8.65, t)));
    boardTop.forEach((c, i) => {
      const base = Number(c.el.dataset.baseScale || 1);
      c.el.style.transform = `translateY(${lerp(-360, 0, intro) + Math.sin(t * 2 + i) * 3}px) scale(${base})`;
      c.el.style.opacity = String(intro);
    });
    boardBottom.forEach((c, i) => {
      const base = Number(c.el.dataset.baseScale || 1);
      c.el.style.transform = `translateY(${lerp(420, 0, intro) + Math.cos(t * 2.2 + i) * 3}px) scale(${base})`;
      c.el.style.opacity = String(intro);
    });

    // damage bars
    const drain = inv(7.7, 8.3, t);
    boardTop[0].hp.style.transform = `scaleX(${lerp(1, 0.35, drain)})`;
    boardTop[1].hp.style.transform = `scaleX(${lerp(1, 0.6, inv(7.9, 8.5, t))})`;
    boardBottom[2].hp.style.transform = `scaleX(${lerp(1, 0.2, inv(7.8, 8.4, t))})`;

    // projectiles
    function moveProj(p, start, dur, x0, y0, x1, y1, color) {
      const k = inv(start, start + dur, t);
      if (k <= 0 || k >= 1) { p.el.style.opacity = '0'; return; }
      const x = lerp(x0, x1, easeIn(k));
      const y = lerp(y0, y1, easeIn(k)) - Math.sin(k * Math.PI) * 70;
      const ang = Math.atan2(y - lerp(y0, y1, easeIn(k)), x - lerp(x0, x1, easeIn(k))) * (180 / Math.PI);
      p.el.style.left = `${x}px`;
      p.el.style.top = `${y}px`;
      p.el.style.opacity = String(Math.sin(k * Math.PI) * 1.2);
      p.tail.style.transform = `translate(-50%,-50%) rotate(${ang}deg)`;
    }
    moveProj(projA, 7.55, 0.42, 210, 1320, 210, 560, '#ff5a2e');
    moveProj(projB, 7.9, 0.38, 840, 1320, 540, 760, '#67e8f9');
    moveProj(projC, 8.22, 0.36, 540, 1330, 840, 1050, '#facc15');

    // damage numbers
    dmg1.style.opacity = String(inv(7.9, 8.0, t) * (1 - inv(8.35, 8.5, t)));
    dmg1.style.transform = `translate(-50%,-50%) translateY(${lerp(30, -30, inv(7.9, 8.4, t))}px) scale(${lerp(1.4, 1, easeOut(inv(7.9, 8.05, t)))})`;
    dmg3.style.opacity = String(inv(8.52, 8.62, t) * (1 - inv(8.9, 9.05, t)));
    dmg3.style.transform = `translate(-50%,-50%) translateY(${lerp(30, -20, inv(8.52, 8.95, t))}px) scale(${lerp(1.3, 1, easeOut(inv(8.52, 8.65, t)))})`;

    // skull and stamp
    const skullIn = easeOut(inv(8.0, 8.3, t)) * (1 - inv(8.85, 9.05, t));
    skull.style.opacity = String(skullIn * 0.35);
    skull.style.transform = `translate(-50%,-50%) scale(${lerp(1.15, 1, skullIn)}) rotate(${Math.sin(t * 2) * 2}deg)`;
    const stampIn = easeOutBack(inv(8.05, 8.25, t)) * (1 - inv(8.75, 8.95, t));
    s4Stamp.style.opacity = String(stampIn);
    s4Stamp.style.transform = `translate(-50%,-50%) rotate(-6deg) scale(${lerp(1.7, 1, stampIn)})`;

    setTextFx(s4Title, t, 7.45, 9.2, { shake: 4 });
    setTextFx(s4Sub, t, 7.62, 9.2, { scale: 0.96 });

    // rapid sprite flashes
    if (t > 8.62) {
      const idx = Math.floor((t - 8.62) / 0.085) % rapidSprites.length;
      rapid.src = `assets/${rapidSprites[idx]}.png`;
      const k = pulse(t, 8.62, 9.3);
      rapid.style.opacity = String(0.5 + 0.5 * k);
      rapid.style.transform = `translate(-50%,-50%) scale(${1.05 + 0.08 * Math.sin(t * 30)}) rotate(${Math.sin(t * 12) * 2}deg)`;
      s4Ready.style.opacity = String(inv(8.68, 8.9, t) * (1 - inv(9.2, 9.35, t)));
      s4Ready.style.transform = `translate(-50%,-50%) scale(${lerp(0.86, 1, easeOut(inv(8.68, 8.95, t)))})`;
    } else {
      rapid.style.opacity = '0';
      s4Ready.style.opacity = '0';
    }
  }

  // ---------------- scene 5 ----------------
  sceneOpacity(scene5, t, 9.34, 9.62, 17.2, 18.15);
  if (t > 9.3) {
    // pizza reveal clockwise
    const start = 9.55;
    const stagger = 0.18;
    for (let i = 0; i < wedges.length; i++) {
      const ap = start + i * stagger;
      const k = inv(ap, ap + 0.28, t);
      const e = easeOutBack(k);
      wedges[i].style.opacity = String(clamp(k));
      wedges[i].style.transform = `scale(${lerp(0.72, 1, e)})`;
      const sp = pizzaSprites[i];
      const sk = inv(ap + 0.04, ap + 0.3, t);
      const se = easeOutBack(sk);
      const bob = Math.sin(t * 2.8 + i * 0.7) * 6 * inv(ap, ap + 0.5, t);
      const glow = 0.45 + 0.25 * Math.sin(t * 3.2 + i);
      sp.el.style.opacity = String(clamp(sk));
      sp.el.style.transform = `translate(-50%,-50%) translateY(${bob}px) scale(${lerp(0.35, 1, se)})`;
      sp.el.style.filter = `drop-shadow(0 0 ${22 + 10 * glow}px ${EL[sp.item.key].glow}88) drop-shadow(0 16px 18px rgba(0,0,0,.7))`;
      pizzaLabels[i].style.opacity = String(clamp(inv(ap + 0.22, ap + 0.5, t)) * 0.9);
      pizzaLabels[i].style.transform = `translate(-50%,-50%) translateY(${(1 - easeOut(inv(ap + 0.22, ap + 0.5, t))) * 10}px)`;
    }
    const sweepK = inv(start, start + wedges.length * stagger + 0.4, t);
    const sweepAngle = -90 + sweepK * 360;
    sweep.style.opacity = String(sweepK > 0 && sweepK < 1 ? 0.7 * Math.sin(sweepK * Math.PI) : 0);
    sweep.style.transform = `rotate(${sweepAngle}deg) scaleX(${1})`;

    // camera breathing / rotation
    const cam = inv(9.55, 17.2, t);
    pizza.style.transform = `scale(${1 + 0.012 * cam}) rotate(${-2 + 4 * cam}deg)`;
    pizza.style.transformOrigin = '540px 990px';

    // title lands after ring completes
    const land = 13.25;
    const ringK = inv(land, land + 0.75, t);
    titleRing.style.opacity = String((1 - ringK) * 0.85);
    titleRing.style.transform = `translate(-50%,-50%) scale(${lerp(0.2, 1.55, ringK)})`;
    const titleIn = easeOutBack(inv(land, land + 0.42, t));
    const titleOut = inv(17.15, 17.45, t);
    const titleOpacity = clamp(inv(land, land + 0.18, t) * (1 - titleOut));
    const shimmer = (t - land) * 0.22;
    [s5Eyebrow, s5Logo, s5Phrase, s5Knot].forEach((el) => {
      el.style.opacity = String(titleOpacity);
    });
    s5Eyebrow.style.transform = `translate(-50%,-50%) translateY(${(1 - easeOut(inv(land, land + 0.35, t))) * 24}px)`;
    s5Logo.style.transform = `translate(-50%,0) scale(${lerp(1.35, 1, titleIn)}) rotate(${lerp(-4, 0, titleIn)}deg)`;
    s5Phrase.style.transform = `translate(-50%,-50%) scale(${lerp(0.84, 1, easeOut(inv(land + 0.32, land + 0.62, t)))})`;
    s5Knot.style.transform = `translateX(-50%) scaleX(${lerp(0.2, 1, easeOut(inv(land + 0.4, land + 0.75, t)))})`;

    // QR appears during the hold
    const qrIn = easeOutBack(inv(14.75, 15.1, t));
    qrLayer.style.opacity = String(inv(14.75, 15.0, t));
    qrLayer.style.transform = `translateY(${(1 - qrIn) * 30}px) scale(${lerp(0.8, 1, qrIn)})`;

    // end card
    const endIn = inv(18.0, 18.65, t);
    endcard.style.opacity = String(endIn);
    endcard.style.transform = `scale(${lerp(1.04, 1, endIn)})`;
    maniac.style.opacity = String(easeOut(inv(18.1, 18.75, t)));
    maniac.style.transform = `scale(${lerp(0.9, 1, easeOut(inv(18.1, 18.8, t)))})`;
    credit.style.opacity = String(inv(18.6, 19.1, t) * 0.8);
  }

  // ---------------- global flashes ----------------
  const fl = Math.max(
    flashPulse(t, [0.34, 0.36], 0.65, 0.12),
    flashPulse(t, [1.23, 2.55, 3.72, 5.72, 6.25, 7.35, 8.62, 8.78, 8.94, 9.12, 9.3], 0.48, 0.025),
    flashPulse(t, [13.25], 0.52, 0.05)
  );
  flash.style.opacity = String(fl);
  whiteout.style.opacity = String(
    pulse(t, 9.38, 9.52) * 0.9
  );

  // fade to black at the very end
  if (t > 19.72) {
    const k = inv(19.72, 20.0, t);
    whiteout.style.opacity = String(Math.max(Number(whiteout.style.opacity), k * 0.0));
  }
}

window.renderAt = renderAt;
window.DURATION = DURATION;
window.FPS = FPS;
window.__ready = true;

