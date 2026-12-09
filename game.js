"use strict";

/* Santa Sleigh Rush — a tiny pixel-art Christmas game.
   Everything is drawn on a 480x270 canvas and upscaled with crisp pixels. */

const W = 480;
const H = 270;
const GROUND = 250;
const SLEIGH_X = 96;
const SLEIGH_MIN_Y = 20;
const SLEIGH_MAX_Y = 150;
const MAX_LIVES = 5;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const $ = (id) => document.getElementById(id);
const ui = {
  hud: $("hud"),
  score: $("score"),
  combo: $("combo"),
  lives: $("lives"),
  mute: $("btn-mute"),
  pause: $("btn-pause"),
  title: $("screen-title"),
  paused: $("screen-pause"),
  over: $("screen-over"),
  bestTitle: $("best-title"),
  bestOver: $("best-over"),
  newBest: $("new-best"),
  finalScore: $("final-score"),
  delivered: $("delivered"),
};

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (list) => list[(Math.random() * list.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/* ---------- Storage ---------- */

function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    /* storage unavailable */
  }
}

/* ---------- Pixel sprites ---------- */

function makeSprite(rows, palette) {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  rows.forEach((row, y) => {
    [...row].forEach((ch, x) => {
      const fill = palette[ch];
      if (fill) {
        g.fillStyle = fill;
        g.fillRect(x, y, 1, 1);
      }
    });
  });
  return c;
}

const SLEIGH_PAL = {
  o: "#2a0b0b",
  r: "#d32f2f",
  R: "#b71c1c",
  w: "#ffffff",
  s: "#f6c9a8",
  k: "#1b1b1b",
  y: "#f5c542",
  Y: "#c99a1d",
  b: "#7a4b2a",
  B: "#5a3418",
};

const SLEIGH = makeSprite(
  [
    ".............rrrw.....",
    "............rrrr......",
    "...bbb.....wwwww......",
    "..bBbbb....sskss......",
    ".bbbBbbb...wwwww......",
    ".bbbbBbb..rrwwwrr.....",
    "Yy..bbb..rrrwwrrrr...Y",
    "YRRRRRRRRRRRRRRRRRRRRY",
    "YRrrrrrrrrrrrrrrrrrrRY",
    ".RrryyyyyyyyyyyyyyrrR.",
    "..RrrrrrrrrrrrrrrrrR..",
    "...RRRRRRRRRRRRRRRR...",
    "....Y....Y....Y...Y...",
    "....Y....Y....Y...Y..Y",
    ".YYYYYYYYYYYYYYYYYYYYY",
  ],
  SLEIGH_PAL,
);

const DEER_PAL = { a: "#c99a6b", b: "#8d5a32", B: "#6b4022", R: "#ff3030", k: "#111", w: "#fff" };
const DEER_ROWS = [
  "..........a..a..",
  "..........aaaa..",
  "...........bbb..",
  "...........bkbR",
  "..........bbb...",
  "..bbbbbbbbbb....",
  ".bbbbbbbbbbb....",
  "b.bBBBBBBBb.....",
];
const DEER = [
  makeSprite([...DEER_ROWS, "..b.b....b.b....", ".b...b..b...b..."], DEER_PAL),
  makeSprite([...DEER_ROWS, "..b.b....b.b....", "..b.b....b.b...."], DEER_PAL),
];

const GIFT_ROWS = ["..r..r..", "...rr...", "bbbrrbbb", "bbbrrbbb", "rrrrrrrr", "bbbrrbbb", "bbbrrbbb", "bbbrrbbb"];
const GIFTS = [
  ["#e53935", "#2e7d32"],
  ["#1e88e5", "#fdd835"],
  ["#8e24aa", "#ffffff"],
  ["#2e7d32", "#e53935"],
  ["#fb8c00", "#ffffff"],
].map(([box, ribbon]) => makeSprite(GIFT_ROWS, { b: box, r: ribbon }));

const BIRD_PAL = { k: "#2b2b3a", o: "#f5a623", w: "#e8e8f0" };
const BIRD = [
  makeSprite(["k........k", ".kk....kk.", "..kkkkkk..", "...kkkkko", "....kk...."], BIRD_PAL),
  makeSprite([".........", "..........", "..kkkkkk..", ".kkkkkkko", "kk..kk..kk"], BIRD_PAL),
];

const CANDY = makeSprite(
  [".rww.", "w..r.", "r..w.", "...r.", "...w.", "...r.", "...w.", "...r.", "...w."],
  { r: "#e53935", w: "#ffffff" },
);

const COOKIE = makeSprite(
  ["..cccc..", ".cCcccc.", "cccckccc", "ckcccCcc", "cccCcckc", "cCcccccc", ".cckccc.", "..cccc.."],
  { c: "#d9a066", C: "#f0c08a", k: "#5a3418" },
);

