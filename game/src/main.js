// Turbo Tides Kart Club — Coral Cove Circuit.
// An original top-down kart racer: 8 racers, 3 laps, drifting for boost,
// item boxes (Turbo Tonic / Bubble Shield / Slip Peel / Comet Star),
// boost pads, coins, a minimap and a podium finish. Canvas vector art and
// synthesized sound only; no libraries, no assets, no network.
import { buildTrack, drawWorld, mulberry, WORLD, TRACK_W } from './track.js';
import { RACERS, ITEMS, drawKart, drawItemIcon, drawItemBox, drawPeel, drawCoin, star, shade } from './karts.js';
import { Sound } from './sound.js';

const W = 1280, H = 720, LAPS = 3;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7) || 7;
const shot = params.get('shot') || '';
const track = buildTrack(seed);
const sound = new Sound();
let rng = mulberry(seed * 104729 + 5);

const DIFFS = [
  { name: 'Cruise', desc: 'Gentle rivals', ai: 0.90 },
  { name: 'Club', desc: 'A fair fight', ai: 0.985 },
  { name: 'Turbo', desc: 'No mercy', ai: 1.035 },
];

const G = {
  mode: 'title', prevMode: 'title', difficulty: 1, time: 0,
  karts: [], boxes: [], coins: [], pads: [], peels: [], particles: [],
  floaters: [], skids: [], buttons: [], keys: new Set(),
  cam: { x: WORLD.w / 2, y: WORLD.h / 2, zoom: 0.5 },
  countdown: 0, countShown: 4, raceTime: 0, lapStart: 0, lapTimes: [],
  bestLap: loadBest('ttkc-best-lap'), bestFinish: loadBest('ttkc-best-finish'),
  banner: '', bannerT: 0, position: 8, lastPosition: 8, finishOrder: [],
  pointer: { down: false, x: 0, y: 0 }, autopilot: false, timeScale: 1,
  shotFreeze: false, coverArt: false, muted: false, bumpCd: 0, hintT: 0,
  results: null, confettiDone: false,
};
const player = () => G.karts[0];

function loadBest(key) {
  try { const v = Number(localStorage.getItem(key)); return v > 0 ? v : 0; } catch { return 0; }
}
function saveBest(key, v) { try { localStorage.setItem(key, String(v)); } catch { /* private mode */ } }
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, f) => a + (b - a) * f;
function angDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
export function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th'); }
export function fmtTime(t) {
  if (!isFinite(t) || t <= 0) return '--:--.-';
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

// ---- Race setup -------------------------------------------------------------
function makeKart(id) {
  return {
    id, racer: RACERS[id], isPlayer: id === 0, tag: id === 0 ? 'YOU ▼' : RACERS[id].name,
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, steerVis: 0, idx: 0, prog: 0, lap: 1,
    item: null, itemUseAt: 0, boostT: 0, shieldT: 0, starT: 0, spinT: 0,
    drifting: false, driftCharge: 0, driftDir: 0, offroad: false, wrongWay: false,
    finished: false, finishTime: 0, coins: 0, padCd: 0, aiOffset: 0,
    skill: id === 0 ? 1 : 0.88 + rng() * 0.13, maxSpeed: 435,
  };
}

function placeKart(k, s, lateral, speed = 0) {
  const p = track.at(s, lateral);
  k.x = p.x; k.y = p.y; k.angle = p.ang; k.idx = p.idx; k.prog = s;
  k.vx = Math.cos(p.ang) * speed; k.vy = Math.sin(p.ang) * speed;
  k.lap = clamp(Math.floor(Math.max(0, s) / track.length) + 1, 1, LAPS);
}

function setupPickups() {
  G.boxes = []; G.coins = []; G.pads = []; G.peels = [];
  for (const f of [0.075, 0.235, 0.395, 0.555, 0.715, 0.875]) {
    for (const lat of [-36, 0, 36]) {
      const p = track.at(f * track.length, lat);
      G.boxes.push({ x: p.x, y: p.y, active: true, respawn: 0 });
    }
  }
  for (const f of [0.15, 0.47, 0.79]) {
    const lat = f === 0.47 ? 20 : -20;
    const p = track.at(f * track.length, lat);
    G.pads.push({ x: p.x, y: p.y, ang: p.ang, s: f * track.length, lat });
  }
  for (const f of [0.045, 0.31, 0.63, 0.93]) {
    for (let i = 0; i < 6; i++) {
      const lat = Math.sin(i / 5 * Math.PI) * 34 - 17;
      const p = track.at(f * track.length + i * 52, lat);
      G.coins.push({ x: p.x, y: p.y, active: true, respawn: 0 });
    }
  }
}

function resetRace(toGrid = true) {
  rng = mulberry(seed * 104729 + 5 + ((Math.random() * 1e6) | 0) * (shot ? 0 : 1));
  G.karts = RACERS.map((_, i) => makeKart(i));
  // Grid slots: player starts 5th, rivals shuffled around them.
  const order = [1, 2, 3, 4, 0, 5, 6, 7];
  order.forEach((kartId, slot) => {
    const back = 58 + Math.floor(slot / 2) * 78;
    const lat = slot % 2 ? 31 : -31;
    placeKart(G.karts[kartId], -back, lat, 0);
    G.karts[kartId].aiOffset = (rng() - 0.5) * 44;
  });
  setupPickups();
  G.particles = []; G.floaters = []; G.skids = []; G.finishOrder = [];
  G.raceTime = 0; G.lapStart = 0; G.lapTimes = []; G.results = null;
  G.banner = ''; G.bannerT = 0; G.confettiDone = false; G.hintT = 9;
  updatePositions();
  G.position = G.lastPosition = player().place || 5;
  if (toGrid) {
    const p = player();
    G.cam.x = p.x + 130; G.cam.y = p.y; G.cam.zoom = 0.92;
  }
}

function startCountdown() {
  resetRace(true);
  G.mode = 'countdown'; G.countdown = 3.7; G.countShown = 4;
  sound.ensure(); sound.setEngine(true, 0, false);
}

// ---- Items ------------------------------------------------------------------
function rollItem(k) {
  const place = k.place || 4;
  const table = place <= 2
    ? [['peel', 0.42], ['shield', 0.34], ['tonic', 0.2], ['star', 0.04]]
    : place <= 5
      ? [['tonic', 0.36], ['shield', 0.26], ['peel', 0.26], ['star', 0.12]]
      : [['tonic', 0.42], ['star', 0.3], ['shield', 0.16], ['peel', 0.12]];
  let r = rng();
  for (const [item, p] of table) { if (r < p) return item; r -= p; }
  return 'tonic';
}

function useItem(k) {
  if (!k.item || k.spinT > 0) return;
  const item = k.item; k.item = null;
  if (item === 'tonic') {
    k.boostT = Math.max(k.boostT, 1.7);
    burst(k.x, k.y, '#37c8d9', 14, 130);
    if (k.isPlayer) { sound.boost(); floater(k, 'TURBO TONIC!', '#37c8d9'); }
  } else if (item === 'shield') {
    k.shieldT = 14;
    if (k.isPlayer) { sound.shield(); floater(k, 'BUBBLE SHIELD!', '#9be7ff'); }
  } else if (item === 'star') {
    k.starT = 6; k.boostT = Math.max(k.boostT, 2.2);
    burst(k.x, k.y, '#ffd23f', 20, 170);
    if (k.isPlayer) { sound.fanfare(); floater(k, 'COMET STAR!', '#ffd23f'); }
  } else if (item === 'peel') {
    const bx = k.x - Math.cos(k.angle) * 44, by = k.y - Math.sin(k.angle) * 44;
    G.peels.push({ x: bx, y: by, rot: rng() * 6.28, owner: k.id, age: 0 });
    if (k.isPlayer) { sound.drop(); floater(k, 'SLIP PEEL DROPPED', '#f7c948'); }
  }
}

function hitPeel(k, peel) {
  if (k.starT > 0) { burst(peel.x, peel.y, '#ffd23f', 10, 120); return true; }
  if (k.shieldT > 0) {
    k.shieldT = 0; burst(k.x, k.y, '#9be7ff', 18, 160);
    if (k.isPlayer) { sound.shield(); floater(k, 'SHIELD POPPED!', '#9be7ff'); }
    return true;
  }
  k.spinT = 1.15; k.boostT = 0; k.drifting = false; k.driftCharge = 0;
  burst(k.x, k.y, '#f7c948', 16, 150);
  if (k.isPlayer) { sound.spin(); floater(k, 'SLIPPED!', '#f7c948'); }
  return true;
}

// ---- Particles / floaters ---------------------------------------------------
function burst(x, y, color, n, speed, life = 0.7, size = 4, grav = 0) {
  for (let i = 0; i < n; i++) {
    const a = rng() * Math.PI * 2, v = speed * (0.3 + rng() * 0.9);
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - grav * 0.4,
      life: life * (0.6 + rng() * 0.7), maxLife: life, color,
      size: size * (0.6 + rng() * 0.9), grav, shape: 'dot',
    });
  }
  if (G.particles.length > 900) G.particles.splice(0, G.particles.length - 900);
}
function smoke(x, y, color = 'rgba(240,240,240,') {
  G.particles.push({
    x: x + (rng() - 0.5) * 14, y: y + (rng() - 0.5) * 14,
    vx: (rng() - 0.5) * 40, vy: (rng() - 0.5) * 40 - 14,
    life: 0.65, maxLife: 0.65, color, size: 7 + rng() * 8, grav: -30, shape: 'smoke',
  });
}
function floater(k, text, color) {
  G.floaters.push({ x: k.x, y: k.y - 58, text, color, life: 1.5 });
}
function confetti() {
  const cols = ['#e63b2e', '#f2b134', '#2a9d8f', '#e76f9a', '#37c8d9', '#ffd23f'];
  for (let i = 0; i < 170; i++) {
    G.particles.push({
      x: rng() * W, y: -30 - rng() * 260, vx: (rng() - 0.5) * 90, vy: 90 + rng() * 150,
      life: 3.6 + rng() * 2, maxLife: 5, color: cols[i % cols.length],
      size: 5 + rng() * 6, grav: 26, shape: 'confetti', rot: rng() * 6.28, vr: (rng() - 0.5) * 9,
      screen: true,
    });
  }
}

