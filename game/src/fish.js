// Fish: which species bites, how heavy it is, what it is worth.
// One rng draw picks the species, one draw sets the weight. They come
// from the world's single cast stream, in order: the wait, one dip per
// step of the bite window, then the species and the weight — so when the
// angler strikes inside the window changes which fish is on the line.
import { SPECIES, isGoldenHour } from './config.js';
import { pickWeighted } from './random.js';

// Weight of one species at this depth: highest near the middle of its band,
// fading to nothing at the edges. Rare fish start low; golden hour and
// quality bait lift the rare ones.
export function speciesWeight(sp, depth, golden, hasBait) {
  const mid = (sp.depthMin + sp.depthMax) / 2;
  const half = (sp.depthMax - sp.depthMin) / 2;
  const d = Math.abs(depth - mid) / half;
  if (d >= 1) return 0;
  let w = sp.base * (1 - d * d);
  if (golden) w *= sp.golden;
  else if (sp.id === 'koi' || sp.id === 'trout') w *= 0.25;
  if (hasBait && (sp.id === 'koi' || sp.id === 'trout')) w *= 1.8;
  return w;
}

export function pickSpecies(rng, depth, clockMin, hasBait) {
  const golden = isGoldenHour(clockMin);
  const sp = pickWeighted(rng, SPECIES, (s) => speciesWeight(s, depth, golden, hasBait));
  return sp;
}

// Weight inside the species range, square-biased so most fish run small.
// Deeper water holds bigger fish: the depth lift stretches the draw, and
// it never exceeds 1, so the weight never clamps at the top of the range.
export function makeWeight(rng, sp, depth) {
  const u = rng();
  const lift = 0.5 + 0.5 * depth;
  const w01 = Math.min(1, u * u * lift);
  return sp.wMin + (sp.wMax - sp.wMin) * w01;
}

export function priceOf(sp, weightKg) {
  return Math.round(weightKg * sp.price * 100) / 100;
}

// Roll one whole fish for a hook at this depth and hour.
export function rollFish(rng, depth, clockMin, hasBait) {
  const sp = pickSpecies(rng, depth, clockMin, hasBait);
  const weight = makeWeight(rng, sp, depth);
  return { species: sp, weight, price: priceOf(sp, weight) };
}

// Ambient fish shadows drifting under the surface, purely decorative.
// They use their own stream so they never touch gameplay draws.
export function makeAmbient(rng, count, surfaceY, bedY) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      x: 260 + rng() * 980,
      y: surfaceY + 30 + rng() * (bedY - surfaceY - 60),
      len: 14 + rng() * 26,
      speed: (6 + rng() * 14) * (rng() < 0.5 ? 1 : -1),
      wob: rng() * Math.PI * 2,
      shade: 0.10 + rng() * 0.12,
    });
  }
  return out;
}

export function stepAmbient(fish, dt, surfaceY, bedY) {
  for (const f of fish) {
    f.x += f.speed * dt;
    f.wob += dt * 2;
    if (f.x < 250) { f.x = 250; f.speed = Math.abs(f.speed); }
    if (f.x > 1270) { f.x = 1270; f.speed = -Math.abs(f.speed); }
    if (f.y < surfaceY + 18) f.y = surfaceY + 18;
    if (f.y > bedY - 12) f.y = bedY - 12;
  }
}
