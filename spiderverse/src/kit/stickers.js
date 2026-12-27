// Flat comic artwork as SVG text: bursts, dot energy, splats, balloons, tiles, sound words.
// Everything is drawn by formula with a fixed seed, so the files are the same on every export.
const INK = '#120a26', PAPER = '#faf0db', YELLOW = '#ffd21f', PINK = '#ff1a62', CYAN = '#12d8f0', RED = '#ff3b2f', VIOLET = '#5c29a8';

function randomizer(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const n = value => Number(value.toFixed(1));
const pathOf = (points, close = true) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}${close ? 'Z' : ''}`;
const fill = (d, color, extra = '') => `<path d="${d}" fill="${color}" ${extra}/>`;
const outlined = (d, color, width) => fill(d, color, `stroke="${INK}" stroke-width="${width}" stroke-linejoin="round"`);
const dot = (x, y, r, color) => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${color}"/>`;
const svg = (width, height, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${body}</svg>\n`;
/** The misprint: the same shape in cyan and pink, slipped to either side. */
const misprinted = (d, slip) => `<g transform="translate(${-slip} ${-slip * 0.5})">${fill(d, CYAN)}</g><g transform="translate(${slip} ${slip * 0.6})">${fill(d, PINK)}</g>`;

function ring(cx, cy, count, radiusOf) {
  return Array.from({ length: count }, (_, i) => {
    const a = i / count * Math.PI * 2, r = radiusOf(i, a);
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}

// A closed curve through points, for blobs and balloons.
function smooth(points) {
  const at = i => points[(i + points.length) % points.length];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(at(-1), at(0));
  return `M${start.map(n).join(' ')}${points.map((p, i) => `Q${p.map(n).join(' ')} ${mid(p, at(i + 1)).map(n).join(' ')}`).join('')}Z`;
}

function spikes(random, cx, cy, count, inner, outer) {
  return ring(cx, cy, count * 2, i => (i % 2 ? inner * (0.9 + random() * 0.2) : outer * (0.72 + random() * 0.28)));
}

function impactBurst() {
  const random = randomizer(3);
  const shapes = [[250, 170, INK], [225, 150, PINK], [180, 118, YELLOW], [120, 76, PAPER]]
    .map(([outer, inner, color]) => fill(pathOf(spikes(random, 256, 256, 17, inner * 0.8, outer)), color));
  return svg(512, 512, shapes.join(''));
}

function smokeCloud() {
  const random = randomizer(8);
  const puffs = (count, spread, size, color) => Array.from({ length: count }, (_, i) => {
    const a = i / count * Math.PI * 2;
    return dot(256 + Math.cos(a) * spread, 256 + Math.sin(a) * spread * 0.8, size * (0.75 + random() * 0.5), color);
  }).join('');
  const layer = (color, less) => puffs(13, 140, 66 - less, color) + dot(256, 256, 150 - less, color);
  let body = layer(INK, 0) + layer(VIOLET, 9);
  body += `<g transform="translate(-10 -14)">${puffs(12, 118, 46, PINK)}${dot(256, 256, 118, PINK)}</g>`;
  body += `<g transform="translate(-16 -24)">${puffs(10, 74, 38, YELLOW)}${dot(256, 256, 74, YELLOW)}</g>`;
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9 + 0.3, x = 256 + Math.cos(a) * 122, y = 250 + Math.sin(a) * 100;
    body += `<path d="M${n(x - 20)} ${n(y)}q20 -26 40 0" fill="none" stroke="${INK}" stroke-width="7" stroke-linecap="round"/>`;
  }
  return svg(512, 512, body);
}

function radialLines() {
  const random = randomizer(5);
  let body = '';
  for (let i = 0; i < 90; i++) {
    const a = (i + random() * 0.8) / 90 * Math.PI * 2, start = 150 + random() * 110, half = 0.006 + random() * 0.016;
    body += fill(pathOf([[a, start], [a - half, 740], [a + half, 740]].map(([t, r]) => [512 + Math.cos(t) * r, 512 + Math.sin(t) * r])), INK);
  }
  return svg(1024, 1024, body);
}

function panLines() {
  const random = randomizer(14);
  let body = '';
  for (let i = 0; i < 46; i++) {
    const y = random() * 512, x = random() * 500, length = 260 + random() * 500, h = 2 + random() ** 3 * 22;
    body += fill(pathOf([[x, y], [x + length * 0.2, y - h / 2], [x + length, y], [x + length * 0.2, y + h / 2]]), [INK, INK, PINK, CYAN, YELLOW][i % 5]);
  }
  return svg(1024, 512, body);
}

function dotEnergy() {
  const random = randomizer(21);
  const placed = [];
  // Big dots first; later ones fill the gaps and shrink toward the rim.
  for (let tries = 0; tries < 9000 && placed.length < 420; tries++) {
    const a = random() * Math.PI * 2, d = Math.sqrt(random()) * 236;
    const lobes = 0.72 + 0.28 * Math.sin(a * 5 + d * 0.02);
    if (d > 236 * lobes) continue;
    const r = Math.max(2.5, (1 - d / 250) * 40 * (0.35 + random() * 0.65) * (1 - tries / 11000));
    const x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d;
    if (placed.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r * 0.92)) placed.push([x, y, r]);
  }
  const halo = (grow, color) => placed.map(([x, y, r]) => dot(x, y, r + grow, color)).join('');
  return svg(512, 512, halo(13, PINK) + halo(7, YELLOW) + placed.map(([x, y, r]) => dot(x, y, r, INK)).join(''));
}

function inkSplat() {
  const random = randomizer(33);
  let body = fill(smooth(ring(256, 256, 34, i => (i % 2 ? 96 + random() * 20 : 118 + random() ** 2 * 120))), INK);
  for (let i = 0; i < 48; i++) {
    const a = random() * Math.PI * 2, d = 160 + random() * 88;
    body += dot(256 + Math.cos(a) * d, 256 + Math.sin(a) * d, 1.5 + random() ** 3 * 13, INK);
  }
  return svg(512, 512, body);
}

function brushStroke(color, seed) {
  const random = randomizer(seed);
  let body = '';
  // Bristles: many thin strokes that start and stop at different places.
  for (let i = 0; i < 44; i++) {
    const y = 40 + i * 4, dry = random() < 0.25 ? 180 + random() * 260 : random() * 50;
    const x = 26 + random() * 36, end = 990 - dry, sag = Math.sin(i / 14) * 8;
    body += `<path d="M${n(x)} ${n(y + 12)}Q400 ${n(y - 26 + sag)} ${n(end)} ${n(y + sag)}" fill="none" stroke="${color}" stroke-width="${n(3.5 + random() * 3)}" stroke-linecap="round"/>`;
  }
  return svg(1024, 256, body);
}

function tornPaper() {
  const random = randomizer(40);
  const edge = inset => {
    const points = [];
    const walk = (from, to, steps) => {
      for (let i = 0; i < steps; i++) points.push([0, 1].map(k => from[k] + (to[k] - from[k]) * i / steps + (random() - 0.5) * 16));
    };
    const [a, b, c, d] = [[inset, inset + 14], [760 - inset, inset], [750 - inset, 500 - inset], [inset + 12, 510 - inset]];
    walk(a, b, 38); walk(b, c, 26); walk(c, d, 38); walk(d, a, 26);
    return pathOf(points);
  };
  let print = '';
  for (let y = 70; y < 450; y += 20) print += `<path d="M70 ${y}h${n(300 + random() * 60)}M410 ${y}h${n(200 + random() * 70)}" stroke="#b9ab8d" stroke-width="7"/>`;
  return svg(768, 512, fill(edge(12), INK, 'opacity=".35" transform="translate(9 11)"') + fill(edge(12), '#ffffff') + fill(edge(28), '#eadfc3') + print);
}

function balloon(kind) {
  const random = randomizer(52);
  if (kind === 'speech') {
    const oval = smooth(ring(256, 160, 18, (i, a) => 128 + 92 * Math.cos(a) ** 2));
    const tail = 'M190 250Q190 320 120 356Q230 340 262 262Z';
    return svg(512, 384, outlined(tail, PAPER, 9) + outlined(oval, PAPER, 9) + fill(tail, PAPER));
  }
  if (kind === 'shout') {
    const points = spikes(random, 256, 180, 15, 128, 205).map(([x, y]) => [256 + (x - 256) * 1.16, 180 + (y - 180) * 0.82]);
    points.splice(9, 0, [150, 372]);
    return svg(512, 384, outlined(pathOf(points), PAPER, 9));
  }
  const cloud = smooth(ring(256, 150, 26, (i, a) => (i % 2 ? 112 : 142) + 74 * Math.cos(a) ** 2));
  const drops = [[150, 292, 24], [112, 334, 15], [84, 362, 9]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${PAPER}" stroke="${INK}" stroke-width="7"/>`);
  return svg(512, 384, outlined(cloud, PAPER, 9) + drops.join(''));
}