/* ---------- Audio (tiny WebAudio synth) ---------- */

let audioCtx = null;
let muted = load("ssr-muted", "0") === "1";

const STRINGS = {
  en: {
    lead: "Santa is running late! Drop the gifts down the chimneys before sunrise.",
    howMove: "<b>↑ ↓ / W S</b>, move the mouse or swipe: steer the sleigh",
    howDrop: "<b>Space</b> · click · tap: drop a gift 🎁",
    howHouses: 'Houses with <span class="gold">lit windows and a gold arrow</span> are waiting for a gift. Miss one and you lose a life.',
    howAvoid: "Dodge birds and storm clouds. 🍪 = extra life · 🍬 = points.",
    start: "Let's deliver!",
    best: "Best: ",
    newBest: "New record! ",
    back: "← Back to portfolio",
    paused: "Paused",
    resume: "Resume",
    overTitle: "The night is over!",
    delivered: "Gifts delivered: ",
    score: "Score: ",
    restart: "Play again",
    lives: "Lives",
    pause: "Pause",
    mute: "Mute",
    unmute: "Unmute",
    noGift: "NO GIFT!",
    ouch: "OUCH!",
    extraLife: "+1 LIFE",
    switchLang: "🌐 Español",
  },
  es: {
    lead: "¡Santa va tarde! Reparte los regalos por las chimeneas antes de que amanezca.",
    howMove: "<b>↑ ↓ / W S</b> o mueve el ratón · desliza el dedo: mover el trineo",
    howDrop: "<b>Espacio</b> · clic · toque: soltar un regalo 🎁",
    howHouses: 'Las casas con <span class="gold">ventanas encendidas y flecha dorada</span> esperan regalo. Si se te pasa una, pierdes una vida.',
    howAvoid: "Esquiva pájaros y nubes de tormenta. 🍪 = vida extra · 🍬 = puntos.",
    start: "¡A repartir!",
    best: "Récord: ",
    newBest: "¡Nuevo récord! ",
    back: "← Volver al portfolio",
    paused: "Pausa",
    resume: "Continuar",
    overTitle: "¡Se acabó la noche!",
    delivered: "Regalos entregados: ",
    score: "Puntos: ",
    restart: "Otra vez",
    lives: "Vidas",
    pause: "Pausa",
    mute: "Silenciar",
    unmute: "Activar sonido",
    noGift: "¡SIN REGALO!",
    ouch: "¡AUCH!",
    extraLife: "+1 VIDA",
    switchLang: "🌐 English",
  },
};

let lang = load("ssr-lang", "en") === "es" ? "es" : "en";
let newRecord = false;
const t = (key) => STRINGS[lang][key];

function applyLang() {
  document.documentElement.lang = lang;
  document.querySelectorAll("[data-i18n]").forEach((el) => (el.textContent = t(el.dataset.i18n)));
  document.querySelectorAll("[data-i18n-html]").forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
  document.querySelectorAll("[data-i18n-aria]").forEach((el) => el.setAttribute("aria-label", t(el.dataset.i18nAria)));
  const langBtn = $("btn-lang");
  langBtn.textContent = t("switchLang");
  langBtn.lang = lang === "en" ? "es" : "en";
  ui.newBest.firstChild.textContent = t(newRecord ? "newBest" : "best");
  updateMuteButton();
}

function toggleLang() {
  lang = lang === "en" ? "es" : "en";
  save("ssr-lang", lang);
  applyLang();
}

function updateMuteButton() {
  ui.mute.textContent = muted ? "🔇" : "🔊";
  ui.mute.setAttribute("aria-label", t(muted ? "unmute" : "mute"));
}

