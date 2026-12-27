// What happens when: pure functions of time, so any moment can be drawn or tested on its own.
const FILM_RATE = 24;                    // frames per second; camera and city run smoothly instead
export const BEAT = 3.4;                 // seconds per pose and camera shot
const FALL_SPEED = 17;                   // metres per second
const BURST = 0.125;                     // ink streaks: longer than this and they distract
const SNAP = 0.34;                       // seconds to hit a new pose

// Camera around the figure, in degrees and metres. `drift` is how far it turns during the shot.
const SHOTS = [
  { pose: 'spread', azimuth: 28, elevation: 50, distance: 2.35, roll: -14, fov: 62, drift: 16, word: '' },
  { pose: 'reach', azimuth: -32, elevation: 12, distance: 2.2, roll: 12, fov: 58, drift: -14, word: 'ZIP!', panels: true },
  { pose: 'dive', azimuth: 218, elevation: 16, distance: 2.4, roll: 20, fov: 66, drift: 18, word: 'WHOOSH' },
  { pose: 'tuck', azimuth: 14, elevation: 24, distance: 2.15, roll: -9, fov: 56, drift: -20, word: 'HUP!', panels: true },
];

// The tour: every beat tears into another world. The figure often keeps the drawing style of home, as a visitor would.
const TOUR = [
  { world: 'print', caption: 'Forty floors up. No plan.' },
  { world: 'print', caption: 'Rent is due at nine.' },
  { world: 'watercolour', figure: 'print', caption: 'Then the city changed its mind.' },
  { world: 'bazaar', figure: 'print', caption: 'Louder. Brighter. Busier.' },
  { world: 'noir', figure: 'noir', caption: 'It always rains here.' },
  { world: 'marker', figure: 'print', caption: 'A city still on the drawing board.' },
  { world: 'collage', figure: 'collage', caption: 'Nobody here reads the rules.' },
  { world: 'manga', figure: 'manga', caption: 'Right to left, straight down.' },
  { world: 'print', split: 1, caption: 'Every street at once.' },
  { world: 'parchment', figure: 'parchment', caption: 'Drafted five hundred years ago.' },
  { world: 'cosmic', figure: 'print', energy: 1, caption: 'Do not touch the dots.' },
  { world: 'inkblot', figure: 'inkblot', caption: 'Somebody forgot to finish this one.' },
];
const TEAR = 0.42;                       // seconds of glitch before the next world
const MOODS = [[0x1c3a78, 0xff9fae], [0x2a5a6a, 0xffd9a0], [0x4a2a7a, 0x9fe0ff]];   // [deep, light] of a painted room

// The film frame whose drawing is shown. Fast moves are drawn on ones, normal action on twos, settled poses on threes.
export function drawingAt(time) {
  const beat = Math.floor(time / BEAT);
  const start = Math.floor(beat * BEAT * FILM_RATE + 1e-6);
  const frame = Math.max(0, Math.floor(time * FILM_RATE + 1e-6) - start);
  const settled = Math.floor(frame / FILM_RATE / BEAT * 3);
  const hold = frame / FILM_RATE < SNAP ? 1 : settled < 2 ? 2 : 3;
  return start + Math.floor(frame / hold) * hold;
}

// Overshoots once and settles, like a pose hit by hand.
function snap(t) {
  if (t >= 1) return 1;
  const back = 1.9;
  const u = t - 1;
  return 1 + (back + 1) * u ** 3 + back * u ** 2;
}

/**
 * Everything the page shows at `time`. `calm` leaves out flashes, words and panels.
 * `world` holds one drawing style instead of touring.
 */
export function momentAt(time, { calm = false, onTwos = true, world = '' } = {}) {
  const beat = Math.floor(time / BEAT);
  const into = time - beat * BEAT;
  const shot = SHOTS[beat % SHOTS.length];
  const before = SHOTS[(beat + SHOTS.length - 1) % SHOTS.length];
  const drawing = drawingAt(time);
  const figureTime = onTwos ? drawing / FILM_RATE : time;
  const snapped = Math.max(0, figureTime - beat * BEAT) / SNAP;
  const loud = !calm && beat > 0;
  const stop = world ? { world, caption: '' } : TOUR[beat % TOUR.length];
  const next = TOUR[(beat + 1) % TOUR.length];
  const leaving = !world && (next.world !== stop.world || next.split) ? Math.max(0, 1 - (BEAT - into) / TEAR) : 0;
  const hit = Math.floor((into + 1e-6) * FILM_RATE);   // film frames since the cut
  const moving = beat > 0 && snapped > 0.05 && snapped < 1;
  return {
    drawing, figureTime, beat,
    from: before.pose, to: shot.pose, amount: beat === 0 ? 1 : snap(snapped),
    echoes: moving ? [0.25, 0.5].map(lag => snap(Math.max(0, snapped - lag))) : [],
    fallen: time * FALL_SPEED,
    camera: { ...shot, azimuth: shot.azimuth + shot.drift * (into / BEAT - 0.5), distance: shot.distance * (1 + 0.10 * into / BEAT) },
    world: stop.world, figure: stop.figure ?? stop.world,
    mood: MOODS[Math.floor(beat / TOUR.length) % MOODS.length],
    effects: calm ? {} : {
      // Two drawings on the cut, each in its own inks and held for two frames, then a camera whip, then the new world.
      // Never more than one run per beat: faster flashing can harm people with photosensitive epilepsy.
      impact: loud && hit < 4 ? 1 + (beat + (hit >> 1) * 2) % 5 : 0,
      burst: loud && into < BURST ? 1 : 0,
      glitch: leaving > 0 ? 0.35 + 0.6 * leaving : 0,
      energy: (stop.energy ?? 0) * Math.min(1, into * 1.5),
      split: stop.split ?? 0,
      cut: Math.floor((time + (world ? 0 : TEAR)) / BEAT),   // the tear before a cut and the hit after it share a pattern
      smear: loud && hit >= 4 && hit < 7 ? [0.16, 0.03] : [0, 0],
    },
    caption: loud && into > 0.5 && into < BEAT - TEAR ? stop.caption : '',
    word: loud && into > 0.08 && into < 1.25 ? shot.word : '',
    panels: loud && Boolean(shot.panels) && into > 0.75 && into < 2.9,
  };
}
