// What happens when: pure functions of time, so any moment can be drawn or tested on its own.
export const DRAWINGS_PER_SECOND = 12;   // the figure is animated "on twos"; camera and city run smoothly
export const BEAT = 3.4;                 // seconds per pose and camera shot
const FALL_SPEED = 17;                   // metres per second
const SNAP = 0.34;                       // seconds to hit a new pose

// Camera around the figure, in degrees and metres. `drift` is how far it turns during the shot.
const SHOTS = [
  { pose: 'spread', azimuth: 28, elevation: 50, distance: 2.35, roll: -14, fov: 62, drift: 16, word: '' },
  { pose: 'reach', azimuth: -32, elevation: 12, distance: 2.2, roll: 12, fov: 58, drift: -14, word: 'ZIP!', panels: true },
  { pose: 'dive', azimuth: 218, elevation: 16, distance: 2.4, roll: 20, fov: 66, drift: 18, word: 'WHOOSH' },
  { pose: 'tuck', azimuth: 14, elevation: 24, distance: 2.15, roll: -9, fov: 56, drift: -20, word: 'HUP!', panels: true },
];

export function drawingAt(time) {
  return Math.floor(time * DRAWINGS_PER_SECOND + 1e-6);
}

// Overshoots once and settles, like a pose hit by hand.
function snap(t) {
  if (t >= 1) return 1;
  const back = 1.9;
  const u = t - 1;
  return 1 + (back + 1) * u ** 3 + back * u ** 2;
}

/** Everything the page shows at `time`. `calm` leaves out flashes, words and panels. */
export function momentAt(time, { calm = false, onTwos = true } = {}) {
  const beat = Math.floor(time / BEAT);
  const into = time - beat * BEAT;
  const shot = SHOTS[beat % SHOTS.length];
  const before = SHOTS[(beat + SHOTS.length - 1) % SHOTS.length];
  const drawing = drawingAt(time);
  const figureTime = onTwos ? drawing / DRAWINGS_PER_SECOND : time;
  const snapped = Math.max(0, figureTime - beat * BEAT) / SNAP;
  const loud = !calm && beat > 0;
  return {
    drawing, figureTime, beat,
    from: before.pose, to: shot.pose, amount: beat === 0 ? 1 : snap(snapped),
    fallen: time * FALL_SPEED,
    camera: { ...shot, azimuth: shot.azimuth + shot.drift * (into / BEAT - 0.5), distance: shot.distance * (1 + 0.10 * into / BEAT) },
    burst: loud && into < 0.42 ? 1 : 0,
    word: loud && into > 0.08 && into < 1.25 ? shot.word : '',
    panels: loud && Boolean(shot.panels) && into > 0.75 && into < 2.9,
  };
}