function audio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, { type = "square", vol = 0.05, when = 0, slide = 0 } = {}) {
  if (muted) return;
  const a = audio();
  if (!a) return;
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const sfx = {
  jingle() {
    const E = 659, G = 784, C = 523, D = 587;
    [E, E, E, 0, E, E, E, 0, E, G, C, D, E].forEach((f, i) => {
      if (f) tone(f, 0.14, { type: "triangle", vol: 0.07, when: i * 0.13 });
    });
  },
  drop: () => tone(620, 0.08, { slide: -260, vol: 0.03 }),
  deliver() {
    tone(784, 0.09, { type: "triangle", vol: 0.07 });
    tone(1047, 0.1, { type: "triangle", vol: 0.07, when: 0.07 });
    tone(1319, 0.16, { type: "triangle", vol: 0.07, when: 0.14 });
  },
  plop: () => tone(180, 0.12, { type: "triangle", slide: -60, vol: 0.05 }),
  miss() {
    tone(392, 0.15, { type: "triangle", vol: 0.07 });
    tone(311, 0.28, { type: "triangle", vol: 0.07, when: 0.14 });
  },
  hit: () => tone(150, 0.3, { type: "sawtooth", slide: -90, vol: 0.06 }),
  pickup() {
    tone(988, 0.07, { vol: 0.04 });
    tone(1319, 0.1, { vol: 0.04, when: 0.06 });
  },
  over() {
    [523, 466, 392, 330].forEach((f, i) => tone(f, 0.22, { type: "triangle", vol: 0.07, when: i * 0.18 }));
  },
};

/* ---------- Scenery (persists between runs) ---------- */

const stars = Array.from({ length: 70 }, () => ({
  x: rand(0, W),
  y: rand(0, 150),
  s: Math.random() < 0.15 ? 2 : 1,
  p: rand(0, Math.PI * 2),
}));

const snow = Array.from({ length: 90 }, () => newFlake(true));

function newFlake(anywhere) {
  return {
    x: rand(0, W + 40),
    y: anywhere ? rand(0, H) : rand(-20, -2),
    r: Math.random() < 0.25 ? 2 : 1,
    vy: rand(12, 34),
    sway: rand(0, Math.PI * 2),
  };
}

const WALLS = ["#7b3f2a", "#6d4c41", "#455a64", "#5d4037", "#37474f", "#8d6e63"];
const ROOFS = ["#263238", "#3e2723", "#1b3a2b", "#4a1f1f"];

/* ---------- Game state ---------- */

let best = Number(load("ssr-best", "0")) || 0;
let mode = "title"; // title | play | pause | over
let game = null;
let scroll = 0; // background parallax distance (keeps moving on menus)

function newGame() {
  return {
    t: 0,
    score: 0,
    delivered: 0,
    lives: 3,
    combo: 1,
    speed: 75,
    sleigh: { x: SLEIGH_X, y: 90, vy: 0, frame: 0 },
    gifts: [],
    houses: [],
    obstacles: [],
    pickups: [],
    particles: [],
    floaters: [],
    dropCd: 0,
    invuln: 0,
    shake: 0,
    obsTimer: 4,
    pickTimer: rand(6, 9),
  };
}

/* ---------- Houses ---------- */

function roofAt(h, x) {
  const mid = h.x + h.w / 2;
  return h.roofY + (12 * Math.abs(x - mid)) / (h.w / 2);
}

function chimney(h) {
  const x = h.x + h.cxRel;
  const top = roofAt(h, x + 7) - 16;
  return { x, y: top, w: 14, h: roofAt(h, x + 7) - top + 4 };
}

function spawnHouse(g, x) {
  const w = (rand(64, 104) | 0) & ~1;
  const lit = g.houses.length < 1 ? true : Math.random() < 0.62;
  const cols = Math.max(1, Math.floor((w - 16) / 18));
  g.houses.push({
    x,
    w,
    roofY: rand(180, 204) | 0,
    cxRel: (rand(0.18, 0.62) * (w - 20)) | 0,
    lit,
    served: false,
    resolved: false,
    wall: pick(WALLS),
    roof: pick(ROOFS),
    cols,
  });
}

function ensureHouses(g) {
  let right = g.houses.length ? Math.max(...g.houses.map((h) => h.x + h.w)) : W + 30;
  while (right < W + 60) {
    spawnHouse(g, right + rand(14, 48));
    right = g.houses[g.houses.length - 1].x + g.houses[g.houses.length - 1].w;
  }
}

/* ---------- Effects ---------- */

function burst(g, x, y, colors, n = 10, spread = 60) {
  for (let i = 0; i < n; i++) {
    g.particles.push({
      x,
      y,
      vx: rand(-spread, spread),
      vy: rand(-spread, spread * 0.4),
      life: rand(0.4, 0.9),
      max: 0.9,
      c: pick(colors),
      grav: 120,
    });
  }
}

function floater(g, x, y, text, color = "#f5c542") {
  g.floaters.push({ x, y, text, color, life: 1.1 });
}

/* ---------- Input ---------- */

const keys = new Set();
let pointerY = null;

function toGameY(clientY) {
  const r = canvas.getBoundingClientRect();
  return ((clientY - r.top) / r.height) * H;
}

window.addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  const buttonFocused = document.activeElement?.tagName === "BUTTON";
  if (k === " " && mode !== "play" && buttonFocused) return;
  if ([" ", "arrowup", "arrowdown"].includes(k)) e.preventDefault();
  if (e.repeat && k === " ") return;
  if (k === "arrowup" || k === "w" || k === "arrowdown" || k === "s") {
    keys.add(k);
    pointerY = null;
  }
  if (k === " " || k === "enter") {
    if (mode === "play") dropGift();
    else if ((mode === "title" || mode === "over") && !buttonFocused) start();
  }
  if (k === "p" || k === "escape") togglePause();
  if (k === "m") toggleMute();
});

