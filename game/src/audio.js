// Golden Hour Fishing — all sound is synthesized with WebAudio.
// No audio files are shipped; the context starts on the first gesture.
let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch { /* no audio on this machine */ }
}

export function setMuted(m) {
  muted = m;
  if (master) master.gain.value = m ? 0 : 0.35;
}

function tone(freq0, freq1, dur, type, vol, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq0, t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, freq1), t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur, vol, filterFreq, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = filterFreq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t0);
}

export function playEvent(events) {
  if (!ctx || muted) return;
  if (events & 1) noise(0.35, 0.25, 1800); // cast whoosh
  if (events & 2) { tone(420, 140, 0.18, 'sine', 0.5); noise(0.12, 0.3, 900); } // plop
  if (events & 4) { tone(880, 880, 0.1, 'square', 0.22); tone(1320, 1320, 0.12, 'square', 0.2, 0.1); } // bite ding
  if (events & 8) tone(300, 700, 0.14, 'triangle', 0.4); // hook set
  if (events & 16) { // catch arpeggio
    [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'triangle', 0.35, i * 0.09));
  }
  if (events & 32) { noise(0.3, 0.5, 500); tone(220, 60, 0.3, 'sawtooth', 0.3); } // snap
  if (events & 64) tone(500, 180, 0.4, 'sine', 0.35); // escape
  if (events & 128) { tone(990, 990, 0.09, 'square', 0.25); tone(1320, 1320, 0.14, 'square', 0.25, 0.08); } // buy coin
  if (events & 256) tone(180, 140, 0.2, 'square', 0.25); // denied
  if (events & 512) { [392, 494, 587, 784].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.3, i * 0.12)); } // settle
  if (events & 1024) { tone(392, 392, 0.12, 'triangle', 0.3); tone(523, 523, 0.14, 'triangle', 0.3, 0.1); } // new day
  if (events & 2048) tone(700, 700, 0.05, 'square', 0.15); // ui click
  if (events & 4096) tone(1400 + Math.random() * 300, 1400, 0.03, 'square', 0.06); // reel click
}
