// Golden Hour Fishing — every pixel is drawn here, Canvas 2D, no images.
// The stage is a fixed 1280x720; the page scales the canvas to the window.
import { VIEW, WATER, DOCK, DAY, SKY, FIGHT, SHOP, fmtClock, money, isGoldenHour } from './config.js';

const W = VIEW.W;
const H = VIEW.H;

function lerp(a, b, t) { return a + (b - a) * t; }

function hexRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(a, b, t) {
  const ca = hexRgb(a);
  const cb = hexRgb(b);
  return `rgb(${Math.round(lerp(ca[0], cb[0], t))},${Math.round(lerp(ca[1], cb[1], t))},${Math.round(lerp(ca[2], cb[2], t))})`;
}

// Sky palette for this hour: lerp between the two nearest anchors.
function skyAt(clockMin) {
  const h = clockMin / 60;
  let i = 0;
  while (i < SKY.length - 2 && SKY[i + 1].at <= h) i += 1;
  const a = SKY[i];
  const b = SKY[i + 1];
  const t = Math.max(0, Math.min(1, (h - a.at) / (b.at - a.at)));
  return {
    top: mixHex(a.top, b.top, t),
    mid: mixHex(a.mid, b.mid, t),
    low: mixHex(a.low, b.low, t),
    sun: mixHex(a.sun, b.sun, t),
    water: mixHex(a.water, b.water, t),
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawFishShape(ctx, x, y, len, color, flip, alpha) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-1, 1);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-len / 2, 0);
  ctx.quadraticCurveTo(0, -len * 0.32, len / 2, 0);
  ctx.quadraticCurveTo(0, len * 0.32, -len / 2, 0);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-len / 2 + 2, 0);
  ctx.lineTo(-len / 2 - len * 0.28, -len * 0.22);
  ctx.lineTo(-len / 2 - len * 0.28, len * 0.22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  ctx.arc(len * 0.28, -len * 0.05, len * 0.045, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWater(ctx, st, sky, t) {
  const g = ctx.createLinearGradient(0, WATER.surfaceY, 0, H);
  g.addColorStop(0, sky.water);
  g.addColorStop(0.25, shade(sky.water, -18));
  g.addColorStop(1, shade(sky.water, -58));
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER.surfaceY, W, H - WATER.surfaceY);
  // Sun glitter: a shimmering band under the sun.
  const sunX = sunPos(st.clockMin).x;
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const px = sunX + Math.sin(i * 12.9898 + t * 1.4) * (30 + i * 7);
    const py = WATER.surfaceY + 12 + ((i * 37) % 240);
    const w = 26 + ((i * 53) % 46);
    ctx.globalAlpha = 0.10 + 0.10 * Math.abs(Math.sin(t * 2 + i));
    ctx.fillStyle = '#fff6d8';
    ctx.fillRect(px - w / 2, py, w, 2.5);
  }
  ctx.restore();
  // Wave lines drifting across the lake.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 1.6;
  for (let r = 0; r < 7; r += 1) {
    const y = WATER.surfaceY + 26 + r * 36;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 32) {
      const yy = y + Math.sin(x * 0.02 + t * 1.1 + r * 1.7) * 3;
      if (x === 0) ctx.moveTo(x, yy); else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
  // Ambient fish shadows below the surface.
  for (const f of st.ambient) {
    const wob = Math.sin(f.wob) * 6;
    drawFishShape(ctx, f.x, f.y + wob, f.len, `rgba(10,30,40,${f.shade})`, f.speed < 0, 1);
  }
}

function shade(rgb, amt) {
  const m = rgb.match(/rgb\((\d+),(\d+),(\d+)\)/);
  if (!m) return rgb;
  const c = (v) => Math.max(0, Math.min(255, v + amt));
  return `rgb(${c(+m[1])},${c(+m[2])},${c(+m[3])})`;
}

function sunPos(clockMin) {
  const f = (clockMin - DAY.startMin) / (DAY.endMin - DAY.startMin);
  const x = lerp(150, 1130, f);
  const y = WATER.surfaceY - 60 - Math.sin(Math.PI * f) * 250;
  return { x, y };
}

function drawSky(ctx, st, sky) {
  const g = ctx.createLinearGradient(0, 0, 0, WATER.surfaceY);
  g.addColorStop(0, sky.top);
  g.addColorStop(0.6, sky.mid);
  g.addColorStop(1, sky.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER.surfaceY);
  const sun = sunPos(st.clockMin);
  const glow = ctx.createRadialGradient(sun.x, sun.y, 8, sun.x, sun.y, 130);
  glow.addColorStop(0, sky.sun);
  glow.addColorStop(1, 'rgba(255,240,200,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sun.x - 140, sun.y - 140, 280, 280);
  ctx.fillStyle = sky.sun;
  ctx.beginPath();
  ctx.arc(sun.x, sun.y, 30, 0, Math.PI * 2);
  ctx.fill();
  // Slow clouds.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + st.timeSec * (3 + i)) % 1400) - 60;
    const cy = 70 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 66, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 44, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Far shore: tree line and a little boathouse.
  ctx.fillStyle = '#3f6b4a';
  ctx.beginPath();
  ctx.moveTo(0, WATER.surfaceY);
  for (let x = 0; x <= W; x += 26) {
    const hgt = 26 + Math.abs(Math.sin(x * 0.35)) * 26;
    ctx.lineTo(x, WATER.surfaceY - hgt);
  }
  ctx.lineTo(W, WATER.surfaceY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(1010, WATER.surfaceY - 52, 92, 52);
  ctx.fillStyle = '#7a4a2e';
  ctx.beginPath();
  ctx.moveTo(1002, WATER.surfaceY - 52);
  ctx.lineTo(1056, WATER.surfaceY - 78);
  ctx.lineTo(1110, WATER.surfaceY - 52);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#2c2118';
  ctx.fillRect(1036, WATER.surfaceY - 34, 40, 34);
}

function drawDockAndAngler(ctx, st) {
  // Dock deck and posts.
  ctx.fillStyle = '#6d4c2f';
  ctx.fillRect(DOCK.x0, DOCK.deckY, DOCK.x1, 16);
  ctx.fillStyle = '#8a6742';
  for (let x = 8; x < DOCK.x1; x += 34) ctx.fillRect(x, DOCK.deckY, 3, 16);
  ctx.fillStyle = '#5a3d28';
  ctx.fillRect(18, DOCK.deckY + 14, 12, 46);
  ctx.fillRect(216, DOCK.deckY + 14, 12, 46);
  // Creel (the catch bucket) beside the angler.
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.ellipse(120, DOCK.deckY - 2, 20, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9a7a4a';
  ctx.fillRect(102, DOCK.deckY - 16, 36, 16);
  // Angler silhouette: hat, body, legs, arm to the rod.
  const ax = DOCK.anglerX;
  const ay = DOCK.anglerY;
  ctx.fillStyle = '#2c2620';
  ctx.beginPath();
  ctx.arc(ax, ay - 82, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(ax - 20, ay - 96, 40, 5); // hat brim
  ctx.beginPath();
  ctx.moveTo(ax - 14, ay - 68);
  ctx.quadraticCurveTo(ax - 20, ay - 30, ax - 12, ay);
  ctx.lineTo(ax + 12, ay);
  ctx.quadraticCurveTo(ax + 20, ay - 30, ax + 14, ay - 68);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(ax - 12, ay, 9, 6);
  ctx.fillRect(ax + 3, ay, 9, 6);
  // Rod: from the angler's hands up to the tip, bending a little in a fight.
  const bend = st.phase === 'fighting' ? 14 : st.phase === 'charging' ? 6 + st.charge * 10 : 0;
  ctx.strokeStyle = '#3a2c1c';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(ax + 8, ay - 52);
  ctx.quadraticCurveTo(150, 350 - bend, DOCK.rodTipX, DOCK.rodTipY - bend);
  ctx.stroke();
  ctx.strokeStyle = '#6b4f2e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ax + 8, ay - 52);
  ctx.quadraticCurveTo(150, 350 - bend, DOCK.rodTipX, DOCK.rodTipY - bend);
  ctx.stroke();
}

function drawLine(ctx, st) {
  const tipX = DOCK.rodTipX;
  const tipY = DOCK.rodTipY - (st.phase === 'fighting' ? 14 : st.phase === 'charging' ? 6 + st.charge * 10 : 0);
  if (st.phase === 'idle' || st.phase === 'charging') {
    // Loose line hangs from the tip.
    ctx.strokeStyle = 'rgba(240,240,230,0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(tipX + 30, tipY + 60, tipX + 14, tipY + 96);
    ctx.stroke();
    return;
  }
  const targetX = st.phase === 'fighting' && st.fish ? st.fish.x : st.bobberX;
  const targetY = st.phase === 'fighting' && st.fish ? WATER.surfaceY + 2 : st.bobberY;
  ctx.strokeStyle = st.phase === 'fighting' ? 'rgba(255,250,235,0.95)' : 'rgba(240,240,230,0.85)';
  ctx.lineWidth = st.phase === 'fighting' ? 2 : 1.4;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  if (st.phase === 'fighting') {
    ctx.lineTo(targetX, targetY);
  } else {
    const mx = (tipX + targetX) / 2;
    const my = Math.max(tipY, targetY) + 26;
    ctx.quadraticCurveTo(mx, my, targetX, targetY);
  }
  ctx.stroke();
}

function drawBobber(ctx, st, t) {
  if (st.phase !== 'waiting' && st.phase !== 'bite' && st.phase !== 'flying') return;
  // While a fish nibbles, the bobber dips by the nibble draw; otherwise it
  // rides the ripples.
  const bob = st.phase === 'bite' ? 2 + st.biteDip * 7 : Math.sin(t * 2.2) * 2;
  const x = st.bobberX;
  const y = st.bobberY + bob;
  ctx.fillStyle = '#d23c2a';
  ctx.beginPath();
  ctx.arc(x, y - 4, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f5f0e0';
  ctx.beginPath();
  ctx.arc(x, y + 3, 7, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.stroke();
  if (st.phase === 'bite') {
    // Yellow "!" over the bobber while the bite window is open.
    ctx.fillStyle = '#ffd23c';
    ctx.strokeStyle = '#7a5a00';
    ctx.lineWidth = 3;
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('!', x, y - 30);
    ctx.fillText('!', x, y - 30);
    const remain = Math.max(0, st.biteTimer / 1.3);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 22, y - 22, 44, 5);
    ctx.fillStyle = '#ffd23c';
    ctx.fillRect(x - 22, y - 22, 44 * remain, 5);
  }
  // Ripple rings where the bobber sits.
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1.5;
  const rr = 10 + ((t * 14) % 18);
  ctx.beginPath();
  ctx.ellipse(x, y + 4, rr, rr * 0.32, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawFightFish(ctx, st, t) {
  const f = st.fish;
  if (!f) return;
  const x = f.x;
  const y = WATER.surfaceY + 2;
  if (f.surfacing) {
    const flash = 0.55 + 0.45 * Math.sin(t * 16);
    drawFishShape(ctx, x, y - 4, 64, f.species.color, f.x < st.bobberX, 0.75 + 0.25 * flash);
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(f.species.name, x, y - 34);
  } else {
    // A dark shadow gliding just under the surface.
    drawFishShape(ctx, x, y + 12, 56, 'rgba(8,26,36,0.5)', f.x < st.bobberX, 1);
  }
}

function drawSplashes(ctx, st) {
  ctx.fillStyle = 'rgba(235,245,255,0.9)';
  for (const p of st.splashes) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.beginPath();
    ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawHud(ctx, st) {
  ctx.fillStyle = 'rgba(12,26,38,0.55)';
  roundRect(ctx, 12, 10, 560, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`🕐 ${fmtClock(st.clockMin)}`, 26, 40);
  ctx.font = '20px sans-serif';
  ctx.fillText(`现金 ${money(st.cash)}`, 150, 40);
  ctx.fillText(`当日 ${money(st.dayValue)}`, 300, 40);
  ctx.fillText(`鱼篓 ${st.catches.length} 条`, 448, 40);
  ctx.fillStyle = 'rgba(12,26,38,0.55)';
  roundRect(ctx, 584, 10, 190, 44, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = '19px sans-serif';
  ctx.fillText(`历史最佳日 ${money(st.bestDay)}`, 598, 40);
  if (isGoldenHour(st.clockMin) && st.screen === 'play') {
    ctx.fillStyle = '#ffd23c';
    ctx.font = 'bold 19px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('★ 黄金时段', 1080, 40);
  }
}

function drawLog(ctx, st) {
  const x = 1000;
  const y = 66;
  const w = 268;
  const rows = st.catches.slice(-7);
  const h = 52 + Math.max(1, rows.length) * 30 + 34;
  ctx.fillStyle = 'rgba(12,26,38,0.62)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('当日渔获', x + 14, y + 28);
  ctx.font = '16px sans-serif';
  if (rows.length === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText('还没有渔获，抛一竿试试。', x + 14, y + 60);
  }
  rows.forEach((c, i) => {
    const yy = y + 58 + i * 30;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${c.species.name}`, x + 14, yy);
    ctx.textAlign = 'right';
    ctx.fillText(`${c.weight.toFixed(2)} kg  ${money(c.price)}`, x + w - 14, yy);
    ctx.textAlign = 'left';
  });
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + h - 36);
  ctx.lineTo(x + w - 14, y + h - 36);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.fillText(`当日总值 ${money(st.dayValue)}`, x + 14, y + h - 12);
}

function drawTension(ctx, st) {
  if (st.phase !== 'fighting' || !st.fish) return;
  const f = st.fish;
  const x = 330;
  const y = 648;
  const w = 620;
  const h = 20;
  const snapAt = st.upgrades.line ? 100 : FIGHT.snapAt;
  ctx.fillStyle = 'rgba(12,26,38,0.6)';
  roundRect(ctx, x - 10, y - 30, w + 20, 76, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${f.species.name}  ${f.weight.toFixed(2)} kg`, x, y - 8);
  ctx.textAlign = 'right';
  ctx.fillText(`距离 ${Math.max(0, f.distM).toFixed(0)} m · 体力 ${Math.max(0, Math.round(f.stamina))}`, x + w, y - 8);
  ctx.textAlign = 'left';
  // Bar background, yellow band, red snap zone.
  ctx.fillStyle = '#20242a';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,210,60,0.55)';
  ctx.fillRect(x + (w * 50) / 120, y, (w * (snapAt - 50)) / 120, h);
  ctx.fillStyle = 'rgba(220,60,40,0.6)';
  ctx.fillRect(x + (w * snapAt) / 120, y, (w * (120 - snapAt)) / 120, h);
  const tw = (w * Math.min(120, st.tension)) / 120;
  ctx.fillStyle = st.tension > snapAt ? '#e04030' : st.tension >= 50 ? '#ffd23c' : '#58c96b';
  roundRect(ctx, x, y, Math.max(4, tw), h, 6);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '14px sans-serif';
  ctx.fillText('按住收线 · 松开泄力', x, y + 38);
  ctx.textAlign = 'right';
  ctx.fillText(`断线 ${snapAt} · 脱钩 < ${FIGHT.slackBelow}`, x + w, y + 38);
  ctx.textAlign = 'left';
}

function drawCharge(ctx, st) {
  if (st.phase !== 'charging') return;
  const x = 440;
  const y = 600;
  const w = 400;
  const h = 18;
  ctx.fillStyle = 'rgba(12,26,38,0.6)';
  roundRect(ctx, x - 12, y - 34, w + 24, 62, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('蓄力抛竿 — 抛得越远，水越深', x + w / 2, y - 12);
  ctx.fillStyle = '#20242a';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = st.charge > 0.85 ? '#ff9e3c' : '#58c96b';
  roundRect(ctx, x, y, Math.max(4, w * st.charge), h, 6);
  ctx.fill();
  ctx.textAlign = 'left';
}

function drawMessage(ctx, st) {
  if (st.messageT <= 0 || !st.message) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, st.messageT);
  ctx.fillStyle = 'rgba(12,26,38,0.7)';
  const w = ctx.measureText(st.message).width + 36;
  roundRect(ctx, (W - w) / 2, 96, w, 40, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = '19px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(st.message, W / 2, 123);
  ctx.restore();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,22,34,0.82)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,168,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawTitle(ctx, st) {
  ctx.fillStyle = 'rgba(8,18,30,0.42)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 280, 100, 720, 460);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 58px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Golden Hour Fishing', 640, 186);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('黄金时段 · 湖边垂钓', 640, 230);
  ctx.font = '19px sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  const lines = [
    '在湖边码头钓一整天：06:00 — 18:00，太阳落山即收竿结算。',
    '按住 Space / 鼠标蓄力抛竿，抛得越远，水越深。',
    '浮漂下沉、出现 ! 时，按 Space 上钩。',
    '搏鱼时按住收线、松开泄力：张力过高会断线，太松会脱钩。',
    '七种鱼各有身价，黄金时段（07:00 前 / 17:00 后）稀有鱼更爱咬钩。',
    '按 B 打开码头商店，用渔获换装备。',
    '',
    'Space / 鼠标：蓄力 · 上钩 · 收线      Enter：开始',
    'B：商店      P：暂停      R：重开      M：静音',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, 640, 272 + i * 28));
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('按 Enter 开始新的一天', 640, 534);
  ctx.textAlign = 'left';
}

function drawCatchCard(ctx, st) {
  const c = st.lastCatch;
  if (!c) return;
  ctx.fillStyle = 'rgba(8,18,30,0.45)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 440, 190, 400, 300);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('上钩了！', 640, 246);
  drawFishShape(ctx, 640, 310, 150, c.species.color, false, 1);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(c.species.name, 640, 372);
  ctx.font = '22px sans-serif';
  ctx.fillText(`${c.weight.toFixed(2)} kg`, 640, 406);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(`售价 ${money(c.price)}`, 640, 444);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '18px sans-serif';
  ctx.fillText('按 Space 继续钓鱼', 640, 474);
  ctx.textAlign = 'left';
}

function drawShop(ctx, st) {
  panel(ctx, 340, 150, 600, 380);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('码头商店', 640, 204);
  ctx.fillStyle = '#fff';
  ctx.font = '20px sans-serif';
  ctx.fillText(`现金 ${money(st.cash)}`, 640, 236);
  SHOP.forEach((item, i) => {
    const y = 268 + i * 72;
    const owned = st.upgrades[item.id];
    ctx.fillStyle = owned ? 'rgba(88,201,107,0.25)' : 'rgba(255,255,255,0.08)';
    roundRect(ctx, 372, y, 536, 58, 10);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 21px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${item.key}] ${item.name}`, 392, y + 24);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.fillText(item.desc, 392, y + 46);
    ctx.textAlign = 'right';
    ctx.fillStyle = owned ? '#58c96b' : '#ffe9a8';
    ctx.font = 'bold 21px sans-serif';
    ctx.fillText(owned ? '已拥有' : money(item.price), 888, y + 34);
    ctx.textAlign = 'left';
  });
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.font = '18px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('按 1 / 2 / 3 购买，按 B 关闭', 640, 500);
  ctx.textAlign = 'left';
}

function drawSettle(ctx, st) {
  ctx.fillStyle = 'rgba(20,14,24,0.55)';
  ctx.fillRect(0, 0, W, H);
  const rows = st.catches;
  const h = 150 + rows.length * 30 + 90;
  panel(ctx, 380, 90, 520, Math.max(300, h));
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 32px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('港口商店 · 收购结算', 640, 140);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '19px sans-serif';
  ctx.fillText('18:00 收竿，你的渔获被港口商店全部收购：', 640, 172);
  ctx.textAlign = 'left';
  ctx.font = '18px sans-serif';
  rows.forEach((c, i) => {
    const y = 206 + i * 30;
    ctx.fillStyle = '#fff';
    ctx.fillText(`${i + 1}. ${c.species.name}`, 420, y);
    ctx.textAlign = 'right';
    ctx.fillText(`${c.weight.toFixed(2)} kg   ${money(c.price)}`, 860, y);
    ctx.textAlign = 'left';
  });
  const baseY = 206 + rows.length * 30;
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.moveTo(420, baseY + 6);
  ctx.lineTo(860, baseY + 6);
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 21px sans-serif';
  ctx.fillText(`当日总值 ${money(st.dayValue)}    共 ${rows.length} 条`, 420, baseY + 38);
  if (st.bestCatch) {
    ctx.fillStyle = '#fff';
    ctx.font = '19px sans-serif';
    ctx.fillText(`最佳渔获：${st.bestCatch.species.name} ${st.bestCatch.weight.toFixed(2)} kg · ${money(st.bestCatch.price)}`, 420, baseY + 68);
  }
  ctx.fillStyle = '#fff';
  ctx.fillText(`历史最佳日 ${money(st.bestDay)}`, 420, baseY + 98);
  ctx.fillStyle = '#ffd23c';
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('按 Enter 开始新的一天', 640, baseY + 140);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,18,30,0.5)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('已暂停', 640, 340);
  ctx.font = '20px sans-serif';
  ctx.fillText('按 P 继续', 640, 380);
  ctx.textAlign = 'left';
}

export function render(ctx, st) {
  const t = st.timeSec;
  const sky = skyAt(st.clockMin);
  drawSky(ctx, st, sky);
  drawWater(ctx, st, sky, t);
  drawDockAndAngler(ctx, st);
  drawLine(ctx, st);
  drawBobber(ctx, st, t);
  drawFightFish(ctx, st, t);
  drawSplashes(ctx, st);
  drawHud(ctx, st);
  drawLog(ctx, st);
  drawTension(ctx, st);
  drawCharge(ctx, st);
  drawMessage(ctx, st);
  if (st.screen === 'title') drawTitle(ctx, st);
  if (st.phase === 'caught' && st.screen === 'play') drawCatchCard(ctx, st);
  if (st.shopOpen && st.screen === 'play') drawShop(ctx, st);
  if (st.screen === 'settle') drawSettle(ctx, st);
  if (st.paused && st.screen === 'play') drawPaused(ctx);
}