window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener("pointermove", (e) => {
  if (mode === "play") pointerY = toGameY(e.clientY);
});

canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (mode !== "play") return;
  pointerY = toGameY(e.clientY);
  dropGift();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && mode === "play") togglePause();
});

ui.pause.addEventListener("click", togglePause);
ui.mute.addEventListener("click", toggleMute);
$("btn-start").addEventListener("click", start);
$("btn-restart").addEventListener("click", start);
$("btn-resume").addEventListener("click", togglePause);
$("btn-lang").addEventListener("click", toggleLang);

function toggleMute() {
  muted = !muted;
  save("ssr-muted", muted ? "1" : "0");
  updateMuteButton();
}

function togglePause() {
  if (mode === "play") {
    mode = "pause";
    ui.paused.classList.remove("hidden");
    $("btn-resume").focus();
  } else if (mode === "pause") {
    mode = "play";
    ui.paused.classList.add("hidden");
    canvas.focus?.();
  }
}

function start() {
  game = newGame();
  ensureHouses(game);
  mode = "play";
  keys.clear();
  pointerY = null;
  ui.title.classList.add("hidden");
  ui.over.classList.add("hidden");
  ui.paused.classList.add("hidden");
  ui.hud.classList.remove("hidden");
  document.activeElement?.blur?.();
  sfx.jingle();
  updateHud();
}

function gameOver() {
  mode = "over";
  sfx.over();
  const record = game.score > best;
  if (record) {
    best = game.score;
    save("ssr-best", best);
  }
  ui.finalScore.textContent = game.score;
  ui.delivered.textContent = game.delivered;
  ui.bestOver.textContent = best;
  ui.bestTitle.textContent = best;
  newRecord = record;
  ui.newBest.firstChild.textContent = t(record ? "newBest" : "best");
  ui.newBest.classList.toggle("new-record", record);
  ui.over.classList.remove("hidden");
  $("btn-restart").focus();
}

function dropGift() {
  const g = game;
  if (!g || g.dropCd > 0) return;
  g.dropCd = 0.3;
  g.gifts.push({ x: g.sleigh.x - 4, y: g.sleigh.y + 6, vx: 14, vy: 20, sprite: pick(GIFTS) });
  sfx.drop();
}

/* ---------- Update ---------- */

function loseLife(g, x, y, text) {
  g.lives -= 1;
  g.combo = 1;
  if (text) floater(g, x, y, text, "#ff6b6b");
  updateHud();
  if (g.lives <= 0) gameOver();
}