function captionBox() {
  const boxPath = pathOf([[16, 20], [500, 12], [494, 146], [22, 152]]);
  return svg(512, 168, misprinted(boxPath, 6) + outlined(boxPath, YELLOW, 7));
}

function dangerLines() {
  let body = '';
  for (let i = 0; i < 9; i++) {
    const a = (-168 + i * 19.5) * Math.PI / 180;
    // A wave that travels outward and grows.
    const wave = Array.from({ length: 22 }, (_, k) => {
      const r = 118 + k * 5.4, side = Math.sin(k * 0.95) * (3 + k * 0.45);
      return [256 + Math.cos(a) * r - Math.sin(a) * side, 270 + Math.sin(a) * r + Math.cos(a) * side];
    });
    const line = (color, width) => `<path d="${pathOf(wave, false)}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
    body += line(INK, 17) + line(i % 2 ? CYAN : YELLOW, 8);
  }
  return svg(512, 320, body);
}

function halftoneFade() {
  let body = '';
  const cell = 16;
  for (let row = 0; row * cell * 0.5 < 512; row++) for (let col = 0; col < 33; col++) {
    const x = col * cell + (row % 2) * cell / 2, y = row * cell / 2;
    const r = Math.sqrt(Math.max(0, 1 - y / 500)) * cell * 0.46;
    if (r > 0.6) body += dot(x, y, r, INK);
  }
  return svg(512, 512, body);
}

// Tiles repeat without a seam: every mark that crosses an edge is drawn on the other side too.
function halftoneTile() {
  return svg(64, 64, [[0, 0], [64, 0], [0, 64], [64, 64], [32, 32]].map(([x, y]) => dot(x, y, 14, INK)).join(''));
}

function hatchTile(crossed) {
  const random = randomizer(61);
  let body = '';
  for (let i = 0; i < 8; i++) {
    const offset = i * 32, width = 5 + random() * 6;
    for (const wrap of [-256, 0]) {
      const x = offset + wrap;
      body += fill(pathOf([[x, 0], [x + 128 + width / 2, 128 - width / 2], [x + 256, 256], [x + 128 - width / 2, 128 + width / 2]]), INK);
      if (crossed) body += fill(pathOf([[256 - x, 0], [128 - x + width / 2, 128 + width / 2], [-x, 256], [128 - x - width / 2, 128 - width / 2]]), INK);
    }
  }
  return svg(256, 256, body);
}

function panelFrame() {
  const outer = [[30, 40], [980, 14], [1000, 540], [12, 560]], inner = [[52, 62], [958, 38], [976, 518], [36, 536]];
  const hole = `${pathOf(outer)}${pathOf([...inner].reverse())}`;
  const rim = `${pathOf(outer.map(([x, y], i) => [x + (i % 3 ? 7 : -7), y + (i < 2 ? -7 : 7)]))}${pathOf([...inner].reverse())}`;
  return svg(1012, 576, fill(rim, INK, 'fill-rule="evenodd"') + fill(hole, PAPER, 'fill-rule="evenodd"'));
}

/** Artwork by file name. */
export const STICKERS = {
  'impact-burst': impactBurst,
  'smoke-cloud': smokeCloud,
  'lines-radial': radialLines,
  'lines-pan': panLines,
  'dot-energy': dotEnergy,
  'ink-splat': inkSplat,
  'brush-stroke-pink': () => brushStroke(PINK, 71),
  'brush-stroke-ink': () => brushStroke(INK, 72),
  'torn-paper': tornPaper,
  'balloon-speech': () => balloon('speech'),
  'balloon-shout': () => balloon('shout'),
  'balloon-thought': () => balloon('thought'),
  'caption-box': captionBox,
  'danger-lines': dangerLines,
  'halftone-fade': halftoneFade,
  'tile-halftone': halftoneTile,
  'tile-hatching': () => hatchTile(false),
  'tile-crosshatch': () => hatchTile(true),
  'panel-frame': panelFrame,
};

/** Sound words: [text, colour, tilt in degrees]. */
export const WORDS = {
  zip: ['ZIP!', YELLOW, -6], whoosh: ['WHOOSH', YELLOW, -8], hup: ['HUP!', CYAN, 7], krak: ['KRAK!', RED, -5],
  thoom: ['THOOM', PINK, 4], skrrt: ['SKRRT!', CYAN, -9], fwash: ['FWASH!', YELLOW, 6], vrrm: ['VRRRM', PINK, -4], ping: ['PING', CYAN, 5], doof: ['DOOF', RED, -7],
};

/** Draws a word. `letters` is one { d, x } per letter: outline path data on a baseline at 0, and its left edge. */
export function wordSticker(letters, width, color, tilt) {
  const random = randomizer(letters.length * 97 + Math.round(width));
  const place = (body, i) => `<g transform="translate(${n(letters[i].x)} ${n((random() - 0.5) * 22)}) rotate(${n((random() - 0.5) * 9)})">${body}</g>`;
  const bounce = letters.map((letter, i) => place('@', i));
  const layer = draw => letters.map((letter, i) => bounce[i].replace('@', draw(letter.d))).join('');
  const stroke = (paint, size) => d => `<path d="${d}" fill="${paint}" stroke="${paint}" stroke-width="${size}" stroke-linejoin="round"/>`;
  const body = `<g transform="translate(-9 -6)">${layer(stroke(CYAN, 30))}</g><g transform="translate(10 9)">${layer(stroke(PINK, 30))}</g>${layer(stroke(INK, 26))}${layer(d => fill(d, color))}`;
  const w = Math.ceil(width + 160), h = 340;
  return svg(w, h, `<g transform="rotate(${tilt} ${w / 2} ${h / 2}) translate(80 250)">${body}</g>`);
}
