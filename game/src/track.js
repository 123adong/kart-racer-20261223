// Coral Cove Circuit: a closed Catmull-Rom spline track on a painted
// island. Everything is canvas vector art — water, sand, grass, kerbs,
// palms, a lagoon with a lighthouse, grandstand and start gantry.
export const WORLD = { w: 2600, h: 1800 };
export const TRACK_W = 124;

export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CONTROL = [
  [420, 1480], [950, 1520], [1450, 1460], [1850, 1520], [2250, 1380],
  [2320, 1050], [2050, 850], [2150, 560], [1900, 300], [1450, 380],
  [1150, 220], [800, 360], [520, 240], [300, 520], [520, 820], [330, 1120],
];

export function buildTrack(seed = 7) {
  const pts = [];
  const n = CONTROL.length, per = 44;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t;
      pts.push({
        x: 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
        y: 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
      });
    }
  }
  let length = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y); a.s = length; length += a.seg;
    a.ang = Math.atan2(b.y - a.y, b.x - a.x);
    a.nx = -Math.sin(a.ang); a.ny = Math.cos(a.ang);
  }
  // Rotate the loop so s=0 (the start line) sits mid-way along the long
  // southern straight: the grid, gantry and grandstand all line up there
  // and the launch run is a clean straight, not a corner.
  const startIdx = pts.findIndex((p) => p.s >= 450);
  if (startIdx > 0) {
    const rotated = pts.slice(startIdx).concat(pts.slice(0, startIdx));
    pts.length = 0; pts.push(...rotated);
    let acc = 0;
    for (const p of pts) { p.s = acc; acc += p.seg; }
  }
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 6 + pts.length) % pts.length], next = pts[(i + 6) % pts.length];
    let d = next.ang - prev.ang;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    pts[i].curve = d; // signed curvature over ~12 samples
  }
  const track = { pts, length, width: TRACK_W };
  track.at = (s, lateral = 0) => {
    let d = ((s % length) + length) % length;
    let lo = 0, hi = pts.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (pts[mid].s <= d) lo = mid; else hi = mid - 1; }
    const a = pts[lo], b = pts[(lo + 1) % pts.length];
    const f = a.seg ? (d - a.s) / a.seg : 0;
    return {
      x: a.x + (b.x - a.x) * f + a.nx * lateral,
      y: a.y + (b.y - a.y) * f + a.ny * lateral,
      ang: a.ang, nx: a.nx, ny: a.ny, idx: lo, curve: a.curve,
    };
  };
  track.nearest = (x, y, hint = -1) => {
    let best = 0, bestD = Infinity;
    const scan = (i) => {
      const p = pts[((i % pts.length) + pts.length) % pts.length];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) { bestD = d; best = ((i % pts.length) + pts.length) % pts.length; }
    };
    if (hint >= 0) { for (let k = -70; k <= 70; k++) scan(hint + k); }
    else { for (let i = 0; i < pts.length; i += 2) scan(i); for (let k = -3; k <= 3; k++) scan(best + k); }
    const p = pts[best];
    return { idx: best, dist: Math.sqrt(bestD), lateral: (x - p.x) * p.nx + (y - p.y) * p.ny, s: p.s, ang: p.ang, curve: p.curve };
  };
  track.decor = makeDecor(track, seed);
  return track;
}

function makeDecor(track, seed) {
  const rng = mulberry(seed * 7919 + 13);
  const decor = [];
  const clearOfTrack = (x, y, m) => {
    for (let i = 0; i < track.pts.length; i += 4) {
      const p = track.pts[i];
      if ((p.x - x) ** 2 + (p.y - y) ** 2 < m * m) return false;
    }
    return true;
  };
  const inLagoon = (x, y) => ((x - 1350) / 470) ** 2 + ((y - 880) / 300) ** 2 < 1;
  let guard = 0;
  while (decor.length < 240 && guard++ < 6000) {
    const x = 130 + rng() * (WORLD.w - 260), y = 130 + rng() * (WORLD.h - 260);
    if (inLagoon(x, y) || !clearOfTrack(x, y, 118)) continue;
    const r = rng();
    const type = r < 0.34 ? 'palm' : r < 0.55 ? 'flower' : r < 0.72 ? 'bush' : r < 0.86 ? 'rock' : 'umbrella';
    decor.push({ type, x, y, s: 0.75 + rng() * 0.7, rot: rng() * Math.PI * 2, hue: rng() });
  }
  // Tire stacks hugging the outside of corners.
  for (let i = 0; i < track.pts.length; i += 26) {
    const p = track.pts[i];
    if (Math.abs(p.curve) < 0.16) continue;
    const side = p.curve > 0 ? -1 : 1;
    decor.push({ type: 'tires', x: p.x + p.nx * side * (TRACK_W / 2 + 26), y: p.y + p.ny * side * (TRACK_W / 2 + 26), s: 1, rot: p.ang, hue: (i / 26) % 2 });
  }
  // Cones along the start straight.
  for (let i = 0; i < 8; i++) {
    const p = track.at(120 + i * 90, i % 2 ? 84 : -84);
    decor.push({ type: 'cone', x: p.x, y: p.y, s: 1, rot: 0, hue: 0 });
  }
  return decor;
}

