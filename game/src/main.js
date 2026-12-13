// Golden Hour Fishing — main loop and the playtest / screenshot hooks.
// The world advances on a fixed 1/60 s step: slow frames catch up a few
// steps, fast frames drop the spare time. A press is latched in input.js
// and only cleared when a step reports it consumed, so a press can never
// be swallowed by a frame that runs no step; a press no step uses within
// 350 ms is stale and dropped, and starting a new day clears it too.
import { createWorld, step, buy as buyItem, EV } from './world.js';
import { render } from './render.js';
import { Input } from './input.js';
import { ensureAudio, setMuted, playEvent } from './audio.js';
import { stageShot } from './shots.js';

const DT = 1 / 60;
const PRESS_MAX_AGE_MS = 350;

const params = new URLSearchParams(location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) ? seedParam : (Date.now() % 2147483647);
const shotKind = params.get('shot');

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(720 * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

let world;
if (shotKind) {
  // Staging mode: build the shot scene synchronously, draw it twice, and
  // signal the screenshot script. No loop, no audio, no input.
  world = stageShot(shotKind, seed);
  render(ctx, world.state);
  render(ctx, world.state);
  window.__shotReady = true;
} else {
  world = createWorld(seed);
}

const input = new Input();
input.attach(window);
input.onFirstGesture = () => ensureAudio();

window.__game = {
  state: () => world.state,
  screen: () => world.state.screen,
  buy: (id) => {
    const r = buyItem(world, id);
    if (r.events) playEvent(r.events);
    return r.ok;
  },
};

if (!shotKind) {
  let last = performance.now();
  let acc = 0;
  let lastMuted = world.state.muted;

  function frame(now) {
    const frameDt = Math.min(0.25, (now - last) / 1000);
    last = now;
    input.clearStalePress(now, PRESS_MAX_AGE_MS);
    acc += frameDt;
    let steps = 0;
    let events = 0;
    while (acc >= DT && steps < 5) {
      const actions = input.actions.splice(0);
      const r = step(world, DT, { held: input.held, pressed: input.pressPending, actions });
      events |= r.events;
      if (r.consumedPress) input.clearPress();
      if (r.events & EV.START) input.clearPress();
      acc -= DT;
      steps += 1;
    }
    if (steps >= 5) acc = 0; // slow frame: drop the backlog, never spiral
    if (world.state.muted !== lastMuted) {
      lastMuted = world.state.muted;
      setMuted(lastMuted);
    }
    if (events) playEvent(events);
    render(ctx, world.state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
