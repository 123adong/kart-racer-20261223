// Racers, kart painting and item art for Turbo Tides Kart Club.
// All original characters and items, drawn as canvas vectors.
export const RACERS = [
  { name: 'YOU', driver: 'Pip', body: '#e63b2e', trim: '#ffd23f', helmet: '#f4f1e6', skin: '#f2c29b', num: 7 },
  { name: 'MARA', driver: 'Mara', body: '#2a9d8f', trim: '#f4f1e6', helmet: '#f2b134', skin: '#8d5a3b', num: 3 },
  { name: 'JUNIPER', driver: 'Juniper', body: '#7b5ea7', trim: '#e76f9a', helmet: '#e76f9a', skin: '#f2c29b', num: 9 },
  { name: 'BRUNO', driver: 'Bruno', body: '#274b63', trim: '#f2b134', helmet: '#d63a2f', skin: '#c98a5e', num: 5 },
  { name: 'SABLE', driver: 'Sable', body: '#23262b', trim: '#37c8d9', helmet: '#37c8d9', skin: '#6e452a', num: 13 },
  { name: 'POPPY', driver: 'Poppy', body: '#f28c28', trim: '#274b63', helmet: '#f4f1e6', skin: '#f7d7b5', num: 21 },
  { name: 'FELIX', driver: 'Felix', body: '#3da35d', trim: '#ffd23f', helmet: '#274b63', skin: '#a06a42', num: 11 },
  { name: 'NOVA', driver: 'Nova', body: '#e76f9a', trim: '#f4f1e6', helmet: '#7b5ea7', skin: '#8d5a3b', num: 8 },
];