// ---- Driving ----------------------------------------------------------------
function aiInput(k, dt) {
  const speed = Math.hypot(k.vx, k.vy);
  const ahead = track.at(k.prog + 150 + speed * 0.35, 0);
  let offset = k.aiOffset + Math.sin(G.time * 0.35 + k.id * 1.9) * 16;
  offset += -Math.sign(ahead.curve) * Math.min(26, Math.abs(ahead.curve) * 46); // hug the inside
  // Dodge peels and karts just ahead.
  for (const peel of G.peels) {
    const dx = peel.x - k.x, dy = peel.y - k.y;
    const fwd = dx * Math.cos(k.angle) + dy * Math.sin(k.angle);
    const side = -dx * Math.sin(k.angle) + dy * Math.cos(k.angle);
    if (fwd > 10 && fwd < 130 && Math.abs(side) < 42) offset += side > 0 ? -46 : 46;
  }
  const look = 105 + speed * 0.52;
  const target = track.at(k.prog + look, clamp(offset, -44, 44));
  const want = Math.atan2(target.y - k.y, target.x - k.x);
  const diff = angDiff(want, k.angle);
  const steer = clamp(diff * 2.4, -1, 1);
  const diffFactor = k.isPlayer ? 1.02 : DIFFS[G.difficulty].ai;
  let maxSpeed = (k.isPlayer ? 448 : 412 + k.skill * 40) * diffFactor;
  if (!k.isPlayer && G.difficulty > 0) {
    const gap = player().prog - k.prog; // gentle rubber-banding keeps the pack honest
    maxSpeed *= 1 + clamp(gap / 5200, -0.045, 0.055);
  }
  const curveSlow = 1 - Math.min(0.42, Math.abs(ahead.curve) * 0.95);
  const targetSpeed = maxSpeed * curveSlow * (k.offroad ? 0.55 : 1);
  const vf = k.vx * Math.cos(k.angle) + k.vy * Math.sin(k.angle);
  const throttle = vf > targetSpeed + 26 ? -0.55 : 1;
  const drift = Math.abs(ahead.curve) > 0.34 && vf > 265 && Math.abs(diff) > 0.24;
  // Item brain.
  if (k.item && G.raceTime >= k.itemUseAt && G.mode === 'race') {
    const straight = Math.abs(ahead.curve) < 0.18;
    if (k.item === 'shield' || k.item === 'star') useItem(k);
    else if (k.item === 'tonic' && straight) useItem(k);
    else if (k.item === 'peel') {
      const chaser = G.karts.some((o) => o !== k && k.prog - o.prog > 0 && k.prog - o.prog < 260);
      if (chaser || rng() < dt * 0.25) useItem(k);
    }
  }
  return { throttle, steer, drift, maxSpeed };
}

function playerInput() {
  const k = G.keys;
  let throttle = 0, steer = 0;
  if (k.has('ArrowUp') || k.has('KeyW')) throttle += 1;
  if (k.has('ArrowDown') || k.has('KeyS')) throttle -= 1;
  if (k.has('ArrowLeft') || k.has('KeyA')) steer -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) steer += 1;
  if (G.pointer.down && G.mode === 'race') {
    throttle = 1;
    steer = clamp((G.pointer.x - W / 2) / 260, -1, 1);
  }
  return { throttle, steer, drift: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyX'), maxSpeed: 435 };
}

function stepKart(k, input, dt) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  let vf = k.vx * fx + k.vy * fy;
  let vr = -k.vx * fy + k.vy * fx;
  k.steerVis = lerp(k.steerVis, input.steer, 1 - Math.exp(-14 * dt));
  const near = track.nearest(k.x, k.y, k.idx);
  k.offroad = near.dist > TRACK_W / 2 + 13;
  k.wrongWay = (fx * Math.cos(near.ang) + fy * Math.sin(near.ang)) < -0.35 && vf > 70;

  if (k.spinT > 0) {
    k.spinT -= dt; vf *= Math.exp(-3.2 * dt); vr *= Math.exp(-3.2 * dt);
    if (rng() < dt * 22) smoke(k.x, k.y);
  } else {
    const wantDrift = input.drift && Math.abs(input.steer) > 0.18 && vf > 205;
    if (wantDrift && !k.drifting) { k.drifting = true; k.driftCharge = 0; k.driftDir = Math.sign(input.steer); }
    if (k.drifting) {
      if (!input.drift || vf < 150) {
        if (k.driftCharge > 0.5) {
          k.boostT = Math.max(k.boostT, 0.55 + Math.min(1.15, k.driftCharge * 0.75));
          if (k.isPlayer) { sound.boost(); floater(k, 'DRIFT BOOST!', '#ffd23f'); }
          burst(k.x, k.y, '#ffd23f', 12, 120);
        }
        k.drifting = false; k.driftCharge = 0;
      } else {
        k.driftCharge += dt;
        const bx = k.x - fx * 20, by = k.y - fy * 20;
        if (rng() < dt * 40) smoke(bx, by);
        if (k.driftCharge > 0.5 && rng() < dt * 30) {
          G.particles.push({ x: bx, y: by, vx: (rng() - 0.5) * 160, vy: (rng() - 0.5) * 160, life: 0.32, maxLife: 0.32, color: k.driftCharge > 1.1 ? '#ff9f2e' : '#57c8ff', size: 3.4, grav: 0, shape: 'dot' });
        }
        if (rng() < dt * 26) G.skids.push({ x: k.x - fx * 16, y: k.y - fy * 16, ang: k.angle, life: 5 });
      }
    }
    const steerRate = (k.drifting ? 3.1 : 2.2) * clamp(Math.abs(vf) / 190, 0, 1.12);
    k.angle += input.steer * steerRate * dt * (vf < 0 ? -1 : 1);
    let maxSpeed = input.maxSpeed || 435;
    if (k.starT > 0) maxSpeed = Math.max(maxSpeed, 545);
    if (k.boostT > 0) maxSpeed = Math.max(maxSpeed, 592);
    if (k.offroad && k.starT <= 0) maxSpeed = Math.min(maxSpeed, k.boostT > 0 ? 385 : 215);
    const accel = k.boostT > 0 || k.starT > 0 ? 560 : 355;
    if (input.throttle > 0) vf += accel * input.throttle * dt * Math.max(0, 1 - vf / (maxSpeed * 1.12));
    else if (input.throttle < 0) vf += (vf > 30 ? -620 : -260) * dt;
    else vf *= Math.exp(-0.55 * dt);
    if (vf > maxSpeed) vf = Math.max(maxSpeed, vf - 420 * dt);
    vf = Math.max(vf, -150);
    if (k.offroad && Math.abs(vf) > 120 && rng() < dt * 18) smoke(k.x, k.y, 'rgba(150,190,110,');
  }
  const grip = k.drifting ? 2.1 : 8.5;
  vr *= Math.exp(-grip * dt);
  const nfx = Math.cos(k.angle), nfy = Math.sin(k.angle);
  k.vx = nfx * vf - nfy * vr;
  k.vy = nfy * vf + nfx * vr;
  k.x += k.vx * dt; k.y += k.vy * dt;
  k.x = clamp(k.x, 60, WORLD.w - 60); k.y = clamp(k.y, 60, WORLD.h - 60);
  k.speed = vf;
  k.boostT = Math.max(0, k.boostT - dt);
  k.shieldT = Math.max(0, k.shieldT - dt);
  k.starT = Math.max(0, k.starT - dt);
  k.padCd = Math.max(0, k.padCd - dt);

  // Progress along the spline (unwrapped), which drives laps and places.
  const now = track.nearest(k.x, k.y, k.idx);
  const n = track.pts.length;
  let dIdx = now.idx - k.idx;
  if (dIdx > n / 2) dIdx -= n; else if (dIdx < -n / 2) dIdx += n;
  k.prog += dIdx * (track.length / n);
  k.idx = now.idx;
}

