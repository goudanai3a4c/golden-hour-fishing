// Golden Hour Fishing — the world: state machine, clock, shop, settlement.
// step(dt, input) advances the world by one fixed step. input = { held,
// pressed, actions[] }. It returns { events, consumedPress } — the event
// bitmask is for sound, and consumedPress tells the main loop the latched
// press was really used, so a press is never cleared before a step sees it.
import {
  DAY, CAST, BITE, FIGHT, SHOP, WATER, DOCK,
  depthAt, startDistanceM, isGoldenHour, fmtClock, money,
} from './config.js';
import { mulberry32, subSeed, range } from './random.js';
import { rollFish, makeAmbient, stepAmbient } from './fish.js';

export const EV = {
  CAST: 1, SPLASH: 2, BITE: 4, HOOK: 8, CATCH: 16, SNAP: 32,
  ESCAPE: 64, BUY: 128, DENY: 256, SETTLE: 512, START: 1024,
  CLICK: 2048, REEL: 4096,
};

export function loadBestDay() {
  try {
    const v = Number(localStorage.getItem('ghf-best-day'));
    return Number.isFinite(v) && v > 0 ? v : 0;
  } catch { return 0; }
}

export function saveBestDay(v) {
  try { localStorage.setItem('ghf-best-day', String(v)); } catch { /* offline play */ }
}

export function createWorld(seed) {
  const world = {
    seed,
    // One stream for everything a cast decides: the wait, the nibble dips
    // of the bite window, then the species and the weight. The fight and
    // the visuals run on their own streams so they never shift a cast.
    rngCast: mulberry32(subSeed(seed, 47931)),
    rngFight: mulberry32(subSeed(seed, 0x85eb)),
    rngFx: mulberry32(subSeed(seed, 0xc2b2)),
    state: null,
  };
  world.state = freshState(world);
  return world;
}

function freshState(world) {
  return {
    screen: 'title',
    phase: 'idle',
    clockMin: DAY.startMin,
    cash: 0,
    dayValue: 0,
    catches: [],
    bestDay: loadBestDay(),
    bestCatch: null,
    charge: 0,
    castDist: 0,
    castDepth: 0,
    bobberX: 0,
    bobberY: WATER.surfaceY,
    flyT: 0,
    waitTimer: 0,
    biteTimer: 0,
    biteDip: 0,
    fish: null,
    tension: 0,
    overT: 0,
    underT: 0,
    shopOpen: false,
    paused: false,
    muted: false,
    upgrades: { line: false, bait: false, rod: false },
    lastCatch: null,
    message: '',
    messageT: 0,
    splashes: [],
    ambient: makeAmbient(world.rngFx, 7, WATER.surfaceY, 700),
    timeSec: 0,
    settleShown: false,
  };
}

function say(state, msg) {
  state.message = msg;
  state.messageT = 3.2;
}

function rollWait(world) {
  const st = world.state;
  let w = BITE.waitMin + world.rngCast() * (BITE.waitMax - BITE.waitMin);
  if (st.upgrades.bait) w *= BITE.baitWaitMult;
  if (isGoldenHour(st.clockMin)) w *= BITE.goldenWaitMult;
  return w;
}

function addSplash(state, x, y, n, big, rng) {
  const r = rng || Math.random;
  for (let i = 0; i < n; i += 1) {
    state.splashes.push({
      x: x + (r() - 0.5) * 26,
      y,
      vx: (r() - 0.5) * 90,
      vy: -(40 + r() * (big ? 130 : 70)),
      life: 0.5 + r() * 0.4,
      max: 0.9,
    });
  }
  if (state.splashes.length > 90) state.splashes.splice(0, state.splashes.length - 90);
}

function startDay(world) {
  const keepBest = world.state.bestDay;
  const keepMuted = world.state.muted;
  world.state = freshState(world);
  world.state.bestDay = keepBest;
  world.state.muted = keepMuted;
  world.state.screen = 'play';
  return EV.START;
}

function doSettle(world) {
  const st = world.state;
  st.screen = 'settle';
  st.phase = 'idle';
  st.fish = null;
  st.shopOpen = false;
  st.settleShown = true;
  if (st.dayValue > st.bestDay) {
    st.bestDay = st.dayValue;
    saveBestDay(st.bestDay);
  }
  return EV.SETTLE;
}

function landCatch(world) {
  const st = world.state;
  const f = st.fish;
  const entry = {
    species: f.species,
    weight: Math.round(f.weight * 100) / 100,
    price: f.price,
  };
  st.catches.push(entry);
  st.cash += entry.price;
  st.dayValue += entry.price;
  if (!st.bestCatch || entry.price > st.bestCatch.price) st.bestCatch = entry;
  st.lastCatch = entry;
  st.clockMin += DAY.catchBonusMin;
  st.phase = 'caught';
  st.fish = null;
  st.tension = 0;
  addSplash(st, st.bobberX, WATER.surfaceY, 10, true, world.rngFx);
  return EV.CATCH;
}