function update(dt) {
  const g = game;
  g.t += dt;
  g.speed = Math.min(175, 75 + g.t * 1.6);
  g.dropCd = Math.max(0, g.dropCd - dt);
  g.invuln = Math.max(0, g.invuln - dt);
  g.shake = Math.max(0, g.shake - dt);

  // Sleigh
  const s = g.sleigh;
  const up = keys.has("arrowup") || keys.has("w");
  const down = keys.has("arrowdown") || keys.has("s");
  if (up || down) {
    const target = (down ? 1 : 0) - (up ? 1 : 0);
    s.vy += (target * 170 - s.vy) * Math.min(1, dt * 10);
    s.y += s.vy * dt;
  } else if (pointerY !== null) {
    s.vy = 0;
    s.y += (clamp(pointerY, SLEIGH_MIN_Y, SLEIGH_MAX_Y) - s.y) * Math.min(1, dt * 7);
  } else {
    s.vy *= Math.max(0, 1 - dt * 6);
    s.y += s.vy * dt;
  }
  s.y = clamp(s.y, SLEIGH_MIN_Y, SLEIGH_MAX_Y);
  s.frame += dt * 10;

  // Sparkle trail
  if (Math.random() < 0.6) {
    g.particles.push({ x: s.x - 11, y: s.y + 4 + rand(-3, 3), vx: -g.speed * 0.6, vy: rand(-8, 8), life: 0.5, max: 0.5, c: pick(["#f5c542", "#fff4c2", "#ffffff"]), grav: 0 });
  }

  // Houses
  for (const h of g.houses) h.x -= g.speed * dt;
  g.houses = g.houses.filter((h) => h.x + h.w > -20);
  ensureHouses(g);
  for (const h of g.houses) {
    const c = chimney(h);
    if (!h.resolved && c.x + c.w < s.x - 10) {
      h.resolved = true;
      if (h.lit && !h.served) {
        sfx.miss();
        loseLife(g, c.x + 7, c.y - 8, t("noGift"));
        if (mode !== "play") return;
      }
    }
  }

  // Gifts
  for (const gift of g.gifts) {
    const prevBottom = gift.y + 8;
    gift.vy += 330 * dt;
    gift.x += gift.vx * dt;
    gift.y += gift.vy * dt;
    const cx = gift.x + 4;
    const bottom = gift.y + 8;

    for (const h of g.houses) {
      if (cx < h.x - 4 || cx > h.x + h.w + 4) continue;
      const c = chimney(h);
      if (cx >= c.x + 1 && cx <= c.x + c.w - 1 && prevBottom <= c.y + 2 && bottom >= c.y) {
        gift.dead = true;
        deliver(g, h, c);
        break;
      }
      const overChimney = gift.x + 8 > c.x && gift.x < c.x + c.w;
      if ((overChimney && bottom >= c.y + 3) || (cx >= h.x && cx <= h.x + h.w && bottom >= roofAt(h, cx))) {
        gift.dead = true;
        sfx.plop();
        burst(g, cx, bottom, ["#ffffff", "#dfe9f5"], 8, 40);
        break;
      }
    }
    if (!gift.dead && bottom >= GROUND) {
      gift.dead = true;
      sfx.plop();
      burst(g, cx, GROUND, ["#ffffff", "#dfe9f5"], 8, 40);
    }
  }
  g.gifts = g.gifts.filter((gift) => !gift.dead);

  // Obstacles
  g.obsTimer -= dt;
  if (g.obsTimer <= 0) {
    const cloud = g.t > 25 && Math.random() < 0.3;
    g.obstacles.push(
      cloud
        ? { type: "cloud", x: W + 30, y: rand(28, 130), w: 40, h: 18, vx: g.speed * 0.4 + 25, p: rand(0, 6) }
        : { type: "bird", x: W + 10, y: rand(22, 148), w: 10, h: 5, vx: g.speed + rand(30, 75), p: rand(0, 6), baseY: 0 },
    );
    const last = g.obstacles[g.obstacles.length - 1];
    last.baseY = last.y;
    g.obsTimer = rand(0.8, 1.35) * Math.max(0.95, 2.8 - g.t * 0.025);
  }
  const sleighBox = { x: s.x - 10, y: s.y - 6, w: 46, h: 14 };
  for (const o of g.obstacles) {
    o.x -= o.vx * dt;
    o.p += dt * (o.type === "bird" ? 3 : 1);
    if (o.type === "bird") o.y = o.baseY + Math.sin(o.p) * 8;
    const box = o.type === "cloud" ? { x: o.x + 5, y: o.y + 4, w: o.w - 10, h: o.h - 6 } : o;
    if (!o.hit && g.invuln <= 0 && overlap(sleighBox, box)) {
      o.hit = true;
      g.invuln = 1.6;
      g.shake = 0.3;
      sfx.hit();
      burst(g, s.x + 10, s.y, o.type === "bird" ? ["#2b2b3a", "#e8e8f0"] : ["#9aa7b8", "#f5c542"], 14, 70);
      loseLife(g, s.x, s.y - 14, t("ouch"));
      if (mode !== "play") return;
    }
  }
  g.obstacles = g.obstacles.filter((o) => o.x + o.w > -10 && !(o.hit && o.type === "bird"));

  // Pickups
  g.pickTimer -= dt;
  if (g.pickTimer <= 0) {
    const cookie = g.lives < MAX_LIVES && Math.random() < 0.3;
    g.pickups.push({ type: cookie ? "cookie" : "candy", x: W + 10, y: rand(26, 146), w: 8, h: 9, p: 0 });
    g.pickTimer = rand(6, 10);
  }
  for (const pu of g.pickups) {
    pu.x -= g.speed * dt;
    pu.p += dt * 4;
    if (overlap(sleighBox, pu)) {
      pu.taken = true;
      sfx.pickup();
      if (pu.type === "cookie" && g.lives < MAX_LIVES) {
        g.lives += 1;
        floater(g, pu.x, pu.y - 6, t("extraLife"), "#7CFC9A");
      } else {
        g.score += 50;
        floater(g, pu.x, pu.y - 6, "+50");
      }
      burst(g, pu.x + 4, pu.y + 4, ["#f5c542", "#ffffff", "#e53935"], 10, 50);
      updateHud();
    }
  }
  g.pickups = g.pickups.filter((pu) => !pu.taken && pu.x > -12);

  updateEffects(g, dt);
}