export const ITEMS = {
  tonic: { name: 'Turbo Tonic', desc: 'Fizzy speed surge' },
  shield: { name: 'Bubble Shield', desc: 'Pops instead of you' },
  peel: { name: 'Slip Peel', desc: 'Drop it behind you' },
  star: { name: 'Comet Star', desc: 'Briefly unstoppable' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

// Kart drawn facing +x, roughly 56 long × 38 wide at scale 1.
export function drawKart(ctx, k, time, scale = 1) {
  const r = k.racer;
  ctx.save();
  ctx.translate(k.x, k.y);
  ctx.rotate(k.angle + (k.spinT > 0 ? Math.sin(time * 26) * 0.9 * Math.min(1, k.spinT) : 0));
  ctx.scale(scale, scale);
  // Shadow.
  ctx.fillStyle = 'rgba(10,25,20,.32)';
  ctx.beginPath(); ctx.ellipse(3, 7, 31, 19, 0, 0, 7); ctx.fill();
  // Boost flames behind the exhausts.
  if (k.boostT > 0) {
    const flick = 0.75 + Math.sin(time * 46 + k.id * 3) * 0.3;
    for (const side of [-1, 1]) {
      const grad = ctx.createLinearGradient(-24, side * 8, -24 - 46 * flick, side * 8);
      grad.addColorStop(0, 'rgba(255,246,180,.95)');
      grad.addColorStop(0.45, 'rgba(255,150,40,.85)');
      grad.addColorStop(1, 'rgba(230,59,46,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-23, side * 8 - 5); ctx.lineTo(-24 - 48 * flick, side * 8); ctx.lineTo(-23, side * 8 + 5);
      ctx.closePath(); ctx.fill();
    }
  }
  // Wheels (front pair steers).
  const steer = (k.steerVis || 0) * 0.42;
  const wheel = (x, y, ang) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
    ctx.fillStyle = '#191c20'; rr(ctx, -8, -5.5, 16, 11, 4); ctx.fill();
    ctx.fillStyle = '#3a3f47'; rr(ctx, -8, -5.5, 16, 3.4, 2); ctx.fill();
    ctx.fillStyle = '#cfd6da'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = r.trim; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, 7); ctx.fill();
    ctx.restore();
  };
  wheel(17, -17, steer); wheel(17, 17, steer); wheel(-17, -18, 0); wheel(-17, 18, 0);
  // Chassis + nose cone.
  ctx.fillStyle = shade(r.body, -32); rr(ctx, -25, -15, 50, 30, 11); ctx.fill();
  ctx.fillStyle = r.body; rr(ctx, -25, -15, 50, 27, 11); ctx.fill();
  ctx.fillStyle = r.body;
  ctx.beginPath(); ctx.moveTo(14, -12); ctx.quadraticCurveTo(34, -6, 34, 0);
  ctx.quadraticCurveTo(34, 6, 14, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = r.trim;
  ctx.beginPath(); ctx.moveTo(20, -7); ctx.quadraticCurveTo(33, -3.4, 33.6, 0);
  ctx.quadraticCurveTo(33, 3.4, 20, 7); ctx.closePath(); ctx.fill();
  // Side pods + racing stripe.
  ctx.fillStyle = shade(r.body, 26); rr(ctx, -14, -16, 26, 7, 3.5); ctx.fill(); rr(ctx, -14, 9, 26, 7, 3.5); ctx.fill();
  ctx.fillStyle = r.trim; ctx.fillRect(-24, -3.4, 38, 6.8);
  // Seat, driver torso, arms to the wheel.
  ctx.fillStyle = '#23262b'; rr(ctx, -19, -10.5, 21, 21, 7); ctx.fill();
  ctx.fillStyle = shade(r.body, -14); rr(ctx, -15, -9, 17, 18, 7); ctx.fill();
  ctx.strokeStyle = r.skin; ctx.lineWidth = 5.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4, -8); ctx.quadraticCurveTo(4, -10, 9, -5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, 8); ctx.quadraticCurveTo(4, 10, 9, 5); ctx.stroke();
  // Steering wheel.
  ctx.strokeStyle = '#191c20'; ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(10, 0, 6.4, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(16, 0); ctx.stroke();
  // Helmet with visor + stripe.
  ctx.fillStyle = r.helmet; ctx.beginPath(); ctx.arc(-7, 0, 10.4, 0, 7); ctx.fill();
  ctx.fillStyle = shade(r.helmet, -26); ctx.beginPath(); ctx.arc(-7, 2.6, 10.4, 0.15, Math.PI - 0.15); ctx.fill();
  ctx.fillStyle = r.body; ctx.fillRect(-17.4, -2.6, 20.8, 5.2);
  ctx.fillStyle = '#16232e';
  ctx.beginPath(); ctx.ellipse(0.5, 0, 4.6, 7.4, 0, -1.25, 1.25); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.ellipse(1.6, -2.8, 1.6, 3.2, 0.4, 0, 7); ctx.fill();
  // Rear spoiler on struts + number roundel.
  ctx.fillStyle = '#23262b'; ctx.fillRect(-26, -11, 4, 5); ctx.fillRect(-26, 6, 4, 5);
  ctx.fillStyle = r.trim; rr(ctx, -30, -17, 8, 34, 3.4); ctx.fill();
  ctx.fillStyle = shade(r.trim, -30); rr(ctx, -30, 12, 8, 5, 2.4); ctx.fill();
  ctx.fillStyle = '#f8f8f4'; ctx.beginPath(); ctx.arc(-26, 0, 7.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#173a4d'; ctx.font = '900 10px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(r.num), -26, 0.6);
  // Exhausts.
  ctx.fillStyle = '#8b949c'; ctx.beginPath(); ctx.arc(-24, -8, 3, 0, 7); ctx.arc(-24, 8, 3, 0, 7); ctx.fill();
  ctx.fillStyle = '#3a3f47'; ctx.beginPath(); ctx.arc(-24, -8, 1.7, 0, 7); ctx.arc(-24, 8, 1.7, 0, 7); ctx.fill();
  ctx.restore();

  // Bubble shield / comet star aura, unrotated.
  if (k.shieldT > 0 || k.starT > 0) {
    ctx.save(); ctx.translate(k.x, k.y); ctx.scale(scale, scale);
    const pulse = 1 + Math.sin(time * 7 + k.id) * 0.045;
    if (k.starT > 0) {
      ctx.fillStyle = 'rgba(255,210,63,.20)';
      ctx.beginPath(); ctx.arc(0, 0, 44 * pulse, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      for (let i = 0; i < 6; i++) {
        const a = time * 4 + i * Math.PI / 3;
        star(ctx, Math.cos(a) * 40, Math.sin(a) * 40, 7, a);
      }
    } else {
      const g = ctx.createRadialGradient(-12, -14, 6, 0, 0, 46 * pulse);
      g.addColorStop(0, 'rgba(220,250,255,.12)'); g.addColorStop(0.78, 'rgba(120,220,245,.14)');
      g.addColorStop(1, 'rgba(120,220,245,.5)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 45 * pulse, 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(200,245,255,.9)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(0, 0, 45 * pulse, 0, 7); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(0, 0, 38 * pulse, -2.35, -1.55); ctx.stroke();
    }
    ctx.restore();
  }
  // Name tag for rivals (and a marker over the player).
  if (k.tag) {
    ctx.save(); ctx.translate(k.x, k.y - 46 * scale);
    ctx.font = '800 12.5px "Trebuchet MS", Verdana, sans-serif';
    const w = ctx.measureText(k.tag).width + 16;
    ctx.fillStyle = k.isPlayer ? 'rgba(230,59,46,.92)' : 'rgba(16,42,56,.78)';
    rr(ctx, -w / 2, -11, w, 21, 10); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(k.tag, 0, 0.5);
    ctx.fillStyle = k.isPlayer ? 'rgba(230,59,46,.92)' : 'rgba(16,42,56,.78)';
    ctx.beginPath(); ctx.moveTo(-5, 9); ctx.lineTo(5, 9); ctx.lineTo(0, 16); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

export function star(ctx, x, y, r, rot = 0) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = rot - Math.PI / 2 + i * Math.PI / 5;
    const rad = i % 2 ? r * 0.46 : r;
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath(); ctx.fill();
}

export function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${cl(n >> 16)},${cl((n >> 8) & 255)},${cl(n & 255)})`;
}

export function drawItemIcon(ctx, type, x, y, r, time = 0) {
  ctx.save(); ctx.translate(x, y);
  if (type === 'tonic') {
    // Fizzing bottle with a lightning label.
    ctx.fillStyle = '#1d86b4'; rr(ctx, -r * 0.42, -r * 0.55, r * 0.84, r * 1.35, r * 0.3); ctx.fill();
    ctx.fillStyle = '#37c8d9'; rr(ctx, -r * 0.42, -r * 0.55, r * 0.84, r * 0.5, r * 0.3); ctx.fill();
    ctx.fillStyle = '#f2b134'; ctx.fillRect(-r * 0.26, -r * 0.92, r * 0.52, r * 0.4);
    ctx.fillStyle = '#d63a2f'; ctx.fillRect(-r * 0.26, -r * 1.02, r * 0.52, r * 0.16);
    ctx.fillStyle = '#ffd23f';
    ctx.beginPath();
    ctx.moveTo(r * 0.16, -r * 0.34); ctx.lineTo(-r * 0.24, r * 0.22); ctx.lineTo(-r * 0.02, r * 0.22);
    ctx.lineTo(-r * 0.16, r * 0.62); ctx.lineTo(r * 0.28, r * 0.02); ctx.lineTo(r * 0.04, r * 0.02);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 3; i++) {
      const bx = -r * 0.2 + i * r * 0.2, by = -r * (0.75 + ((time * 0.9 + i * 0.33) % 0.5));
      ctx.beginPath(); ctx.arc(bx, by, r * 0.09, 0, 7); ctx.fill();
    }
  } else if (type === 'shield') {
    const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, 'rgba(230,252,255,.95)'); g.addColorStop(0.55, 'rgba(120,220,245,.55)');
    g.addColorStop(1, 'rgba(60,170,220,.8)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, 7); ctx.fill();
    ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = r * 0.12; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.68, -2.4, -1.5); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(r * 0.42, r * 0.5, r * 0.13, 0, 7); ctx.fill();
  } else if (type === 'peel') {
    // A slippery crescent peel, original art.
    ctx.rotate(-0.5);
    ctx.fillStyle = '#f7c948';
    ctx.beginPath();
    ctx.moveTo(-r * 0.85, r * 0.55);
    ctx.quadraticCurveTo(-r * 0.15, -r * 0.75, r * 0.8, -r * 0.62);
    ctx.quadraticCurveTo(r * 0.2, -r * 0.12, r * 0.55, r * 0.5);
    ctx.quadraticCurveTo(r * 0.05, r * 0.18, -r * 0.3, r * 0.72);
    ctx.quadraticCurveTo(-r * 0.55, r * 0.3, -r * 0.85, r * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#d99a16'; ctx.lineWidth = r * 0.1;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.42); ctx.quadraticCurveTo(0, -r * 0.3, r * 0.55, -r * 0.42); ctx.stroke();
    ctx.strokeStyle = '#5d8a3c'; ctx.lineWidth = r * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(r * 0.78, -r * 0.62); ctx.quadraticCurveTo(r * 0.95, -r * 0.85, r * 0.82, -r * 1.0); ctx.stroke();
  } else if (type === 'star') {
    ctx.fillStyle = 'rgba(255,210,63,.35)'; ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23f'; star(ctx, 0, 0, r * 0.95, Math.sin(time * 3) * 0.15);
    ctx.strokeStyle = '#d99a16'; ctx.lineWidth = r * 0.09;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.34, 0, 7); ctx.stroke();
    ctx.fillStyle = '#173a4d';
    ctx.beginPath(); ctx.arc(-r * 0.2, -r * 0.08, r * 0.09, 0, 7); ctx.arc(r * 0.2, -r * 0.08, r * 0.09, 0, 7); ctx.fill();
    ctx.strokeStyle = '#173a4d'; ctx.lineWidth = r * 0.09; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.24, 0.25, Math.PI - 0.25); ctx.stroke();
  }
  ctx.restore();
}

export function drawItemBox(ctx, x, y, time, i) {
  const bob = Math.sin(time * 3.2 + i * 1.4) * 4;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,25,20,.28)';
  ctx.beginPath(); ctx.ellipse(0, 17, 19, 7, 0, 0, 7); ctx.fill();
  ctx.translate(0, bob); ctx.rotate(Math.sin(time * 2 + i) * 0.08);
  const g = ctx.createLinearGradient(-19, -19, 19, 19);
  g.addColorStop(0, '#ffe98a'); g.addColorStop(0.5, '#f2b134'); g.addColorStop(1, '#e4572e');
  ctx.fillStyle = g; rr(ctx, -19, -19, 38, 38, 9); ctx.fill();
  ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 3; rr(ctx, -19, -19, 38, 38, 9); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 2; rr(ctx, -13, -13, 26, 26, 6); ctx.stroke();
  ctx.fillStyle = '#173a4d'; ctx.font = '900 27px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 1.5);
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  const tw = 0.6 + Math.sin(time * 5 + i * 2.2) * 0.4;
  star(ctx, 15, -15, 6.5 * tw, time * 2);
  ctx.restore();
}

export function drawPeel(ctx, x, y, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(0.62, 0.62);
  ctx.fillStyle = 'rgba(10,25,20,.25)';
  ctx.beginPath(); ctx.ellipse(2, 8, 24, 9, 0, 0, 7); ctx.fill();
  drawItemIcon(ctx, 'peel', 0, 0, 26, 0);
  ctx.restore();
}

export function drawCoin(ctx, x, y, time, i) {
  const squish = Math.abs(Math.cos(time * 3.4 + i * 0.9));
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,25,20,.25)';
  ctx.beginPath(); ctx.ellipse(0, 13, 11, 4.5, 0, 0, 7); ctx.fill();
  ctx.scale(0.3 + squish * 0.7, 1);
  const g = ctx.createRadialGradient(-4, -5, 2, 0, 0, 15);
  g.addColorStop(0, '#fff3b0'); g.addColorStop(0.65, '#ffd23f'); g.addColorStop(1, '#d99a16');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -2, 14, 0, 7); ctx.fill();
  ctx.strokeStyle = '#b97e0e'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(0, -2, 10.5, 0, 7); ctx.stroke();
  ctx.fillStyle = '#d99a16'; star(ctx, 0, -2, 6.5, 0);
  ctx.restore();
}