function updateFight(world, dt, held) {
  const st = world.state;
  const f = st.fish;
  // Surges come in bursts on their own stream.
  if (f.surgeT > 0) {
    f.surgeT -= dt;
    f.surging = f.surgeT > 0;
  } else {
    f.nextSurge -= dt;
    if (f.nextSurge <= 0) {
      f.surgeT = range(world.rngFight, FIGHT.surgeDurMin, FIGHT.surgeDurMax);
      f.nextSurge = range(world.rngFight, FIGHT.surgeEveryMin, FIGHT.surgeEveryMax);
      f.surging = true;
    }
  }
  f.surfacing = f.surging || f.stamina < 20;

  if (held) {
    st.tension += (FIGHT.tensionRiseBase + FIGHT.tensionRisePerStrength * f.species.strength
      + (f.surging ? FIGHT.tensionSurgeRise : 0)) * dt;
    const speed = FIGHT.reelSpeed
      * (f.stamina < FIGHT.tiredBelow ? FIGHT.tiredMult : 1)
      * (f.surging ? 0.4 : 1);
    f.distM -= speed * dt;
    f.stamina -= (FIGHT.staminaDrainBase + FIGHT.staminaDrainPerStrength * f.species.strength) * dt;
    if (f.stamina < 0) f.stamina = 0;
  } else {
    st.tension -= FIGHT.tensionFall * dt;
    f.distM += (FIGHT.driftBack + 2 * f.species.strength) * dt;
    f.stamina = Math.min(f.maxStamina, f.stamina + FIGHT.staminaRegen * dt);
  }
  if (st.tension < 0) st.tension = 0;
  if (st.tension > 120) st.tension = 120;
  if (f.distM < 0) f.distM = 0;

  // Splash while the fish breaks the surface.
  if (f.surfacing && world.rngFx() < dt * 14) {
    addSplash(st, f.x, WATER.surfaceY + 2, 2, false, world.rngFx);
  }

  const snapAt = st.upgrades.line ? 100 : FIGHT.snapAt;
  if (st.tension > snapAt) {
    st.overT += dt;
    if (st.overT >= FIGHT.snapHold) {
      st.phase = 'idle';
      st.fish = null;
      st.tension = 0;
      say(st, '线断了！鱼跑了……');
      return EV.SNAP;
    }
  } else {
    st.overT = 0;
  }
  if (st.tension < FIGHT.slackBelow) {
    st.underT += dt;
    if (st.underT >= FIGHT.slackHold) {
      st.phase = 'idle';
      st.fish = null;
      st.tension = 0;
      say(st, '线太松，鱼脱钩了……');
      return EV.ESCAPE;
    }
  } else {
    st.underT = 0;
  }
  if (f.distM <= FIGHT.catchWithinM) return landCatch(world);
  return 0;
}

export function buy(world, id) {
  const st = world.state;
  const item = SHOP.find((s) => s.id === id);
  if (!item || !st.shopOpen) return { ok: false, events: 0 };
  if (st.upgrades[id]) {
    say(st, `${item.name}已经买过了`);
    return { ok: false, events: EV.DENY };
  }
  if (st.cash < item.price) {
    say(st, `钱不够：${item.name}要 ${money(item.price)}`);
    return { ok: false, events: EV.DENY };
  }
  st.cash -= item.price;
  st.upgrades[id] = true;
  say(st, `已购买${item.name}！`);
  return { ok: true, events: EV.BUY };
}