function deliver(g, h, c) {
  const x = c.x + 7;
  if (h.lit && !h.served) {
    const pts = 100 * g.combo;
    g.score += pts;
    g.delivered += 1;
    floater(g, x, c.y - 8, g.combo > 1 ? `+${pts} x${g.combo}` : `+${pts}`);
    g.combo = Math.min(5, g.combo + 1);
    sfx.deliver();
    burst(g, x, c.y, ["#f5c542", "#fff4c2", "#e53935", "#2e7d32"], 16, 70);
  } else {
    const pts = h.served ? 10 : 25;
    g.score += pts;
    if (!h.served) g.delivered += 1;
    floater(g, x, c.y - 8, `+${pts}`, "#cfe3f2");
    sfx.pickup();
    burst(g, x, c.y, ["#ffffff", "#cfe3f2"], 8, 40);
  }
  h.served = true;
  h.smoke = 1.5;
  updateHud();
}

function updateEffects(g, dt) {
  for (const p of g.particles) {
    p.life -= dt;
    p.vy += p.grav * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  g.particles = g.particles.filter((p) => p.life > 0);
  for (const f of g.floaters) {
    f.life -= dt;
    f.y -= 18 * dt;
  }
  g.floaters = g.floaters.filter((f) => f.life > 0);
  for (const h of g.houses) if (h.smoke) h.smoke = Math.max(0, h.smoke - dt);
}

function updateScenery(dt, speed) {
  scroll += speed * dt;
  for (const f of snow) {
    f.sway += dt * 1.5;
    f.y += f.vy * dt;
    f.x += (Math.sin(f.sway) * 8 - speed * 0.25) * dt;
    if (f.y > H + 2 || f.x < -4) Object.assign(f, newFlake(false));
  }
}

/* ---------- HUD ---------- */

function updateHud() {
  if (!game) return;
  ui.score.textContent = game.score;
  ui.combo.textContent = game.combo > 1 ? `x${game.combo}` : "";
  ui.lives.textContent = "❤".repeat(Math.max(0, game.lives)) + "♡".repeat(Math.max(0, 3 - game.lives));
}

/* ---------- Drawing ---------- */

function drawSky(time) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#050d1c");
  sky.addColorStop(0.6, "#0f2a4a");
  sky.addColorStop(1, "#1d4470");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  for (const s of stars) {
    const a = 0.45 + 0.55 * Math.abs(Math.sin(time * 1.3 + s.p));
    ctx.fillStyle = `rgba(255, 250, 225, ${a.toFixed(2)})`;
    ctx.fillRect(s.x | 0, s.y | 0, s.s, s.s);
  }

  // Moon with a soft halo
  ctx.fillStyle = "rgba(255, 244, 200, 0.08)";
  circle(410, 46, 26);
  ctx.fillStyle = "rgba(255, 244, 200, 0.12)";
  circle(410, 46, 20);
  ctx.fillStyle = "#fff6d5";
  circle(410, 46, 14);
  ctx.fillStyle = "#e9dfb8";
  circle(405, 42, 3);
  circle(415, 51, 2);
}

function circle(x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function hill(offset, baseY, amp, freq, color, snowCap) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 4) {
    const wx = x + offset;
    ctx.lineTo(x, baseY - amp * (Math.sin(wx * freq) * 0.6 + Math.sin(wx * freq * 2.3 + 1) * 0.4));
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  if (snowCap) {
    ctx.fillStyle = snowCap;
    for (let x = 0; x <= W; x += 2) {
      const wx = x + offset;
      const y = baseY - amp * (Math.sin(wx * freq) * 0.6 + Math.sin(wx * freq * 2.3 + 1) * 0.4);
      ctx.fillRect(x, y | 0, 2, 2);
    }
  }
}

function drawTrees(offset, baseY) {
  const spacing = 38;
  const first = Math.floor(offset / spacing);
  for (let i = first; i < first + W / spacing + 2; i++) {
    const hash = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    if (hash < 0.35) continue;
    const x = i * spacing - offset + hash * 14;
    const h = 18 + hash * 16;
    const y = baseY + hash * 8;
    ctx.fillStyle = "#0d2a22";
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x - h * 0.38, y);
    ctx.lineTo(x + h * 0.38, y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#e8f1fb";
    ctx.fillRect(x - 1, (y - h) | 0, 2, 2);
  }
}