function updatePositions() {
  const sorted = [...G.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.prog - a.prog;
  });
  sorted.forEach((k, i) => { k.place = i + 1; });
  return sorted;
}

function checkPickups(k) {
  if (G.mode !== 'race') return;
  for (const box of G.boxes) {
    if (!box.active) continue;
    if ((k.x - box.x) ** 2 + (k.y - box.y) ** 2 < 36 * 36) {
      box.active = false; box.respawn = 6;
      if (!k.item) {
        k.item = rollItem(k);
        k.itemUseAt = G.raceTime + 0.8 + rng() * 2.6;
        burst(box.x, box.y, '#ffd23f', 12, 130);
        if (k.isPlayer) { sound.pickup(); floater(k, ITEMS[k.item].name.toUpperCase() + '!', '#ffd23f'); }
      }
    }
  }
  for (const pad of G.pads) {
    if (k.padCd <= 0 && (k.x - pad.x) ** 2 + (k.y - pad.y) ** 2 < 52 * 52) {
      k.boostT = Math.max(k.boostT, 1.05); k.padCd = 2.5;
      burst(pad.x, pad.y, '#57c8ff', 12, 140);
      if (k.isPlayer) { sound.boost(); floater(k, 'BOOST PAD!', '#57c8ff'); }
    }
  }
  for (const coin of G.coins) {
    if (!coin.active) continue;
    if ((k.x - coin.x) ** 2 + (k.y - coin.y) ** 2 < 32 * 32) {
      coin.active = false; coin.respawn = 24; k.coins++;
      if (k.isPlayer) { sound.coin(); burst(coin.x, coin.y, '#ffd23f', 7, 90); }
    }
  }
  for (let i = G.peels.length - 1; i >= 0; i--) {
    const peel = G.peels[i];
    if (peel.owner === k.id && peel.age < 1.6) continue;
    if ((k.x - peel.x) ** 2 + (k.y - peel.y) ** 2 < 30 * 30) {
      if (hitPeel(k, peel)) G.peels.splice(i, 1);
    }
  }
}

function collideKarts() {
  for (let i = 0; i < G.karts.length; i++) for (let j = i + 1; j < G.karts.length; j++) {
    const a = G.karts[i], b = G.karts[j];
    const dx = b.x - a.x, dy = b.y - a.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 46 * 46 || d2 < 0.01) continue;
    const d = Math.sqrt(d2), push = (46 - d) / 2, ux = dx / d, uy = dy / d;
    const aStar = a.starT > 0, bStar = b.starT > 0;
    if (aStar && !bStar && b.spinT <= 0) { b.spinT = 0.95; burst(b.x, b.y, '#ffd23f', 14, 150); if (b.isPlayer) sound.spin(); }
    if (bStar && !aStar && a.spinT <= 0) { a.spinT = 0.95; burst(a.x, a.y, '#ffd23f', 14, 150); if (a.isPlayer) sound.spin(); }
    a.x -= ux * push; a.y -= uy * push; b.x += ux * push; b.y += uy * push;
    const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
    if (rel < 0) {
      a.vx += ux * rel * 0.3; a.vy += uy * rel * 0.3;
      b.vx -= ux * rel * 0.3; b.vy -= uy * rel * 0.3;
      if ((a.isPlayer || b.isPlayer) && G.bumpCd <= 0 && rel < -70) { sound.bump(); G.bumpCd = 0.35; }
    }
  }
}

function finishRace() {
  const sorted = updatePositions();
  G.results = sorted.map((k, i) => ({
    kart: k, place: i + 1,
    time: k.finished ? k.finishTime : G.raceTime + Math.max(0, (LAPS * track.length - k.prog)) / 330,
    estimated: !k.finished,
  }));
  G.mode = 'finish';
  sound.setEngine(false, 0, false);
  if (player().place <= 3) { sound.fanfare(); confetti(); G.confettiDone = true; }
  else sound.lap();
  const ft = G.raceTime;
  if (!G.bestFinish || ft < G.bestFinish) { G.bestFinish = ft; saveBest('ttkc-best-finish', ft); }
}

function stepRace(dt) {
  if (G.mode === 'countdown') {
    G.countdown -= dt;
    const shown = Math.ceil(G.countdown - 0.7);
    if (shown !== G.countShown && shown >= 0 && shown <= 3) {
      G.countShown = shown; sound.count(shown === 0);
      if (shown === 0) {
        G.mode = 'race'; G.raceTime = 0; G.lapStart = 0; G.hintT = 9;
        const inp = playerInput();
        if (inp.throttle > 0) { player().boostT = 0.85; floater(player(), 'LAUNCH BOOST!', '#ffd23f'); }
        G.banner = 'GO!'; G.bannerT = 0.9;
      }
    }
    // Revving on the grid: smoke, no movement.
    if (playerInput().throttle > 0 && rng() < dt * 26) smoke(player().x - Math.cos(player().angle) * 24, player().y - Math.sin(player().angle) * 24);
    return;
  }
  if (G.mode !== 'race' && G.mode !== 'title') return;
  if (G.mode === 'race') G.raceTime += dt;
  for (const k of G.karts) {
    const input = (k.isPlayer && !G.autopilot && G.mode === 'race') ? playerInput() : aiInput(k, dt);
    stepKart(k, input, dt);
    checkPickups(k);
  }
  collideKarts();
  for (const peel of G.peels) peel.age += dt;
  for (const box of G.boxes) if (!box.active) { box.respawn -= dt; if (box.respawn <= 0) box.active = true; }
  for (const coin of G.coins) if (!coin.active) { coin.respawn -= dt; if (coin.respawn <= 0) coin.active = true; }
  updatePositions();
  if (G.mode !== 'race') return;

  const p = player();
  G.position = p.place;
  if (G.position !== G.lastPosition && G.raceTime > 2) {
    floater(p, ordinal(G.position).toUpperCase() + '!', G.position < G.lastPosition ? '#7be495' : '#ff9d8a');
    G.lastPosition = G.position;
  }
  for (const k of G.karts) {
    const lapNow = clamp(Math.floor(Math.max(0, k.prog) / track.length) + 1, 1, LAPS);
    if (lapNow > k.lap) {
      k.lap = lapNow;
      if (k.isPlayer) {
        const lapTime = G.raceTime - G.lapStart;
        G.lapTimes.push(lapTime); G.lapStart = G.raceTime;
        if (!G.bestLap || lapTime < G.bestLap) { G.bestLap = lapTime; saveBest('ttkc-best-lap', lapTime); }
        G.banner = lapNow === LAPS ? 'FINAL LAP!' : `LAP ${lapNow} / ${LAPS}`;
        G.bannerT = 1.7; sound.lap();
        floater(p, `LAP TIME ${fmtTime(lapTime)}`, '#ffffff');
      }
    }
    if (!k.finished && k.prog >= LAPS * track.length) {
      k.finished = true; k.finishTime = G.raceTime;
      G.finishOrder.push(k.id);
      if (k.isPlayer) { updatePositions(); finishRace(); return; }
      floater(k, `${k.racer.name} FINISHED`, '#ffffff');
    }
  }
}

