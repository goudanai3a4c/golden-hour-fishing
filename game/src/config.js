// Golden Hour Fishing — all tuning constants in one place.
// Canvas is a fixed 1280x720 logical stage; the page scales it to the window.
export const VIEW = { W: 1280, H: 720 };

// Water: the lake surface line and the lake bed.
export const WATER = {
  surfaceY: 430,
  bedY: 700,
};

// The angler stands on the dock on the left; the rod tip is where the line starts.
export const DOCK = {
  x0: 0,
  x1: 250,
  deckY: 408,
  rodTipX: 212,
  rodTipY: 296,
  anglerX: 168,
  anglerY: 408,
};

// One in-game day runs 06:00 -> 18:00 (minutes since midnight).
export const DAY = {
  startMin: 6 * 60,
  endMin: 18 * 60,
  // The clock only moves while the line is in the water or a fish is on:
  // game-minutes gained per real second of those phases.
  clockRate: 2,
  // Handling a landed fish costs twelve minutes of the day.
  catchBonusMin: 12,
  // Golden hour: before 07:00 or from 17:00 on — rare fish bite more.
  goldenBeforeMin: 7 * 60,
  goldenAfterMin: 17 * 60,
};

// Casting: hold Space / mouse to charge (1.1 s to full), release to throw.
export const CAST = {
  chargeTime: 1.1,
  distMin: 120, // px from the dock edge
  distMax: 640, // px from the dock edge, before the long-rod bonus
  flyTime: 0.55, // s the bobber spends in the air
};

// Depth (0..1) from cast distance in px. Under 300 px is shallow water,
// past 480 px is deep water.
export function depthAt(distPx) {
  const t = Math.max(0, Math.min(1, (distPx - CAST.distMin) / (CAST.distMax - CAST.distMin)));
  return Math.max(0.05, Math.min(1, 0.15 + 0.85 * Math.pow(t, 1.2)));
}

// Waiting for a bite.
export const BITE = {
  waitMin: 2.0,
  waitMax: 7.5,
  window: 1.3, // s to hook after the bite shows
  baitWaitMult: 0.5, // quality bait halves the wait
  goldenWaitMult: 0.7, // golden hour shortens the wait
};

// The fight: tension 0..120, stamina per species. Hold to reel, release to
// let the tension fall back and the fish swim off.
export const FIGHT = {
  reelSpeed: 34, // metres of line per second while holding
  tiredMult: 1.8, // reel multiplier once the fish is tired (stamina < 30)
  tiredBelow: 30,
  driftBack: 6, // +2 per strength, metres per second while not holding
  tensionStart: 30,
  tensionRiseBase: 30, // per second while holding
  tensionRisePerStrength: 8, // per second while holding, per strength point
  tensionSurgeRise: 55, // extra per second while the fish surges
  tensionFall: 50, // per second while released
  staminaDrainBase: 5, // per second while holding
  staminaDrainPerStrength: 2,
  staminaRegen: 4, // per second while released
  snapAt: 92, // braided line raises this to 100
  snapHold: 0.55, // s over the line before it snaps
  slackBelow: 14,
  slackHold: 2.2, // s under the line before the hook slips out
  catchWithinM: 26, // fish inside this distance is landed
  surgeEveryMin: 2.0, // s between surges, roughly
  surgeEveryMax: 5.0,
  surgeDurMin: 0.6,
  surgeDurMax: 1.4,
};

// How far out the fish starts, in metres, from the depth of the cast.
export function startDistanceM(depth) {
  return 20 + depth * 60;
}

// Seven species: depth band, weight range, price per kg, fight strength,
// stamina, base pick weight and golden-hour multiplier.
export const SPECIES = [
  { id: 'bluegill', name: '蓝鳃太阳鱼', short: '蓝鳃', depthMin: 0.05, depthMax: 0.5, wMin: 0.1, wMax: 0.4, price: 6, strength: 1, stamina: 26, base: 1.0, golden: 1.0, color: '#e8a13c' },
  { id: 'perch', name: '黄鲈', short: '黄鲈', depthMin: 0.15, depthMax: 0.6, wMin: 0.2, wMax: 0.6, price: 8, strength: 1, stamina: 30, base: 1.0, golden: 1.0, color: '#d8c93a' },
  { id: 'crappie', name: '黑克拉比', short: '克拉比', depthMin: 0.3, depthMax: 0.7, wMin: 0.3, wMax: 0.9, price: 10, strength: 2, stamina: 38, base: 0.9, golden: 1.0, color: '#9aa7b8' },
  { id: 'bass', name: '大口黑鲈', short: '黑鲈', depthMin: 0.35, depthMax: 0.8, wMin: 0.5, wMax: 2.5, price: 14, strength: 3, stamina: 55, base: 0.9, golden: 1.0, color: '#5f8f5a' },
  { id: 'trout', name: '虹鳟', short: '虹鳟', depthMin: 0.45, depthMax: 0.9, wMin: 0.4, wMax: 2.0, price: 18, strength: 3, stamina: 60, base: 0.8, golden: 1.6, color: '#e07890' },
  { id: 'catfish', name: '沟鲶', short: '鲶鱼', depthMin: 0.65, depthMax: 1.0, wMin: 1.0, wMax: 6.0, price: 12, strength: 4, stamina: 85, base: 0.9, golden: 1.0, color: '#7d7468' },
  { id: 'koi', name: '金锦鲤', short: '锦鲤', depthMin: 0.7, depthMax: 1.0, wMin: 0.8, wMax: 3.0, price: 40, strength: 5, stamina: 100, base: 0.25, golden: 1.1, color: '#f2b705' },
];

// Tackle shop (B to open, 1/2/3 to buy).
export const SHOP = [
  { id: 'line', key: '1', name: '编织线', desc: '断线阈值 92 → 100', price: 25 },
  { id: 'bait', key: '2', name: '优质饵', desc: '咬钩等一半，稀有鱼更多', price: 30 },
  { id: 'rod', key: '3', name: '长抛竿', desc: '抛竿距离 +30%', price: 40 },
];

// Sky palettes by time of day: [top, horizon, sun, water].
export const SKY = [
  { at: 6.0, top: '#f7b8c4', mid: '#fcd9a8', low: '#ffe9c9', sun: '#ffd9a0', water: '#c98d7a' },
  { at: 9.0, top: '#7ec3ee', mid: '#bfe3f7', low: '#e8f4fb', sun: '#fff3c4', water: '#4d8fb5' },
  { at: 12.0, top: '#3f9be0', mid: '#8ecdf2', low: '#d8eefb', sun: '#fff8d0', water: '#2f7fae' },
  { at: 15.0, top: '#5aa8e0', mid: '#a8d4ef', low: '#f2e3b8', sun: '#ffe9a8', water: '#3d86a8' },
  { at: 17.0, top: '#e8863c', mid: '#f7b267', low: '#ffd9a0', sun: '#ffcf7d', water: '#b06a45' },
  { at: 18.0, top: '#c65a6e', mid: '#e88a5a', low: '#f7b267', sun: '#ff9e5e', water: '#8a4a52' },
];

export function isGoldenHour(clockMin) {
  return clockMin < DAY.goldenBeforeMin || clockMin >= DAY.goldenAfterMin;
}

export function fmtClock(clockMin) {
  const m = Math.floor(clockMin);
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function money(n) {
  return `$${n.toFixed(2)}`;
}
