export const steps = ['Peel','Grate','Drain','Season','Heat','Fry','Serve'] as const;
export type Stage = typeof steps[number] | 'Welcome' | 'Table';
export type Pancake = { browning: [number, number]; down: 0 | 1; where: 'pan' | 'plate'; flipped: boolean; turnAt: number };
export type Kitchen = {
  stage: Stage;
  peeled: number[];
  potato: number;
  onion: number;
  grated: number;
  moisture: number;
  starch: boolean;
  salt: boolean;
  stirs: number;
  heat: number;
  temperature: number;
  oil: boolean;
  slot: number;
  pancakes: Array<Pancake | null>;
  cream: boolean;
  dill: boolean;
  tea: boolean;
};

export const targetHeat = [22, 126, 177, 229] as const;
export const heatLabels = ['Off','Low','Medium','High'] as const;
export const clamp = (x: number, min = 0, max = 1) => Math.min(max, Math.max(min, x));
export const peelStrokes = 7;
export const onionStrokes = 5;
export const grateStrokes = 14;
export const stirCount = 6;
export const makeKitchen = (stage: 'Welcome' | 'Peel' = 'Welcome'): Kitchen => ({
  stage: stage === 'Peel' ? 'Peel' : 'Welcome', peeled: [0,0,0], potato: 0, onion: 0, grated: 0, moisture: 92, starch: false, salt: false, stirs: 0,
  heat: 0, temperature: 22, oil: false, slot: 0, pancakes: [null,null,null], cream: false, dill: false, tea: false,
});

const validIndex = (index: number, length: number) => Number.isInteger(index) && index >= 0 && index < length;
const validTime = (time: number) => Number.isFinite(time) && time >= 0;
const panStage = (k: Kitchen) => k.stage === 'Heat' || k.stage === 'Fry';

// Discrete actions return false without changing the kitchen when unavailable.
export function selectPotato(k: Kitchen, index: number) {
  if (k.stage !== 'Peel' || !validIndex(index, k.peeled.length)) return false;
  k.potato = index;
  return true;
}
export function peel(k: Kitchen) {
  const amount = k.peeled[k.potato];
  if (k.stage !== 'Peel' || !validIndex(k.potato, k.peeled.length) || amount === undefined || amount >= peelStrokes) return false;
  k.peeled[k.potato] = amount + 1;
  if (k.peeled.every(amount => amount >= peelStrokes)) k.stage = 'Grate';
  else if (k.peeled[k.potato] === peelStrokes) k.potato = k.peeled.findIndex(amount => amount < peelStrokes);
  return true;
}
export function grate(k: Kitchen) {
  if (k.stage !== 'Grate' || k.peeled.some(amount => amount < peelStrokes) || k.grated >= grateStrokes) return false;
  if (k.onion < onionStrokes) k.onion++;
  else if (++k.grated === grateStrokes) k.stage = 'Drain';
  return true;
}
export function setMoisture(k: Kitchen, value: number) {
  if (k.stage !== 'Drain' || !Number.isInteger(value) || value < 20 || value > 92) return false;
  k.moisture = value;
  return true;
}
export function returnStarch(k: Kitchen) {
  if (k.stage !== 'Drain') return false;
  k.starch = true;
  k.stage = 'Season';
  return true;
}
export function addSalt(k: Kitchen) {
  if (k.stage !== 'Season' || !k.starch || k.salt) return false;
  k.salt = true;
  return true;
}
export function mix(k: Kitchen) {
  if (k.stage !== 'Season' || !k.starch || !k.salt || k.stirs >= stirCount) return false;
  if (++k.stirs === stirCount) k.stage = 'Heat';
  return true;
}
export function setHeat(k: Kitchen, heat: number) {
  if (!panStage(k) || !validIndex(heat, targetHeat.length)) return false;
  k.heat = heat;
  return true;
}
export function addOil(k: Kitchen) {
  if (k.stage !== 'Heat' || k.oil) return false;
  k.oil = true;
  return true;
}
export function selectSlot(k: Kitchen, slot: number) {
  if (k.stage !== 'Fry' || !validIndex(slot, k.pancakes.length)) return false;
  k.slot = slot;
  return true;
}
export function spoon(k: Kitchen, slot: number, now: number) {
  // A cold or switched-off pan is playable. It browns slowly or not at all.
  if (!panStage(k) || !k.oil || !validIndex(slot, k.pancakes.length) || k.pancakes[slot] !== null || !validTime(now)) return false;
  k.stage = 'Fry';
  k.pancakes[slot] = { browning: [0,0], down: 0, where: 'pan', flipped: false, turnAt: now };
  const free = k.pancakes.findIndex(p => p === null);
  k.slot = free < 0 ? slot : free;
  return true;
}
const fryingPiece = (k: Kitchen, slot: number) =>
  k.stage === 'Fry' && validIndex(slot, k.pancakes.length) ? k.pancakes[slot] : undefined;
