// Golden Hour Fishing — deterministic staging for the four screenshots.
// Each shot builds a fresh world from its seed and plays it with the real
// fixed-step world logic (charge, cast, wait, hook, fight), so every shot
// is a genuine render of the game, not a mock-up. The charge values below
// were picked by searching the seeded outcomes in Node; see the search log.
import { createWorld, step } from './world.js';

const DT = 1 / 60;

// Charges (as hold steps: each fixed step adds 1/66 of a full charge) and
// hook delays that reproduce the four required screenshots (seed in
// parens). The delay is how many steps of the 1.3 s bite window pass
// before the strike — the nibble draws in between decide which fish is
// on the line.
export const SHOT_PARAMS = {
  fight: { steps: [64, 61], delays: [30, 22], freezeSteps: 52, freezeDelay: 0 }, // seed 1302
  catch: { steps: 59, delay: 37 }, // seed 1303
  settle: { steps: [46, 59, 45, 46, 51, 41] }, // seed 1304
};

// Charge for exactly `steps` fixed steps, then release the cast.
function chargeAndRelease(world, input, steps) {
  const st = world.state;
  input.held = true;
  let guard = 0;
  while (st.phase !== 'charging' && guard++ < 600) stepN(world, input);
  stepN(world, input, steps);
  input.held = false;
  stepN(world, input, 1); // release -> the rod throws
}

function stepN(world, input, n = 1) {
  let events = 0;
  for (let i = 0; i < n; i += 1) {
    const r = step(world, DT, input);
    events |= r.events;
    if (r.consumedPress) input.pressed = false;
  }
  return events;
}

function pressButton(world, input) {
  input.pressed = true;
  stepN(world, input, 1);
  input.pressed = false;
}

function startDay(world, input) {
  input.actions = ['enter'];
  stepN(world, input, 1);
  input.actions = [];
}

// Play one full cast from the idle phase: charge `steps` fixed steps,
// release, wait for the bite, strike after `hookDelay` steps of the bite
// window, and fight with the hold-under-68 policy until the fish is
// landed (or lost). Returns the catch or null.
export function autoCatch(world, input, steps, hookDelay = 0) {
  const st = world.state;
  if (st.phase === 'caught') pressButton(world, input);
  if (st.phase !== 'idle') return null;
  chargeAndRelease(world, input, steps);
  let guard = 0;
  while (st.phase !== 'bite' && guard++ < 60 * 30) stepN(world, input);
  if (st.phase !== 'bite') return null;
  stepN(world, input, hookDelay);
  if (st.phase !== 'bite') return null;
  pressButton(world, input); // hook
  if (st.phase !== 'fighting') return null;
  guard = 0;
  while (st.phase === 'fighting' && guard++ < 60 * 180) {
    input.held = st.tension < 68;
    stepN(world, input);
  }
  input.held = false;
  if (st.phase === 'caught') return st.lastCatch;
  return null;
}

// Same opening as autoCatch, but stop mid-fight the first step the tension
// sits in the yellow band while the fish surges at the surface.
export function autoFightFreeze(world, input, steps, hookDelay = 0) {
  const st = world.state;
  if (st.phase === 'caught') pressButton(world, input);
  if (st.phase !== 'idle') return false;
  chargeAndRelease(world, input, steps);
  let guard = 0;
  while (st.phase !== 'bite' && guard++ < 60 * 30) stepN(world, input);
  if (st.phase !== 'bite') return false;
  stepN(world, input, hookDelay);
  if (st.phase !== 'bite') return false;
  pressButton(world, input);
  if (st.phase !== 'fighting') return false;
  guard = 0;
  while (st.phase === 'fighting' && guard++ < 60 * 180) {
    input.held = st.tension < 68;
    stepN(world, input);
    if (st.phase === 'fighting' && st.fish && st.fish.surging
      && st.tension >= 55 && st.tension <= 85) {
      input.held = false;
      return true;
    }
  }
  input.held = false;
  return false;
}

// Cast once and step until the day settles at 18:00.
export function autoCastToSettle(world, input, steps) {
  const st = world.state;
  if (st.phase === 'caught') pressButton(world, input);
  if (st.phase !== 'idle') return st.screen === 'settle';
  chargeAndRelease(world, input, steps);
  let guard = 0;
  while (st.screen !== 'settle' && guard++ < 60 * 180) {
    if (st.phase === 'bite') pressButton(world, input);
    else if (st.phase === 'fighting') { input.held = st.tension < 68; stepN(world, input); continue; }
    else if (st.phase === 'caught') pressButton(world, input);
    stepN(world, input);
  }
  input.held = false;
  return st.screen === 'settle';
}

// Stage one of the four named shots. Returns the world, frozen mid-scene.
export function stageShot(kind, seed) {
  const world = createWorld(seed);
  const input = { held: false, pressed: false, actions: [] };
  if (kind === 'start') return world; // title over the dawn lake
  startDay(world, input);
  if (kind === 'fight') {
    const p = SHOT_PARAMS.fight;
    for (let i = 0; i < p.steps.length; i += 1) autoCatch(world, input, p.steps[i], p.delays[i]);
    autoFightFreeze(world, input, p.freezeSteps, p.freezeDelay);
    return world;
  }
  if (kind === 'catch') {
    autoCatch(world, input, SHOT_PARAMS.catch.steps, SHOT_PARAMS.catch.delay);
    return world;
  }
  if (kind === 'settle') {
    for (const s of SHOT_PARAMS.settle.steps) autoCatch(world, input, s);
    world.state.clockMin = 17 * 60 + 55;
    autoCastToSettle(world, input, 46);
    return world;
  }
  return world;
}