// Advance the world one fixed step. Returns { events, consumedPress }.
export function step(world, dt, input) {
  const st = world.state;
  let events = 0;
  let consumedPress = false;
  const actions = input.actions || [];
  st.timeSec += dt;
  if (st.messageT > 0) st.messageT -= dt;
  // Splashes and ambient fish always animate.
  for (const p of st.splashes) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 320 * dt;
    p.life -= dt;
  }
  st.splashes = st.splashes.filter((p) => p.life > 0);
  stepAmbient(st.ambient, dt, WATER.surfaceY, 700);

  // Title and settlement screens: only Enter starts a new day.
  if (st.screen !== 'play') {
    if (actions.includes('enter')) {
      events |= startDay(world);
      consumedPress = true;
    }
    return { events, consumedPress };
  }

  // Paused: only P resumes (R restarts the day too).
  if (st.paused) {
    if (actions.includes('p')) { st.paused = false; events |= EV.CLICK; }
    if (actions.includes('r')) { events |= startDay(world); consumedPress = true; }
    return { events, consumedPress };
  }

  // The shop freezes the lake while it is open.
  if (st.shopOpen) {
    if (actions.includes('b')) { st.shopOpen = false; events |= EV.CLICK; }
    for (const a of actions) {
      const item = SHOP.find((s) => s.key === a);
      if (item) events |= buy(world, item.id).events;
    }
    if (actions.includes('r')) { events |= startDay(world); consumedPress = true; }
    return { events, consumedPress };
  }

  for (const a of actions) {
    if (a === 'b') { st.shopOpen = true; events |= EV.CLICK; }
    else if (a === 'p') { st.paused = true; events |= EV.CLICK; }
    else if (a === 'r') { events |= startDay(world); consumedPress = true; return { events, consumedPress }; }
    else if (a === 'm') { st.muted = !st.muted; events |= EV.CLICK; }
  }
  if (st.shopOpen || st.paused) return { events, consumedPress };

  const held = !!input.held;
  const pressed = !!input.pressed;

  switch (st.phase) {
    case 'idle': {
      if (held) {
        st.phase = 'charging';
        st.charge = 0;
      }
      break;
    }
    case 'charging': {
      // Releasing throws at the charge already built: the release step
      // itself adds no charge, so a hold of N steps always casts at N/66.
      if (!held) {
        const span = CAST.distMax - CAST.distMin;
        st.castDist = CAST.distMin + st.charge * span * (st.upgrades.rod ? 1.3 : 1);
        st.castDepth = depthAt(st.castDist);
        st.bobberX = DOCK.x1 + st.castDist;
        st.bobberY = WATER.surfaceY;
        st.flyT = 0;
        st.phase = 'flying';
        events |= EV.CAST;
      } else {
        st.charge = Math.min(1, st.charge + dt / CAST.chargeTime);
      }
      break;
    }
    case 'flying': {
      st.flyT += dt / CAST.flyTime;
      const t = Math.min(1, st.flyT);
      const tx = DOCK.x1 + st.castDist;
      st.bobberX = DOCK.rodTipX + (tx - DOCK.rodTipX) * t;
      st.bobberY = DOCK.rodTipY + (WATER.surfaceY - DOCK.rodTipY) * t - Math.sin(Math.PI * t) * 110;
      if (st.flyT >= 1) {
        st.bobberX = DOCK.x1 + st.castDist;
        st.bobberY = WATER.surfaceY;
        st.phase = 'waiting';
        st.waitTimer = rollWait(world);
        addSplash(st, st.bobberX, WATER.surfaceY, 6, false, world.rngFx);
        events |= EV.SPLASH;
      }
      break;
    }
    case 'waiting': {
      st.clockMin += dt * DAY.clockRate;
      if (st.clockMin >= DAY.endMin) { events |= doSettle(world); break; }
      st.waitTimer -= dt;
      if (st.waitTimer <= 0) {
        st.phase = 'bite';
        st.biteTimer = BITE.window;
        events |= EV.BITE;
      }
      break;
    }
    case 'bite': {
      st.clockMin += dt * DAY.clockRate;
      if (st.clockMin >= DAY.endMin) { events |= doSettle(world); break; }
      // The fish nibbles: each step draws how deep the bobber dips, so the
      // bobber bobs irregularly while the window is open.
      st.biteDip = world.rngCast();
      st.biteTimer -= dt;
      if (pressed) {
        const rolled = rollFish(world.rngCast, st.castDepth, st.clockMin, st.upgrades.bait);
        st.fish = {
          species: rolled.species,
          weight: rolled.weight,
          price: rolled.price,
          stamina: rolled.species.stamina,
          maxStamina: rolled.species.stamina,
          distM: startDistanceM(st.castDepth),
          surgeT: 0,
          surging: false,
          nextSurge: range(world.rngFight, 1.2, 3.0),
          surfacing: false,
          x: st.bobberX,
        };
        st.tension = FIGHT.tensionStart;
        st.overT = 0;
        st.underT = 0;
        st.phase = 'fighting';
        consumedPress = true;
        events |= EV.HOOK;
      } else if (st.biteTimer <= 0) {
        st.phase = 'waiting';
        st.waitTimer = rollWait(world);
        say(st, '慢了一步，鱼跑了……');
        events |= EV.ESCAPE;
      }
      break;
    }
    case 'fighting': {
      st.clockMin += dt * DAY.clockRate;
      if (st.clockMin >= DAY.endMin) { events |= doSettle(world); break; }
      const f = st.fish;
      f.x = st.bobberX + Math.sin(st.timeSec * 7) * 26;
      events |= updateFight(world, dt, held);
      if (held && st.phase === 'fighting' && (st.timeSec * 10 | 0) !== ((st.timeSec - dt) * 10 | 0)) events |= EV.REEL;
      break;
    }
    case 'caught': {
      if (pressed) {
        consumedPress = true;
        st.phase = 'idle';
        st.lastCatch = null;
        if (st.clockMin >= DAY.endMin) events |= doSettle(world);
      }
      break;
    }
    default:
      break;
  }
  return { events, consumedPress };
}

// Read-only summary for the HUD, the log panel and the settlement screen.
export function summary(state) {
  return {
    screen: state.screen,
    phase: state.phase,
    clock: fmtClock(state.clockMin),
    clockMin: state.clockMin,
    cash: Math.round(state.cash * 100) / 100,
    dayValue: Math.round(state.dayValue * 100) / 100,
    catches: state.catches.length,
    bestDay: state.bestDay,
  };
}