// ---- Drawing helpers --------------------------------------------------------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function panel(x, y, w, h, r = 14, fill = 'rgba(13,38,52,.82)') {
  ctx.fillStyle = 'rgba(0,0,0,.28)'; rr(x + 3, y + 5, w, h, r); ctx.fill();
  ctx.fillStyle = fill; rr(x, y, w, h, r); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = 1.6; rr(x, y, w, h, r); ctx.stroke();
}
function text(str, x, y, size, color = '#fff', align = 'left', weight = 800) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function button(id, x, y, w, h, label, opts = {}) {
  const hover = G.pointer.x >= x && G.pointer.x <= x + w && G.pointer.y >= y && G.pointer.y <= y + h;
  const fill = opts.selected ? '#f2b134' : opts.primary ? (hover ? '#f0523f' : '#e63b2e') : (hover ? 'rgba(38,84,108,.95)' : 'rgba(19,54,72,.92)');
  ctx.fillStyle = 'rgba(0,0,0,.3)'; rr(x + 2, y + 4, w, h, 12); ctx.fill();
  ctx.fillStyle = fill; rr(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = opts.selected ? '#fff3d6' : 'rgba(255,255,255,.4)'; ctx.lineWidth = 2; rr(x, y, w, h, 12); ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, opts.size || 19, opts.selected ? '#173a4d' : '#fff', 'center', 900);
  if (opts.sub) text(opts.sub, x + w / 2, y + h / 2 + 19, 12.5, opts.selected ? '#5a4632' : 'rgba(255,255,255,.75)', 'center', 700);
  G.buttons.push({ id, x, y, w, h });
  return hover;
}
function checkerStrip(x, y, w, h, cell = 14) {
  for (let cx = 0; cx < w / cell; cx++) for (let cy = 0; cy < h / cell; cy++) {
    ctx.fillStyle = (cx + cy) % 2 ? '#16181c' : '#f8f8f4';
    ctx.fillRect(x + cx * cell, y + cy * cell, Math.min(cell, w - cx * cell), Math.min(cell, h - cy * cell));
  }
}