function path(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawWorld(ctx, track, cam, time) {
  const vx = cam.x - 760 / cam.zoom, vy = cam.y - 460 / cam.zoom;
  const vw = 1520 / cam.zoom, vh = 920 / cam.zoom;
  const vis = (x, y, m = 90) => x > vx - m && x < vx + vw + m && y > vy - m && y < vy + vh + m;

  // Sea + waves.
  const sea = ctx.createLinearGradient(0, vy, 0, vy + vh);
  sea.addColorStop(0, '#1d7fa8'); sea.addColorStop(1, '#155e86');
  ctx.fillStyle = sea; ctx.fillRect(vx - 40, vy - 40, vw + 80, vh + 80);
  ctx.strokeStyle = 'rgba(255,255,255,.20)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 90; i++) {
    const x = ((i * 337) % 2900) - 150 + Math.sin(time * 0.7 + i) * 8;
    const y = ((i * 521) % 2050) - 120;
    if (!vis(x, y) || (x > 60 && x < WORLD.w - 60 && y > 60 && y < WORLD.h - 60)) continue;
    ctx.beginPath(); ctx.arc(x, y, 16, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 26, y + 8, 12, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke();
  }
  // Island: sand rim, then grass with mown stripes.
  ctx.fillStyle = '#f2d492'; rr(ctx, 40, 40, WORLD.w - 80, WORLD.h - 80, 190); ctx.fill();
  ctx.fillStyle = '#f7e3ae'; rr(ctx, 66, 66, WORLD.w - 132, WORLD.h - 132, 170); ctx.fill();
  ctx.save(); rr(ctx, 96, 96, WORLD.w - 192, WORLD.h - 192, 150); ctx.clip();
  ctx.fillStyle = '#4fae5f'; ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.fillStyle = 'rgba(255,255,255,.055)';
  for (let x = 0; x < WORLD.w; x += 260) if ((x / 260) % 2 === 0) ctx.fillRect(x, 0, 130, WORLD.h);
  ctx.fillStyle = 'rgba(20,90,40,.10)';
  for (let i = 0; i < 60; i++) {
    const x = (i * 431) % WORLD.w, y = (i * 613) % WORLD.h;
    if (vis(x, y, 160)) { ctx.beginPath(); ctx.ellipse(x, y, 90, 46, i, 0, 7); ctx.fill(); }
  }
  // Lagoon.
  ctx.fillStyle = '#f2d492'; ctx.beginPath(); ctx.ellipse(1350, 880, 452, 282, 0, 0, 7); ctx.fill();
  const lag = ctx.createRadialGradient(1280, 820, 60, 1350, 880, 460);
  lag.addColorStop(0, '#4fc3d9'); lag.addColorStop(1, '#1d86b4');
  ctx.fillStyle = lag; ctx.beginPath(); ctx.ellipse(1350, 880, 428, 258, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const x = 1050 + i * 95, y = 760 + ((i * 137) % 240) + Math.sin(time + i * 2) * 4;
    ctx.beginPath(); ctx.arc(x, y, 22, Math.PI * 1.15, Math.PI * 1.75); ctx.stroke();
  }
  drawBoat(ctx, 1120 + Math.sin(time * 0.4) * 14, 960, 0.5, '#e4572e');
  drawBoat(ctx, 1560, 760 + Math.cos(time * 0.5) * 10, -0.8, '#f2b134');
  // Lighthouse islet.
  ctx.fillStyle = '#f7e3ae'; ctx.beginPath(); ctx.ellipse(1350, 880, 96, 62, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#4fae5f'; ctx.beginPath(); ctx.ellipse(1350, 880, 78, 48, 0, 0, 7); ctx.fill();
  drawLighthouse(ctx, 1350, 880, time);
  ctx.restore();

  drawTrackSurface(ctx, track, time);
  drawGrandstand(ctx, track, time);
  for (const d of track.decor) if (vis(d.x, d.y, 110)) drawDecor(ctx, d, time);
}

function drawBoat(ctx, x, y, rot, color) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(4, 7, 40, 13, 0, 0, 7); ctx.fill();
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(-38, 0); ctx.quadraticCurveTo(0, 20, 42, 0); ctx.quadraticCurveTo(0, -13, -38, 0); ctx.fill();
  ctx.fillStyle = '#fff8ea'; ctx.beginPath();
  ctx.moveTo(2, -2); ctx.lineTo(2, -40); ctx.lineTo(28, -4); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(2, 2); ctx.lineTo(2, -42); ctx.stroke();
  ctx.restore();
}

function drawLighthouse(ctx, x, y, time) {
  ctx.save(); ctx.translate(x, y);
  const beam = 0.5 + Math.sin(time * 0.6) * 0.9;
  const g = ctx.createRadialGradient(0, -34, 4, Math.cos(beam) * 170, -34 + Math.sin(beam) * 60, 190);
  g.addColorStop(0, 'rgba(255,240,170,.5)'); g.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -20, 200, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(6, 26, 30, 10, 0, 0, 7); ctx.fill();
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i % 2 ? '#f4f1e6' : '#e4572e';
    const wTop = 15 - i * 1.6, wBot = 17 - i * 1.6, yy = 24 - i * 15;
    ctx.beginPath(); ctx.moveTo(-wBot, yy); ctx.lineTo(wBot, yy); ctx.lineTo(wTop, yy - 15); ctx.lineTo(-wTop, yy - 15); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#20303c'; ctx.fillRect(-11, -48, 22, 13);
  ctx.fillStyle = '#ffe98a'; ctx.beginPath(); ctx.arc(0, -41, 6, 0, 7); ctx.fill();
  ctx.fillStyle = '#c73e1d'; ctx.beginPath(); ctx.moveTo(-14, -48); ctx.lineTo(14, -48); ctx.lineTo(0, -62); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawTrackSurface(ctx, track, time) {
  const pts = track.pts;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Apron shadow + red/white kerbs + asphalt.
  path(ctx, pts); ctx.strokeStyle = 'rgba(30,70,35,.35)'; ctx.lineWidth = TRACK_W + 34; ctx.stroke();
  path(ctx, pts); ctx.strokeStyle = '#f4f1e6'; ctx.lineWidth = TRACK_W + 20; ctx.stroke();
  ctx.setLineDash([38, 38]); ctx.lineDashOffset = 19;
  path(ctx, pts); ctx.strokeStyle = '#d63a2f'; ctx.lineWidth = TRACK_W + 20; ctx.stroke();
  ctx.setLineDash([]);
  const asph = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  asph.addColorStop(0, '#4a5058'); asph.addColorStop(0.5, '#3d434b'); asph.addColorStop(1, '#464c54');
  path(ctx, pts); ctx.strokeStyle = asph; ctx.lineWidth = TRACK_W; ctx.stroke();
  path(ctx, pts); ctx.strokeStyle = 'rgba(0,0,0,.16)'; ctx.lineWidth = TRACK_W * 0.62; ctx.stroke();
  ctx.setLineDash([26, 34]);
  path(ctx, pts); ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 4; ctx.stroke();
  ctx.setLineDash([]);
  // Painted arrows on corner entries.
  ctx.fillStyle = 'rgba(255,217,90,.8)';
  for (let i = 0; i < pts.length; i += 88) {
    const p = pts[i];
    if (Math.abs(p.curve) < 0.2) continue;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
    ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-12, -17); ctx.lineTo(-4, 0); ctx.lineTo(-12, 17); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  drawStartLine(ctx, track);
  drawGantry(ctx, track, time);
}

function drawStartLine(ctx, track) {
  const p = track.at(0, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  const rows = 2, cols = 8, cw = TRACK_W / cols, ch = 15;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    ctx.fillStyle = (r + c) % 2 ? '#16181c' : '#f8f8f4';
    ctx.fillRect(-ch + r * ch, -TRACK_W / 2 + c * cw, ch, cw);
  }
  // Grid slots behind the line.
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const back = -52 - Math.floor(i / 2) * 74, lat = (i % 2 ? 30 : -30);
    ctx.strokeRect(back - 26, lat - 20, 52, 40);
  }
  ctx.restore();
}

function drawGantry(ctx, track, time) {
  const p = track.at(26, 0);
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.ang);
  // Posts either side of the road, banner across (drawn in world space so
  // karts pass underneath it visually at the line).
  for (const side of [-1, 1]) {
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(5, side * (TRACK_W / 2 + 26) + 6, 16, 9, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#274b63'; ctx.fillRect(-7, side * (TRACK_W / 2 + 26) - 9, 14, 18);
    ctx.fillStyle = '#f2b134'; ctx.fillRect(-7, side * (TRACK_W / 2 + 26) - 9, 14, 5);
  }
  ctx.fillStyle = '#173a4d';
  rr(ctx, -17, -(TRACK_W / 2 + 30), 34, TRACK_W + 60, 8); ctx.fill();
  ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 3; rr(ctx, -17, -(TRACK_W / 2 + 30), 34, TRACK_W + 60, 8); ctx.stroke();
  ctx.save(); ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#fff3d6'; ctx.font = '900 21px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('★ CORAL COVE ★', 0, 1);
  ctx.restore();
  // Bunting flags fluttering off the banner ends.
  for (let i = 0; i < 6; i++) {
    const y = -(TRACK_W / 2 + 24) + i * ((TRACK_W + 48) / 5);
    ctx.fillStyle = ['#e4572e', '#f2b134', '#2a9d8f', '#e76f9a'][i % 4];
    const wob = Math.sin(time * 6 + i * 1.7) * 3;
    ctx.beginPath(); ctx.moveTo(17, y - 8); ctx.lineTo(17, y + 8); ctx.lineTo(34 + wob, y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawGrandstand(ctx, track, time) {
  // South of the start straight: striped roof, crowd dots, pit tents.
  const base = track.at(330, TRACK_W / 2 + 108);
  ctx.save(); ctx.translate(base.x, base.y); ctx.rotate(base.ang);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; rr(ctx, -176, -34, 360, 92, 12); ctx.fill();
  ctx.fillStyle = '#e8e2d2'; rr(ctx, -184, -44, 360, 92, 12); ctx.fill();
  const crowd = ['#e4572e', '#f2b134', '#2a9d8f', '#457b9d', '#e76f9a', '#f4f1e6'];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 34; i++) {
    const bob = Math.sin(time * 5 + i * 1.3 + r * 2) * 1.6;
    ctx.fillStyle = crowd[(i * 7 + r * 3) % crowd.length];
    ctx.beginPath(); ctx.arc(-166 + i * 10, -30 + r * 15 + bob, 3.6, 0, 7); ctx.fill();
  }
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#f4f1e6' : '#d63a2f';
    ctx.beginPath();
    ctx.moveTo(-192 + i * 44, -58); ctx.lineTo(-148 + i * 44, -58);
    ctx.lineTo(-156 + i * 44, -38); ctx.lineTo(-184 + i * 44, -38); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#173a4d'; ctx.font = '900 17px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('TURBO TIDES KART CLUB', 0, 42);
  ctx.restore();
  // Pit tents west of the grandstand.
  for (let i = 0; i < 3; i++) {
    const t = track.at(-260 - i * 130, TRACK_W / 2 + 96);
    ctx.save(); ctx.translate(t.x, t.y); ctx.rotate(t.ang);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; rr(ctx, -46, -26, 96, 60, 8); ctx.fill();
    ctx.fillStyle = ['#2a9d8f', '#f2b134', '#457b9d'][i]; rr(ctx, -50, -32, 96, 60, 8); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    ctx.beginPath(); ctx.moveTo(-50, -2); ctx.lineTo(46, -2); ctx.lineTo(46, 8); ctx.lineTo(-50, 8); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

function drawDecor(ctx, d, time) {
  ctx.save(); ctx.translate(d.x, d.y); ctx.scale(d.s, d.s);
  if (d.type === 'palm') {
    ctx.fillStyle = 'rgba(0,0,0,.20)'; ctx.beginPath(); ctx.ellipse(10, 12, 30, 12, 0.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#8a5a33'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(6, -8, 12, -20); ctx.stroke();
    const sway = Math.sin(time * 1.4 + d.rot * 5) * 0.05;
    for (let i = 0; i < 7; i++) {
      const a = d.rot + (i / 7) * Math.PI * 2 + sway;
      ctx.strokeStyle = i % 2 ? '#2e8b4f' : '#37a55c'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(12, -20);
      ctx.quadraticCurveTo(12 + Math.cos(a) * 24, -20 + Math.sin(a) * 24 - 6,
        12 + Math.cos(a) * 42, -20 + Math.sin(a) * 42 + 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#6b4423';
    ctx.beginPath(); ctx.arc(8, -17, 4.5, 0, 7); ctx.arc(16, -15, 4.5, 0, 7); ctx.fill();
  } else if (d.type === 'flower') {
    const cols = ['#e76f9a', '#f2b134', '#ffffff', '#b388eb'];
    for (let i = 0; i < 6; i++) {
      const x = Math.cos(d.rot + i * 2.4) * 14, y = Math.sin(d.rot + i * 2.4) * 11;
      ctx.fillStyle = cols[(i + ((d.hue * 4) | 0)) % 4];
      for (let p = 0; p < 5; p++) {
        ctx.beginPath(); ctx.arc(x + Math.cos(p * 1.26) * 3.4, y + Math.sin(p * 1.26) * 3.4, 2.8, 0, 7); ctx.fill();
      }
      ctx.fillStyle = '#f7c948'; ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fill();
    }
  } else if (d.type === 'bush') {
    ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.beginPath(); ctx.ellipse(4, 7, 24, 10, 0, 0, 7); ctx.fill();
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#2e8b4f' : '#3da35d';
      ctx.beginPath(); ctx.arc(Math.cos(i * 1.7 + d.rot) * 11, Math.sin(i * 1.7 + d.rot) * 8 - 3, 13 - (i % 3) * 2, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#e76f9a';
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(Math.cos(i * 2.6 + d.rot) * 14, Math.sin(i * 2.6 + d.rot) * 9 - 5, 2.4, 0, 7); ctx.fill(); }
  } else if (d.type === 'rock') {
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(4, 6, 20, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#9aa3a8'; ctx.beginPath();
    ctx.moveTo(-18, 6); ctx.lineTo(-10, -9); ctx.lineTo(4, -14); ctx.lineTo(17, -4); ctx.lineTo(15, 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8c0c4'; ctx.beginPath();
    ctx.moveTo(-10, -9); ctx.lineTo(4, -14); ctx.lineTo(8, -2); ctx.lineTo(-4, 0); ctx.closePath(); ctx.fill();
  } else if (d.type === 'umbrella') {
    ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(8, 9, 26, 10, 0.4, 0, 7); ctx.fill();
    const cols = [['#e4572e', '#f4f1e6'], ['#2a9d8f', '#f4f1e6'], ['#f2b134', '#d63a2f']][(d.hue * 3) | 0];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = cols[i % 2];
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 26, d.rot + i * Math.PI / 4, d.rot + (i + 1) * Math.PI / 4); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#7a4a21'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill();
  } else if (d.type === 'tires') {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(2, 4 - i * 5, 13, 6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = (i + d.hue) % 2 ? '#f4f1e6' : '#d63a2f';
      ctx.beginPath(); ctx.ellipse(0, -i * 6, 13, 8, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#2b2f36'; ctx.beginPath(); ctx.ellipse(0, -i * 6, 6.5, 3.8, 0, 0, 7); ctx.fill();
    }
  } else if (d.type === 'cone') {
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(2, 4, 9, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#e4572e'; ctx.beginPath();
    ctx.moveTo(-8, 5); ctx.lineTo(0, -13); ctx.lineTo(8, 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f4f1e6'; ctx.fillRect(-4.6, -3, 9.2, 4);
  }
  ctx.restore();
}
