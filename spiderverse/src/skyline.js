// A city to stand behind a scene: streets of small, varied buildings with set-back tops, stair huts and water tanks.
// Only numbers are made here, so it can be tested alone; bench.js turns them into meshes.

const MATERIALS = [
  { surface: 'brick', settings: { uBrick: '#a65a48', uBays: 2.6, uCover: 0, uMissing: 0 } },
  { surface: 'brick', settings: { uBrick: '#8a4a42', uBays: 2.4, uCover: 0, uMissing: 0 } },
  { surface: 'concrete', settings: { uConcrete: '#c4b4a2', uBays: 2.6, uCracks: 0 } },
  { surface: 'concrete', settings: { uConcrete: '#8f8a90', uBays: 3.0, uCracks: 0 } },
  { surface: 'stone', settings: { uStone: '#b79c84', uBays: 2.8 } },
  { surface: 'glass', settings: { uLit: 0.18 } },
];
const TANK = { surface: 'brick', settings: { uBrick: '#6b4a3c', uBays: 0, uCover: 0, uMissing: 0 } };
const LOT = 13, STREET = 7, LOTS_PER_BLOCK = 4;

/** Repeatable random numbers 0..1. */
function dice(seed) {
  let state = seed >>> 0;
  return () => {
    state = state + 0x6d2b79f5 >>> 0;
    let t = Math.imul(state ^ state >>> 15, 1 | state);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

/**
 * Buildings on a street grid between `near` and `far` metres behind the scene (toward -z), `width` metres wide, ground at `ground`.
 * `low` and `high` are heights in metres; the tall ones gather around `downtown` (x). `keep` is a strip of x left open for the street.
 * Returns [{ surface, settings, boxes: [{ size, at }] }], one entry per material.
 */
export function cityBlocks({ seed = 1, near = 40, far = 220, width = 260, ground = 0, low = 12, high = 70, downtown = 0, keep = [0, 0] }) {
  const random = dice(seed), groups = [...MATERIALS, TANK].map(material => ({ ...material, boxes: [] }));
  const tanks = groups.at(-1);
  for (let z = near, row = 0; z < far; z += LOT + (row++ % 2 ? STREET : 0)) {
    for (let x = -width / 2, lot = 0; x < width / 2; x += LOT + (++lot % LOTS_PER_BLOCK ? 0 : STREET)) {
      const middle = x + LOT / 2;
      if (middle + LOT / 2 > keep[0] && middle - LOT / 2 < keep[1]) continue;
      const center = Math.exp(-(((middle - downtown) / (width * 0.22)) ** 2)), depth = (z - near) / (far - near);
      const tall = low + (high - low) * (0.12 * random() + center * (0.25 + 0.75 * depth) * random() ** 1.6);
      const wide = LOT * (0.82 + 0.17 * random()), deep = LOT * (0.8 + 0.19 * random());
      const kind = tall > high * 0.5 && random() < 0.45 ? 5 : Math.floor(random() * 5);
      const { boxes } = groups[kind], stepped = tall > low * 2 && random() < 0.7;
      const body = stepped ? tall * (0.55 + 0.2 * random()) : tall;
      boxes.push({ size: [wide, body, deep], at: [middle, ground, -z] });
      if (stepped) boxes.push({ size: [wide * 0.68, tall - body, deep * 0.68], at: [middle, ground + body, -z] });
      const roof = ground + tall, across = stepped ? wide * 0.2 : wide * 0.3;
      if (random() < 0.7) boxes.push({ size: [2.6, 2.4 + random(), 3], at: [middle + across * (random() - 0.5), roof, -z] });
      if (random() < 0.4) tanks.boxes.push({ size: [2.1, 3.4, 2.1], at: [middle - across * 0.6, roof, -z + 1.5] });
    }
  }
  return groups.filter(({ boxes }) => boxes.length);
}