export function turn(k: Kitchen, slot: number, now: number) {
  const p = fryingPiece(k, slot);
  if (p?.where !== 'pan' || !validTime(now) || now < p.turnAt) return false;
  p.down = p.down === 0 ? 1 : 0;
  p.flipped = true;
  p.turnAt = now;
  return true;
}
export function movePancake(k: Kitchen, slot: number, where: Pancake['where']) {
  const p = fryingPiece(k, slot);
  if (!p || (where !== 'pan' && where !== 'plate') || p.where === where) return false;
  p.where = where;
  return true;
}
export function replacePancake(k: Kitchen, slot: number) {
  if (fryingPiece(k, slot)?.where !== 'plate') return false;
  k.pancakes[slot] = null;
  return true;
}
export const allPlated = (k: Kitchen) => k.pancakes.length === 3 && k.pancakes.filter(p => p?.where === 'plate').length === 3;
export function serve(k: Kitchen) {
  if (k.stage !== 'Fry' || !allPlated(k)) return false;
  k.heat = 0;
  k.stage = 'Serve';
  return true;
}
export function garnish(k: Kitchen, item: 'cream' | 'dill' | 'tea') {
  if (k.stage !== 'Serve') return false;
  if (item === 'dill') k.dill = !k.dill;
  else if ((item === 'cream' || item === 'tea') && !k[item]) k[item] = true;
  else return false;
  return true;
}
export function finish(k: Kitchen) {
  if (k.stage !== 'Serve' || !k.cream || !k.tea) return false;
  k.stage = 'Table';
  return true;
}
export const visibleSide = (p: Pancake) => p.flipped ? p.browning[1 - p.down]! : 0;
export const preferredMoisture = (k: Kitchen) => k.moisture >= 42 && k.moisture <= 64;
export const colour = (n: number) => n >= 1.53 ? 'Dark' : n >= .79 ? 'Golden' : n >= .41 ? 'Light gold' : 'Pale';

export function advanceHeat(k: Kitchen, seconds: number) {
  if (!panStage(k) || !validTime(seconds) || seconds === 0) return;
  const target = targetHeat[k.heat] ?? 22;
  const start = k.temperature;
  const at = (t: number) => target + (start - target) * Math.exp(-t / 5.2);
  k.temperature = at(seconds);
  if (!k.pancakes.some(piece => piece?.where === 'pan')) return;

  // Separate the zero-rate interval at the 100-degree threshold.
  let lo = 0, hi = seconds;
  if (start <= 100 && k.temperature <= 100) return;
  if ((start < 100) !== (k.temperature < 100)) {
    const crossing = -5.2 * Math.log((100 - target) / (start - target));
    if (start < 100) lo = crossing;
    else hi = crossing;
  }

  const thermal = (temperature: number) => Math.pow(Math.max(0, (temperature - 100) / 77), 1.65);
  // Past 140 s the remaining temperature transient is less than 5e-10 degrees
  // over the authored range. Integrate the steady-state tail in one operation.
  const limit = Math.min(hi, 140);
  let exposure = Math.max(0, hi - Math.max(lo, limit)) * thermal(target);
  while (lo < limit) {
    const step = Math.min(.5, limit - lo);
    const midpoint = lo + step / 2;
    const offset = step * Math.sqrt(3 / 5) / 2;
    exposure += step * (5 * thermal(at(midpoint - offset)) +
      8 * thermal(at(midpoint)) + 5 * thermal(at(midpoint + offset))) / 18;
    lo += step;
  }
  const increment = .027 * (1 - Math.max(0, k.moisture - 57) * .011) * exposure;
  for (const piece of k.pancakes) {
    if (piece?.where !== 'pan') continue;
    piece.browning[piece.down] = Math.min(2.2, piece.browning[piece.down] + increment);
  }
}
export function assessment(k: Kitchen) {
  const values = k.pancakes.flatMap(p => p?.browning ?? []);
  const pale = values.some(n => n < .62);
  const dark = values.some(n => n >= 1.53);
  const golden = values.length === 6 && values.every(n => n >= .79 && n < 1.53);
  return [
    ['Colour', dark ? 'Some sides browned deeply. Lower the heat a notch if the edges darken too quickly.' : pale ? 'Some sides stayed pale. Leave them until the edges turn golden before lifting.' : golden ? 'Golden on both sides, with deeper colour at the edges.' : 'Light golden patches across the plate. A little longer in the pan would even the colour.'],
    ['Crispness', pale ? 'The pale sides will be soft. Give each side time against the pan.' : dark ? 'The darkest edges may taste bitter. Turn them while they are still golden.' : preferredMoisture(k) ? 'Thin, crisp edges around a tender centre.' : 'The edges could be crisper. Adjust the drainage before mixing.'],
    ['Consistency', k.moisture > 64 ? 'The mixture was wet and spread in the pan.' : k.moisture < 42 ? 'The mixture was dry and the edges may crumble.' : 'The settled starch holds the grated potato together.'],
  ] as const;
}