function drawHouse(h, time) {
  const x = Math.round(h.x);
  const wallTop = h.roofY + 12;
  const c = chimney(h);
  const cx = Math.round(c.x);

  // Walls
  ctx.fillStyle = h.wall;
  ctx.fillRect(x, wallTop, h.w, GROUND - wallTop);
  ctx.fillStyle = "rgba(0,0,0,0.18)";
  ctx.fillRect(x + h.w - 4, wallTop, 4, GROUND - wallTop);

  // Windows
  const glow = h.lit || h.served;
  const winY = wallTop + 8;
  const totalW = h.cols * 10 + (h.cols - 1) * 8;
  let wx = x + Math.round((h.w - totalW) / 2);
  for (let i = 0; i < h.cols; i++) {
    ctx.fillStyle = glow ? (h.served ? "#ffd56b" : "#ffe9a3") : "#16273d";
    ctx.fillRect(wx, winY, 10, 9);
    ctx.fillStyle = h.wall;
    ctx.fillRect(wx + 4, winY, 2, 9);
    ctx.fillRect(wx, winY + 4, 10, 1);
    if (glow) {
      ctx.fillStyle = "rgba(255, 220, 120, 0.12)";
      ctx.fillRect(wx - 2, winY - 2, 14, 13);
    }
    wx += 18;
  }

  // Door with wreath
  const doorX = x + Math.round(h.w / 2) - 5;
  ctx.fillStyle = "#3b2314";
  ctx.fillRect(doorX, GROUND - 16, 10, 16);
  ctx.fillStyle = "#2e7d32";
  ctx.fillRect(doorX + 3, GROUND - 13, 4, 4);
  ctx.fillStyle = "#e53935";
  ctx.fillRect(doorX + 4, GROUND - 11, 2, 1);

  // Chimney (behind the roof edge)
  ctx.fillStyle = "#8e3b2c";
  ctx.fillRect(cx, Math.round(c.y), c.w, Math.round(c.h));
  ctx.fillStyle = "#6e2a1f";
  for (let by = Math.round(c.y) + 4; by < c.y + c.h; by += 4) ctx.fillRect(cx, by, c.w, 1);
  ctx.fillStyle = "#5a2219";
  ctx.fillRect(cx - 1, Math.round(c.y), c.w + 2, 3);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(cx - 1, Math.round(c.y) - 2, c.w + 2, 2);

  // Roof
  const mid = x + h.w / 2;
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - 4, wallTop + 2);
  ctx.lineTo(mid, h.roofY - 1);
  ctx.lineTo(x + h.w + 4, wallTop + 2);
  ctx.lineTo(x + h.w + 4, wallTop + 4);
  ctx.lineTo(x - 4, wallTop + 4);
  ctx.closePath();
  ctx.fill();
  // Snow on the roof
  ctx.fillStyle = "#f3f7fc";
  for (let rx = x - 3; rx <= x + h.w + 3; rx += 1) {
    const ry = roofAt(h, clamp(rx, x, x + h.w)) - 2;
    ctx.fillRect(rx, Math.round(ry), 1, 3);
  }
  // Icicles + string lights along the eave
  for (let lx = x; lx < x + h.w; lx += 6) {
    ctx.fillStyle = "#cfe3f2";
    ctx.fillRect(lx + 2, wallTop + 4, 1, 2 + ((lx * 7) % 3));
    if (h.lit || h.served) {
      const colors = ["#e53935", "#43a047", "#fdd835", "#1e88e5"];
      const on = Math.floor(time * 3 + lx / 6) % 2 === 0;
      ctx.fillStyle = on ? colors[(lx / 6) % 4 | 0] : "#333";
      ctx.fillRect(lx + 4, wallTop + 5, 2, 2);
    }
  }

  // "Wants a gift" marker: bobbing golden arrow above the chimney
  if (h.lit && !h.served) {
    const bob = Math.round(Math.sin(time * 6 + h.x * 0.05) * 2);
    const ax = cx + 7;
    const ay = Math.round(c.y) - 14 + bob;
    ctx.fillStyle = "#f5c542";
    ctx.fillRect(ax - 1, ay, 2, 5);
    ctx.fillRect(ax - 3, ay + 4, 6, 1);
    ctx.fillRect(ax - 2, ay + 5, 4, 1);
    ctx.fillRect(ax - 1, ay + 6, 2, 1);
  }

  // Smoke puffs after a delivery
  if (h.smoke) {
    const k = 1.5 - h.smoke;
    ctx.fillStyle = `rgba(220, 230, 240, ${(h.smoke / 1.5) * 0.7})`;
    for (let i = 0; i < 3; i++) circle(cx + 7 + i * 3 + k * 6, c.y - 4 - i * 6 - k * 14, 2 + i + k * 2);
  }
}

function drawGround(offset) {
  ctx.fillStyle = "#e6eef8";
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = "#c7d6e8";
  for (let x = -(offset % 24); x < W; x += 24) ctx.fillRect(Math.round(x), GROUND + 6, 10, 2);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, GROUND, W, 2);
}