function drawBoostPad(pad) {
  ctx.save(); ctx.translate(pad.x, pad.y); ctx.rotate(pad.ang);
  ctx.fillStyle = 'rgba(20,90,140,.85)'; rr(-34, -30, 68, 60, 10); ctx.fill();
  ctx.strokeStyle = '#9be7ff'; ctx.lineWidth = 3; rr(-34, -30, 68, 60, 10); ctx.stroke();
  const pulse = 0.65 + Math.sin(G.time * 6) * 0.3;
  ctx.fillStyle = `rgba(140,230,255,${pulse})`;
  for (let i = 0; i < 3; i++) {
    const x = -20 + i * 19;
    ctx.beginPath(); ctx.moveTo(x + 13, 0); ctx.lineTo(x - 6, -19); ctx.lineTo(x + 1, 0); ctx.lineTo(x - 6, 19); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawWorldObjects() {
  for (const s of G.skids) {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.ang);
    ctx.fillStyle = `rgba(15,15,18,${clamp(s.life / 5, 0, 1) * 0.4})`;
    ctx.fillRect(-9, -17, 18, 6); ctx.fillRect(-9, 11, 18, 6);
    ctx.restore();
  }
  for (const pad of G.pads) drawBoostPad(pad);
  G.coins.forEach((c, i) => { if (c.active) drawCoin(ctx, c.x, c.y, G.time, i); });
  G.boxes.forEach((b, i) => { if (b.active) drawItemBox(ctx, b.x, b.y, G.time, i); });
  for (const peel of G.peels) drawPeel(ctx, peel.x, peel.y, peel.rot);
  drawParticles(false);
  const sorted = [...G.karts].sort((a, b) => a.y - b.y);
  for (const k of sorted) drawKart(ctx, k, G.time, 1);
  for (const f of G.floaters) {
    ctx.save();
    ctx.globalAlpha = clamp(f.life / 0.5, 0, 1);
    ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(10,30,42,.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }
}

function drawParticles(screenSpace) {
  for (const p of G.particles) {
    if (!!p.screen !== screenSpace) continue;
    const a = clamp(p.life / p.maxLife, 0, 1);
    ctx.save(); ctx.translate(p.x, p.y);
    if (p.shape === 'smoke') {
      ctx.fillStyle = p.color + (a * 0.4) + ')';
      ctx.beginPath(); ctx.arc(0, 0, p.size * (1.7 - a * 0.7), 0, 7); ctx.fill();
    } else if (p.shape === 'confetti') {
      ctx.rotate(p.rot); ctx.globalAlpha = Math.min(1, a * 2);
      ctx.fillStyle = p.color; ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.globalAlpha = a; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(0, 0, p.size * a + 0.6, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---- HUD --------------------------------------------------------------------
function drawMinimap(x, y, w, h) {
  panel(x, y, w, h, 14, 'rgba(13,38,52,.78)');
  text('CORAL COVE', x + w / 2, y + 15, 11.5, 'rgba(255,255,255,.75)', 'center', 900);
  const sx = (w - 26) / WORLD.w, sy = (h - 40) / WORLD.h;
  const s = Math.min(sx, sy);
  const ox = x + (w - WORLD.w * s) / 2, oy = y + 28 + (h - 36 - WORLD.h * s) / 2;
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const px = ox + p.x * s, py = oy + p.y * s;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 7; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#31566b'; ctx.lineWidth = 4.4; ctx.stroke();
  const start = track.at(0, 0);
  ctx.fillStyle = '#ffd23f';
  ctx.fillRect(ox + start.x * s - 2.4, oy + start.y * s - 6, 4.8, 12);
  for (const k of G.karts) {
    if (k.isPlayer) continue;
    ctx.fillStyle = k.racer.body;
    ctx.beginPath(); ctx.arc(ox + k.x * s, oy + k.y * s, 4.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  const p = player();
  const pulse = 6.4 + Math.sin(G.time * 6) * 1.4;
  ctx.fillStyle = '#e63b2e';
  ctx.beginPath(); ctx.arc(ox + p.x * s, oy + p.y * s, pulse, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.4; ctx.stroke();
  text('YOU', ox + p.x * s, oy + p.y * s - 15, 10, '#fff', 'center', 900);
}

function drawHUD() {
  const p = player();
  // Position + lap plate (top-left).
  panel(18, 16, 238, 104, 16);
  text(ordinal(G.position), 38, 56, 54, '#ffd23f', 'left', 900);
  text('/ 8', 118, 66, 24, 'rgba(255,255,255,.8)', 'left', 900);
  text(`LAP ${p.lap} / ${LAPS}`, 40, 100, 21, '#fff', 'left', 900);
  text(fmtTime(G.raceTime), 236, 100, 20, '#9be7ff', 'right', 900);
  if (G.bestLap) text(`BEST LAP ${fmtTime(G.bestLap)}`, 236, 40, 12, 'rgba(255,255,255,.7)', 'right', 800);
  // Race order (left, under the plate).
  const sorted = updatePositions();
  panel(18, 132, 172, 8 * 25 + 14, 14, 'rgba(13,38,52,.68)');
  sorted.forEach((k, i) => {
    const y = 132 + 20 + i * 25;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(230,59,46,.85)'; rr(24, y - 11, 160, 22, 7); ctx.fill(); }
    text(`${i + 1}`, 38, y, 14.5, '#ffd23f', 'center', 900);
    ctx.fillStyle = k.racer.body; ctx.beginPath(); ctx.arc(58, y, 6.4, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.3; ctx.stroke();
    text(k.racer.name, 72, y, 14.5, '#fff', 'left', 900);
    if (k.finished) text('FIN', 178, y, 11, '#7be495', 'right', 900);
    else if (k.item) drawItemIcon(ctx, k.item, 170, y, 8.5, G.time);
  });
  drawMinimap(W - 252, 16, 234, 176);
  // Icon buttons under the minimap.
  button('pause', W - 252, 202, 72, 38, '❚❚', { size: 16 });
  button('help', W - 172, 202, 72, 38, '? HELP', { size: 14 });
  button('mute', W - 92, 202, 74, 38, G.muted ? '🔇' : '🔊', { size: 17 });

  // Item slot (bottom-left) + coins.
  panel(18, H - 132, 196, 114, 16);
  text('ITEM', 36, H - 112, 12, 'rgba(255,255,255,.7)', 'left', 900);
  ctx.fillStyle = 'rgba(255,255,255,.1)'; rr(34, H - 100, 72, 72, 12); ctx.fill();
  ctx.strokeStyle = p.item ? '#ffd23f' : 'rgba(255,255,255,.3)'; ctx.lineWidth = 2.4; rr(34, H - 100, 72, 72, 12); ctx.stroke();
  if (p.item) {
    drawItemIcon(ctx, p.item, 70, H - 64, 27, G.time);
    text(ITEMS[p.item].name, 118, H - 82, 16.5, '#ffd23f', 'left', 900);
    text('SPACE to use', 118, H - 58, 13, '#fff', 'left', 800);
  } else {
    text('?', 70, H - 63, 38, 'rgba(255,255,255,.4)', 'center', 900);
    text('Grab a ? box', 118, H - 72, 14.5, 'rgba(255,255,255,.85)', 'left', 800);
  }
  G.buttons.push({ id: 'useItem', x: 18, y: H - 132, w: 196, h: 114 });
  drawCoin(ctx, 44, H - 158, G.time, 2);
  text(`× ${p.coins}`, 66, H - 160, 19, '#ffd23f', 'left', 900);
  if (p.shieldT > 0) text(`🫧 shield ${Math.ceil(p.shieldT)}s`, 120, H - 160, 14, '#9be7ff', 'left', 800);
  if (p.starT > 0) text(`★ STAR ${Math.ceil(p.starT)}s`, 120, H - 160, 15, '#ffd23f', 'left', 900);

  // Speedometer (bottom-right).
  const cx = W - 128, cy = H - 104, r = 84;
  panel(W - 238, H - 216, 220, 198, 18, 'rgba(13,38,52,.78)');
  const kmh = Math.round(Math.abs(p.speed || 0) * 0.34);
  const frac = clamp(Math.abs(p.speed || 0) / 600, 0, 1);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 15;
  ctx.beginPath(); ctx.arc(cx, cy, r - 14, Math.PI * 0.78, Math.PI * 2.22); ctx.stroke();
  ctx.strokeStyle = p.boostT > 0 ? '#ff9f2e' : '#37c8d9';
  ctx.beginPath(); ctx.arc(cx, cy, r - 14, Math.PI * 0.78, Math.PI * (0.78 + 1.44 * frac)); ctx.stroke();
  for (let i = 0; i <= 6; i++) {
    const a = Math.PI * (0.78 + i * 0.24);
    text(String(i * 40), cx + Math.cos(a) * (r - 36), cy + Math.sin(a) * (r - 36), 11.5, 'rgba(255,255,255,.75)', 'center', 800);
  }
  text(String(kmh), cx, cy + 6, 46, '#fff', 'center', 900);
  text('km/h', cx, cy + 38, 14, 'rgba(255,255,255,.75)', 'center', 800);
  if (p.boostT > 0) text('BOOST!', cx, H - 198, 16, '#ff9f2e', 'center', 900);
  // Drift charge bar.
  text('DRIFT', W - 218, H - 40, 11.5, 'rgba(255,255,255,.7)', 'left', 900);
  ctx.fillStyle = 'rgba(255,255,255,.16)'; rr(W - 168, H - 47, 132, 13, 6); ctx.fill();
  const charge = clamp(p.driftCharge / 1.2, 0, 1);
  if (charge > 0) {
    ctx.fillStyle = p.driftCharge > 1.1 ? '#ff9f2e' : p.driftCharge > 0.5 ? '#57c8ff' : '#9be7ff';
    rr(W - 168, H - 47, 132 * charge, 13, 6); ctx.fill();
  }
  text(p.driftCharge > 0.5 ? 'RELEASE!' : 'SHIFT + steer', W - 102, H - 24, 11.5, p.driftCharge > 0.5 ? '#ffd23f' : 'rgba(255,255,255,.55)', 'center', 800);

  if (G.hintT > 0 && G.mode === 'race') {
    ctx.save(); ctx.globalAlpha = clamp(G.hintT / 1.5, 0, 1);
    panel(W / 2 - 330, H - 58, 660, 42, 12, 'rgba(13,38,52,.72)');
    text('↑ drive · ←→ steer · SHIFT drift · SPACE item · P pause · H help · M mute', W / 2, H - 36, 16, '#fff', 'center', 800);
    ctx.restore();
  }
  if (p.wrongWay && G.mode === 'race') {
    const blink = Math.sin(G.time * 9) > -0.2;
    if (blink) {
      panel(W / 2 - 170, 128, 340, 58, 14, 'rgba(160,30,20,.9)');
      text('⚠ WRONG WAY!', W / 2, 158, 30, '#fff', 'center', 900);
    }
  }
  if (G.bannerT > 0) {
    ctx.save();
    const pop = 1 + Math.max(0, G.bannerT - 1.35) * 0.55;
    ctx.translate(W / 2, 104); ctx.scale(pop, pop);
    ctx.font = '900 58px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(10,30,42,.88)';
    ctx.strokeText(G.banner, 0, 0);
    ctx.fillStyle = '#ffd23f'; ctx.fillText(G.banner, 0, 0);
    ctx.restore();
  }
  if (p.offroad && G.mode === 'race' && Math.abs(p.speed || 0) > 60) {
    text('OFF TRACK — grass is slow!', W / 2, 196, 17, '#cdeac0', 'center', 900);
  }
}

function drawCountdown() {
  drawHUD();
  const n = Math.ceil(G.countdown - 0.7);
  // Start lights.
  panel(W / 2 - 150, 42, 300, 86, 18, 'rgba(10,26,36,.9)');
  for (let i = 0; i < 3; i++) {
    const lit = n <= 3 - i && n >= 1;
    const go = n <= 0;
    ctx.fillStyle = go ? '#37d67a' : lit ? '#e63b2e' : 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.arc(W / 2 - 78 + i * 78, 85, 29, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.arc(W / 2 - 88 + i * 78, 74, 8, 0, 7); ctx.fill();
  }
  const label = n >= 1 ? String(n) : 'GO!';
  ctx.save(); ctx.translate(W / 2, 252);
  const frac = (G.countdown - 0.7) % 1;
  const pop = 1 + Math.max(0, frac - 0.72) * 1.5;
  ctx.scale(pop, pop);
  ctx.font = '900 118px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 16; ctx.strokeStyle = 'rgba(10,30,42,.9)';
  ctx.strokeText(label, 0, 0);
  ctx.fillStyle = n <= 0 ? '#37d67a' : '#ffd23f'; ctx.fillText(label, 0, 0);
  ctx.restore();
  panel(W / 2 - 300, H - 66, 600, 46, 12, 'rgba(13,38,52,.78)');
  text('Hold ↑ for a launch boost at GO! · 3 laps · first across the line wins', W / 2, H - 42, 17, '#fff', 'center', 800);
}

// ---- Screens ----------------------------------------------------------------
function drawTitle() {
  // Dim the demo race behind a big logo panel.
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, 'rgba(8,32,46,.88)'); grad.addColorStop(0.58, 'rgba(8,32,46,.55)');
  grad.addColorStop(1, 'rgba(8,32,46,.08)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  checkerStrip(0, 0, W, 26, 26); checkerStrip(0, H - 26, W, 26, 26);
  ctx.save(); ctx.translate(64, 118); ctx.rotate(-0.035);
  text('TURBO TIDES', 0, 0, 84, '#ffd23f', 'left', 900);
  text('KART CLUB', 2, 78, 84, '#fff', 'left', 900);
  ctx.restore();
  text('🏝  CORAL COVE CIRCUIT · 8 RACERS · 3 LAPS', 68, 252, 20, '#9be7ff', 'left', 900);
  text('Drift the hairpins, grab a ? box, and beat seven rivals home.', 68, 284, 18.5, 'rgba(255,255,255,.92)', 'left', 700);
  // Difficulty picker.
  text('DIFFICULTY', 68, 332, 13, 'rgba(255,255,255,.7)', 'left', 900);
  DIFFS.forEach((d, i) => {
    button('diff:' + i, 68 + i * 168, 350, 156, 58, d.name, { selected: G.difficulty === i, sub: d.desc, size: 20 });
  });
  button('start', 68, 434, 330, 74, '🏁  START RACE', { primary: true, size: 27 });
  button('help', 416, 434, 156, 74, 'HOW TO PLAY', { size: 16 });
  if (G.bestFinish) text(`Best finish ${fmtTime(G.bestFinish)}${G.bestLap ? ' · best lap ' + fmtTime(G.bestLap) : ''}`, 68, 540, 16, '#ffd23f', 'left', 800);
  text('↑/W drive · ↓/S brake · ←→/AD steer · SHIFT drift · SPACE item', 68, 578, 16.5, '#fff', 'left', 800);
  text('P pause · H help · M mute · R restart · or hold the mouse to drive', 68, 606, 16.5, 'rgba(255,255,255,.8)', 'left', 700);
  // Item legend card (bottom-right, over the demo).
  panel(W - 392, H - 196, 356, 150, 16, 'rgba(13,38,52,.85)');
  text('ITEM BOXES', W - 214, H - 172, 13, 'rgba(255,255,255,.7)', 'center', 900);
  const keys = Object.keys(ITEMS);
  keys.forEach((key, i) => {
    const x = W - 356 + (i % 2) * 178, y = H - 128 + Math.floor(i / 2) * 52;
    drawItemIcon(ctx, key, x, y, 19, G.time);
    text(ITEMS[key].name, x + 28, y - 8, 14.5, '#fff', 'left', 900);
    text(ITEMS[key].desc, x + 28, y + 12, 11.5, 'rgba(255,255,255,.7)', 'left', 700);
  });
  // Rival roster strip.
  panel(W - 392, 56, 356, 118, 16, 'rgba(13,38,52,.8)');
  text('TODAY’S GRID', W - 214, 80, 13, 'rgba(255,255,255,.7)', 'center', 900);
  RACERS.forEach((r, i) => {
    const x = W - 368 + (i % 4) * 84, y = 118 + Math.floor(i / 4) * 38;
    ctx.fillStyle = r.body; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    text(r.name, x + 15, y, 12, i === 0 ? '#ffd23f' : '#fff', 'left', 900);
  });
}

function drawPause() {
  ctx.fillStyle = 'rgba(6,24,34,.62)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 230, 168, 460, 384, 22, 'rgba(13,38,52,.94)');
  text('❚❚ PAUSED', W / 2, 224, 42, '#ffd23f', 'center', 900);
  text(`Lap ${player().lap} / ${LAPS} · ${ordinal(G.position)} of 8 · ${fmtTime(G.raceTime)}`, W / 2, 268, 18, 'rgba(255,255,255,.85)', 'center', 800);
  button('resume', W / 2 - 150, 300, 300, 58, '▶  RESUME', { primary: true, size: 21 });
  button('restart', W / 2 - 150, 372, 300, 54, '↻  RESTART RACE', { size: 19 });
  button('help', W / 2 - 150, 440, 144, 54, '? HELP', { size: 17 });
  button('title', W / 2 + 6, 440, 144, 54, 'TITLE', { size: 17 });
}

function drawHelp() {
  ctx.fillStyle = 'rgba(6,24,34,.66)'; ctx.fillRect(0, 0, W, H);
  panel(W / 2 - 430, 64, 860, 592, 22, 'rgba(13,38,52,.95)');
  text('HOW TO RACE', W / 2, 112, 40, '#ffd23f', 'center', 900);
  const rows = [
    ['↑ / W', 'Accelerate (hold at GO! for a launch boost)'],
    ['↓ / S', 'Brake, then reverse'],
    ['← → / A D', 'Steer — or hold the mouse and lean it left/right'],
    ['SHIFT + steer', 'Drift: charge the bar, release for a boost'],
    ['SPACE / E', 'Use your item (or click the item slot)'],
    ['P / Esc · H · M · R', 'Pause · help · mute · restart'],
  ];
  rows.forEach(([key, desc], i) => {
    const y = 162 + i * 40;
    ctx.fillStyle = 'rgba(255,255,255,.12)'; rr(W / 2 - 388, y - 16, 212, 32, 8); ctx.fill();
    text(key, W / 2 - 282, y + 1, 16.5, '#ffd23f', 'center', 900);
    text(desc, W / 2 - 156, y + 1, 17.5, '#fff', 'left', 700);
  });
  text('ITEMS — drive through a golden ? box', W / 2 - 388, 420, 14, 'rgba(255,255,255,.7)', 'left', 900);
  Object.keys(ITEMS).forEach((key, i) => {
    const x = W / 2 - 360 + (i % 2) * 410, y = 462 + Math.floor(i / 2) * 58;
    drawItemIcon(ctx, key, x, y, 21, G.time);
    text(ITEMS[key].name, x + 34, y - 9, 17, '#fff', 'left', 900);
    text(ITEMS[key].desc, x + 34, y + 13, 13.5, 'rgba(255,255,255,.72)', 'left', 700);
  });
  text('Blue chevron pads boost you. Grass is slow. Three laps — first home wins the Coral Cup.', W / 2, 590, 16.5, '#9be7ff', 'center', 800);
  button('closeHelp', W / 2 - 110, 606, 220, 40, 'BACK TO RACE', { primary: true, size: 16 });
}

function drawFinish() {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(8,32,46,.72)'); grad.addColorStop(1, 'rgba(8,32,46,.88)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  checkerStrip(0, 0, W, 24, 24);
  const p = player();
  const won = p.place === 1;
  text(won ? '🏆 CORAL CUP CHAMPION!' : `FINISHED ${ordinal(p.place).toUpperCase()}`, W / 2, 66, 50, won ? '#ffd23f' : '#fff', 'center', 900);
  text(`Coral Cove Circuit · ${DIFFS[G.difficulty].name} · your time ${fmtTime(G.raceTime)} · ${p.coins} coins${G.bestLap ? ' · best lap ' + fmtTime(G.bestLap) : ''}`,
    W / 2, 106, 18, '#9be7ff', 'center', 800);
  // Podium: 2nd, 1st, 3rd blocks with karts on top.
  const results = G.results || updatePositions().map((k, i) => ({ kart: k, place: i + 1, time: G.raceTime, estimated: false }));
  const blocks = [
    { r: results[1], x: W / 2 - 262, h: 104, label: '2' },
    { r: results[0], x: W / 2 - 92, h: 156, label: '1' },
    { r: results[2], x: W / 2 + 78, h: 72, label: '3' },
  ];
  const baseY = 468;
  for (const b of blocks) {
    if (!b.r) continue;
    const k = b.r.kart;
    const bob = Math.sin(G.time * 4 + k.id * 2) * (b.label === '1' ? 5 : 2.5);
    const ghost = { ...k, x: b.x + 92, y: baseY - b.h - 42 + bob, angle: -0.32, tag: null, boostT: 0, spinT: 0 };
    drawKart(ctx, ghost, G.time, 1.55);
    text(k.racer.name, b.x + 92, baseY - b.h - 104 + bob, 21, k.isPlayer ? '#ffd23f' : '#fff', 'center', 900);
    ctx.fillStyle = b.label === '1' ? '#f2b134' : b.label === '2' ? '#c9d4da' : '#d08a4e';
    rr(b.x, baseY - b.h, 184, b.h, 10); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(b.x, baseY - b.h, 184, 16, 8); ctx.fill();
    text(b.label, b.x + 92, baseY - b.h / 2 + 4, 62, 'rgba(23,58,77,.85)', 'center', 900);
    if (b.label === '1') {
      ctx.fillStyle = '#ffd23f'; star(ctx, b.x + 92, baseY - b.h - 148 + bob, 26, Math.sin(G.time * 2) * 0.2);
      ctx.strokeStyle = '#d99a16'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(b.x + 92, baseY - b.h - 148 + bob, 10, 0, 7); ctx.stroke();
    }
  }
  // Full results table (right side on wide layout, below podium centre).
  panel(42, 140, 302, 8 * 34 + 52, 16, 'rgba(13,38,52,.9)');
  text('RESULTS', 193, 168, 15, 'rgba(255,255,255,.7)', 'center', 900);
  results.forEach((r, i) => {
    const y = 202 + i * 34, k = r.kart;
    if (k.isPlayer) { ctx.fillStyle = 'rgba(230,59,46,.88)'; rr(54, y - 15, 278, 30, 8); ctx.fill(); }
    text(ordinal(i + 1), 84, y, 16, '#ffd23f', 'center', 900);
    ctx.fillStyle = k.racer.body; ctx.beginPath(); ctx.arc(118, y, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    text(k.racer.name, 136, y, 16.5, '#fff', 'left', 900);
    text((r.estimated ? '~' : '') + fmtTime(r.time), 324, y, 15.5, 'rgba(255,255,255,.9)', 'right', 800);
  });
  // Lap splits card (right).
  panel(W - 344, 140, 302, 196, 16, 'rgba(13,38,52,.9)');
  text('YOUR RACE', W - 193, 168, 15, 'rgba(255,255,255,.7)', 'center', 900);
  const splits = [...G.lapTimes];
  if (splits.length < LAPS) splits.push(G.raceTime - splits.reduce((a, b) => a + b, 0));
  splits.slice(0, LAPS).forEach((t, i) => {
    text(`Lap ${i + 1}`, W - 316, 206 + i * 36, 17, 'rgba(255,255,255,.85)', 'left', 800);
    text(fmtTime(t), W - 72, 206 + i * 36, 17, '#fff', 'right', 900);
  });
  text(`Coins ${p.coins} · ${DIFFS[G.difficulty].name}`, W - 316, 318, 16, '#ffd23f', 'left', 800);
  button('again', W / 2 - 330, 548, 316, 66, '🏁  RACE AGAIN', { primary: true, size: 23 });
  button('title', W / 2 + 14, 548, 316, 66, 'TITLE SCREEN', { size: 21 });
  text(won ? 'The crowd goes wild — defend the cup?' : 'Tip: drift every hairpin and save a Tonic for the last straight.',
    W / 2, 650, 17, 'rgba(255,255,255,.9)', 'center', 800);
  drawParticles(true);
}

function drawCoverRibbon() {
  // Only for the staged cover screenshot: a poster ribbon over live action.
  checkerStrip(0, 0, W, 22, 22);
  ctx.save(); ctx.translate(W / 2, 66); ctx.rotate(-0.02);
  ctx.font = '900 54px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(10,30,42,.92)';
  ctx.strokeText('TURBO TIDES KART CLUB', 0, 0);
  const g = ctx.createLinearGradient(-420, 0, 420, 0);
  g.addColorStop(0, '#ffd23f'); g.addColorStop(0.55, '#fff3d6'); g.addColorStop(1, '#ffb03a');
  ctx.fillStyle = g; ctx.fillText('TURBO TIDES KART CLUB', 0, 0);
  ctx.restore();
  panel(W / 2 - 330, 100, 660, 38, 12, 'rgba(13,38,52,.82)');
  text('8 RACERS · 3 LAPS · DRIFT · ITEMS · ONE CORAL CUP', W / 2, 120, 17.5, '#9be7ff', 'center', 900);
}

// ---- Camera, loop, input ----------------------------------------------------
function toTitle() {
  resetRace(false);
  G.karts.forEach((k, i) => placeKart(k, i * 130 + (i % 3) * 40, (i % 2 ? 26 : -26), 360));
  G.mode = 'title'; G.coverArt = false;
  const p = player(); G.cam.x = p.x; G.cam.y = p.y; G.cam.zoom = 0.8;
}

function updateCamera(dt) {
  if (G.shotFreeze) return;
  const p = player();
  let tx = p.x + p.vx * 0.36, ty = p.y + p.vy * 0.36, tz = 0.97;
  if (G.mode === 'title') { tz = 0.8; }
  else if (G.mode === 'countdown') { tx = p.x + 150; ty = p.y - 10; tz = 0.92; }
  else if (G.mode === 'finish') { tx = WORLD.w / 2; ty = WORLD.h / 2; tz = 0.5; }
  else if (G.mode === 'race') tz = p.boostT > 0 ? 0.86 : 0.97 - clamp(Math.abs(p.speed || 0) / 600, 0, 1) * 0.07;
  const f = 1 - Math.exp(-(G.mode === 'finish' ? 1.6 : 4.2) * dt);
  G.cam.x = lerp(G.cam.x, tx, f); G.cam.y = lerp(G.cam.y, ty, f);
  G.cam.zoom = lerp(G.cam.zoom, tz, 1 - Math.exp(-2.4 * dt));
}

function updateFx(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const p = G.particles[i];
    p.life -= dt;
    if (p.life <= 0) { G.particles.splice(i, 1); continue; }
    p.vy += (p.grav || 0) * dt;
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.shape === 'confetti') { p.rot += p.vr * dt; p.x += Math.sin(G.time * 3 + p.rot) * 26 * dt; }
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i]; f.life -= dt; f.y -= 34 * dt;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
  for (let i = G.skids.length - 1; i >= 0; i--) {
    G.skids[i].life -= dt;
    if (G.skids[i].life <= 0) G.skids.splice(i, 1);
  }
  G.bannerT = Math.max(0, G.bannerT - dt);
  G.hintT = Math.max(0, G.hintT - dt);
  G.bumpCd = Math.max(0, G.bumpCd - dt);
  if (G.mode === 'finish' && G.confettiDone && rng() < dt * 1.6) confetti();
}

function render() {
  G.buttons = [];
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#155e86'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2); ctx.scale(G.cam.zoom, G.cam.zoom); ctx.translate(-G.cam.x, -G.cam.y);
  drawWorld(ctx, track, G.cam, G.time);
  drawWorldObjects();
  ctx.restore();
  // Soft vignette + boost speed lines.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,20,30,.34)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  const p = player();
  if (G.mode === 'race' && p && p.boostT > 0) {
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.sin(G.time * 7 + i) * 0.08;
      const r1 = 430 + ((G.time * 900 + i * 137) % 190);
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1 * 0.62);
      ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 74), H / 2 + Math.sin(a) * (r1 + 74) * 0.62);
      ctx.stroke();
    }
  }
  if (G.mode === 'title') drawTitle();
  else if (G.mode === 'countdown') drawCountdown();
  else if (G.mode === 'race') drawHUD();
  else if (G.mode === 'pause') { drawHUD(); drawPause(); }
  else if (G.mode === 'help') { if (G.prevMode === 'race' || G.prevMode === 'pause') drawHUD(); drawHelp(); }
  else if (G.mode === 'finish') drawFinish();
  if (G.coverArt) drawCoverRibbon();
  const hover = G.buttons.some((b) => G.pointer.x >= b.x && G.pointer.x <= b.x + b.w && G.pointer.y >= b.y && G.pointer.y <= b.y + b.h);
  canvas.style.cursor = hover ? 'pointer' : 'default';
}

function doAction(id) {
  sound.ensure();
  if (id === 'start' || id === 'again' || id === 'restart') { sound.click(); startCountdown(); }
  else if (id.startsWith('diff:')) { G.difficulty = Number(id.slice(5)); sound.click(); }
  else if (id === 'help') { G.prevMode = G.mode === 'help' ? G.prevMode : G.mode; G.mode = 'help'; sound.click(); }
  else if (id === 'closeHelp') { G.mode = G.prevMode === 'help' ? 'title' : G.prevMode; sound.click(); }
  else if (id === 'pause') { if (G.mode === 'race' || G.mode === 'countdown') { G.prevMode = G.mode; G.mode = 'pause'; } sound.click(); }
  else if (id === 'resume') { G.mode = G.prevMode === 'countdown' ? 'countdown' : 'race'; sound.click(); }
  else if (id === 'title') { sound.setEngine(false, 0, false); toTitle(); sound.click(); }
  else if (id === 'mute') { G.muted = sound.toggleMute(); }
  else if (id === 'useItem') { if (G.mode === 'race') useItem(player()); }
}

function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width * W, y: (e.clientY - rect.top) / rect.height * H };
}
canvas.addEventListener('pointermove', (e) => { const p = pointerPos(e); G.pointer.x = p.x; G.pointer.y = p.y; });
canvas.addEventListener('pointerdown', (e) => {
  const p = pointerPos(e); G.pointer.x = p.x; G.pointer.y = p.y;
  sound.ensure();
  const hit = [...G.buttons].reverse().find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
  if (hit) { doAction(hit.id); return; }
  G.pointer.down = true;
});
window.addEventListener('pointerup', () => { G.pointer.down = false; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  G.keys.add(e.code); sound.ensure();
  if (e.code === 'Space' || e.code === 'KeyE') {
    if (G.mode === 'race') useItem(player());
    else if (G.mode === 'title') startCountdown();
    else if (G.mode === 'finish') startCountdown();
  } else if (e.code === 'Enter') {
    if (G.mode === 'title' || G.mode === 'finish') startCountdown();
  } else if (e.code === 'Escape' || e.code === 'KeyP') {
    if (G.mode === 'race' || G.mode === 'countdown') { G.prevMode = G.mode; G.mode = 'pause'; sound.setEngine(false, 0, false); }
    else if (G.mode === 'pause') G.mode = G.prevMode === 'countdown' ? 'countdown' : 'race';
    else if (G.mode === 'help') G.mode = G.prevMode === 'help' ? 'title' : G.prevMode;
  } else if (e.code === 'KeyH') {
    if (G.mode === 'help') G.mode = G.prevMode === 'help' ? 'title' : G.prevMode;
    else { G.prevMode = G.mode; G.mode = 'help'; }
  } else if (e.code === 'KeyM') G.muted = sound.toggleMute();
  else if (e.code === 'KeyR') { if (['race', 'pause', 'finish', 'countdown'].includes(G.mode)) startCountdown(); }
  else if (G.mode === 'title' && ['Digit1', 'Digit2', 'Digit3'].includes(e.code)) G.difficulty = Number(e.code.slice(-1)) - 1;
});
window.addEventListener('keyup', (e) => G.keys.delete(e.code));

function resize() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', resize);
resize();

// ---- Staged screenshots -----------------------------------------------------
function stageShot(name) {
  G.shotFreeze = true;
  resetRace(false);
  const L = track.length;
  if (name === 'grid') {
    G.mode = 'countdown'; G.countdown = 1.72; G.countShown = 2;
    const c = track.at(-60, 0);
    G.cam.x = c.x + 60; G.cam.y = c.y - 16; G.cam.zoom = 0.88;
    player().item = null;
  } else if (name === 'cover' || name === 'race') {
    G.mode = 'race';
    const base = name === 'cover' ? 340 : L * 0.365;
    const lapBase = name === 'cover' ? 0 : L;
    const offsets = name === 'cover' ? [0, 185, -100, -200, -300, -400, -500, 410] : [0, 175, 92, -105, -210, -315, -420, 305];
    const lats = [-16, 24, -34, 30, -28, 8, 22, -6];
    G.karts.forEach((k, i) => {
      placeKart(k, lapBase + base + offsets[i], lats[i], 400 - i * 9);
      k.lap = name === 'cover' ? 1 : 2;
      k.steerVis = name === 'race' ? 0.55 : 0.18;
    });
    const p = player();
    p.boostT = 1.2; p.item = 'tonic'; p.coins = name === 'cover' ? 4 : 7;
    p.speed = 512; p.driftCharge = name === 'race' ? 0.86 : 0;
    G.karts[1].shieldT = 9; G.karts[1].item = 'peel';
    G.karts[2].boostT = 0.8; G.karts[5].item = 'shield';
    if (name === 'race') {
      const peelAt = track.at(base + 205, 14);
      G.peels.push({ x: peelAt.x, y: peelAt.y, rot: 0.7, owner: 1, age: 4 });
      G.banner = 'LAP 2 / 3'; G.bannerT = 1.5;
      G.lapTimes = [24.1]; G.bestLap = 23.8;
    } else G.coverArt = true;
    G.raceTime = name === 'cover' ? 18.4 : 47.2;
    G.hintT = 0;
    for (const k of G.karts) for (let i = 0; i < 7; i++) {
      smoke(k.x - Math.cos(k.angle) * (26 + i * 13), k.y - Math.sin(k.angle) * (26 + i * 13) + (rng() - 0.5) * 16);
      G.particles[G.particles.length - 1].life = 0.65;
    }
    for (let i = 0; i < 16; i++) {
      const s = track.at(base - 30 - i * 17, -16 + Math.sin(i) * 7);
      G.skids.push({ x: s.x, y: s.y, ang: s.ang, life: 5 });
    }
    const c = track.at(base + (name === 'cover' ? 105 : 70), 0);
    G.cam.x = c.x; G.cam.y = c.y; G.cam.zoom = name === 'cover' ? 0.9 : 0.96;
    updatePositions(); G.position = G.lastPosition = p.place;
  } else if (name === 'finish') {
    G.mode = 'finish'; G.raceTime = 73.4; G.lapTimes = [24.8, 24.1]; G.bestLap = 23.9;
    const times = [73.4, 74.6, 75.9, 77.2, 78.8, 80.1, 82.4, 84.9];
    const order = [0, 2, 1, 4, 3, 6, 5, 7];
    order.forEach((kartId, i) => {
      const k = G.karts[kartId];
      placeKart(k, L * LAPS + (8 - i) * 60, (i % 2 ? 24 : -24), 0);
      k.finished = true; k.finishTime = times[i]; k.lap = LAPS;
    });
    player().coins = 9;
    updatePositions(); G.position = 1;
    G.results = order.map((kartId, i) => ({ kart: G.karts[kartId], place: i + 1, time: times[i], estimated: false }));
    G.cam.x = WORLD.w / 2; G.cam.y = WORLD.h / 2; G.cam.zoom = 0.5;
    G.confettiDone = true; confetti(); confetti();
  }
}

// ---- Hooks for the headless playtest ---------------------------------------
window.__kart = () => {
  const p = player();
  return {
    mode: G.mode, lap: p ? p.lap : 0, position: G.position, prog: p ? p.prog : 0,
    speed: p ? (p.speed || 0) : 0, item: p ? p.item : null, finished: p ? p.finished : false,
    raceTime: G.raceTime, countdown: G.countdown, difficulty: G.difficulty,
    trackLength: track.length, buttons: G.buttons.map((b) => ({ ...b })),
    places: G.karts.map((k) => k.place), coins: p ? p.coins : 0,
    x: p ? p.x : 0, y: p ? p.y : 0, angle: p ? p.angle : 0, offroad: p ? p.offroad : false, spinT: p ? p.spinT : 0,
  };
};
window.__kartTest = {
  auto(v) { G.autopilot = !!v; },
  setSpeed(v) { G.timeScale = clamp(v, 0.1, 14); },
  useItem() { useItem(player()); },
  start() { startCountdown(); },
};

if (shot) stageShot(shot); else toTitle();

let last = performance.now(), frames = 0;
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  G.time += dt;
  if (!G.shotFreeze && ['race', 'countdown', 'title'].includes(G.mode)) {
    let sim = dt * G.timeScale;
    while (sim > 0) {
      const step = Math.min(sim, 1 / 60);
      stepRace(step);
      sim -= step;
      if (G.mode === 'finish') break;
    }
  }
  updateFx(dt);
  updateCamera(dt);
  const p = player();
  if (p && (G.mode === 'race' || G.mode === 'countdown')) {
    sound.setEngine(true, clamp(Math.abs(p.speed || 0) / 600, 0, 1), p.boostT > 0);
  } else sound.setEngine(false, 0, false);
  render();
  frames++;
  if (shot && frames >= 3) window.__shotReady = true;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