function drawSleigh(g, time) {
  const s = g.sleigh;
  if (g.invuln > 0 && Math.floor(time * 16) % 2 === 0) return;
  const bob = Math.round(Math.sin(time * 5) * 1.5);
  const sx = Math.round(s.x - 11);
  const sy = Math.round(s.y - 8 + bob);
  const deer = DEER[Math.abs(Math.floor(s.frame)) % 2];
  const dx = sx + 30;
  const dy = Math.round(s.y - 6 + Math.sin(time * 5 + 1) * 1.5);
  // Reins
  ctx.fillStyle = "#c99a1d";
  ctx.fillRect(sx + 21, sy + 7, dx - (sx + 21) + 3, 1);
  ctx.drawImage(SLEIGH, sx, sy);
  ctx.drawImage(deer, dx, dy);
}

function drawObstacles(g, time) {
  for (const o of g.obstacles) {
    if (o.type === "bird") {
      ctx.drawImage(BIRD[Math.abs(Math.floor(o.p * 2)) % 2], Math.round(o.x), Math.round(o.y));
    } else {
      const x = Math.round(o.x);
      const y = Math.round(o.y);
      const flash = Math.sin(time * 9 + o.p) > 0.96;
      ctx.fillStyle = flash ? "#9aa7b8" : "#4a5568";
      circle(x + 10, y + 10, 8);
      circle(x + 20, y + 7, 10);
      circle(x + 31, y + 10, 8);
      ctx.fillRect(x + 6, y + 10, 30, 8);
      ctx.fillStyle = "#2d3748";
      ctx.fillRect(x + 6, y + 15, 30, 3);
      if (flash) {
        ctx.fillStyle = "#f5e663";
        ctx.fillRect(x + 18, y + 18, 2, 4);
        ctx.fillRect(x + 16, y + 21, 2, 4);
        ctx.fillRect(x + 18, y + 24, 2, 4);
      }
    }
  }
}

function drawPickups(g) {
  for (const pu of g.pickups) {
    const y = Math.round(pu.y + Math.sin(pu.p) * 2);
    ctx.fillStyle = "rgba(255, 240, 180, 0.18)";
    circle(Math.round(pu.x) + 4, y + 4, 8);
    ctx.drawImage(pu.type === "cookie" ? COOKIE : CANDY, Math.round(pu.x), y);
  }
}

function drawEffects(g) {
  for (const p of g.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.c;
    ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
  }
  ctx.globalAlpha = 1;
  ctx.font = '8px "Press Start 2P", monospace';
  ctx.textAlign = "center";
  for (const f of g.floaters) {
    ctx.globalAlpha = clamp(f.life * 1.5, 0, 1);
    ctx.fillStyle = "#000";
    ctx.fillText(f.text, Math.round(f.x) + 1, Math.round(f.y) + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
  }
  ctx.globalAlpha = 1;
}

function drawSnow() {
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  for (const f of snow) ctx.fillRect(Math.round(f.x), Math.round(f.y), f.r, f.r);
}

/* Title-screen backdrop: a few houses and a sleigh looping across the sky. */
const demo = newGame();
ensureHouses(demo);
demo.houses.forEach((h) => (h.x -= 260));
ensureHouses(demo);

function draw(time) {
  const g = mode === "title" ? demo : game;
  ctx.save();
  if (g.shake > 0) ctx.translate(Math.round(rand(-2, 2)), Math.round(rand(-2, 2)));
  drawSky(time);
  hill(scroll * 0.12, 178, 18, 0.012, "#16365a", "#cfdff0");
  hill(scroll * 0.3, 205, 14, 0.02, "#12304a", "#e6eef8");
  drawTrees(scroll * 0.3, 214);
  for (const h of g.houses) drawHouse(h, time);
  drawGround(scroll);
  drawPickups(g);
  drawObstacles(g, time);
  for (const gift of g.gifts) ctx.drawImage(gift.sprite, Math.round(gift.x), Math.round(gift.y));
  if (mode === "title") {
    const loopX = ((time * 60) % (W + 120)) - 60;
    g.sleigh.x = loopX;
    g.sleigh.y = 70 + Math.sin(time * 1.2) * 18;
  }
  drawSleigh(g, time);
  drawEffects(g);
  drawSnow();
  ctx.restore();
}

/* ---------- Main loop ---------- */

let last = performance.now();

function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 1 / 30);
  last = now;
  const time = now / 1000;

  if (mode === "play") {
    update(dt);
    updateScenery(dt, game.speed);
  } else if (mode === "title") {
    demo.sleigh.frame += dt * 10;
    for (const h of demo.houses) h.x -= 40 * dt;
    demo.houses = demo.houses.filter((h) => h.x + h.w > -20);
    ensureHouses(demo);
    updateScenery(dt, 40);
  } else if (mode === "over") {
    updateEffects(game, dt);
    updateScenery(dt, 20);
  }

  draw(time);
  requestAnimationFrame(frame);
}

ui.bestTitle.textContent = best;
applyLang();
$("btn-start").focus();
requestAnimationFrame(frame);
