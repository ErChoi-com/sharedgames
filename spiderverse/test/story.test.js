import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOKS } from '../src/looks.js';
import { momentAt, BEAT } from '../src/story.js';

const drawingsBetween = (from, to) => {
  const count = Math.round((to - from) * 240);
  return new Set(Array.from({ length: count }, (_, i) => momentAt(from + i / 240).drawing)).size;
};

test('a new pose is drawn on ones, action on twos and a settled pose on threes', () => {
  assert.equal(drawingsBetween(BEAT * 5 + 1 / 24, BEAT * 5 + 7 / 24), 6);
  assert.equal(drawingsBetween(BEAT * 5 + 1, BEAT * 5 + 2), 12);
  assert.ok([8, 9].includes(drawingsBetween(BEAT * 5 + 2.3, BEAT * 5 + 3.3)));
});

test('drawings never run backwards or ahead of time, while the fall stays smooth', () => {
  let last = momentAt(0);
  for (let i = 1; i < 60 * BEAT * 6; i++) {
    const now = momentAt(i / 60);
    assert.ok(now.drawing >= last.drawing && now.fallen > last.fallen);
    assert.ok(now.figureTime <= i / 60 + 1 / 24);
    last = now;
  }
});

test('a pose starts where the last one ended', () => {
  for (let beat = 1; beat < 9; beat++) {
    const last = momentAt(beat * BEAT - 0.01), next = momentAt(beat * BEAT + 0.001);
    assert.equal(last.amount, 1);
    assert.equal(next.from, last.to);
    assert.ok(Math.abs(next.amount) < 0.01);
  }
});

test('the tour visits known worlds, tears before each change, and one world can be held', () => {
  const visited = new Set();
  for (let beat = 0; beat < 12; beat++) {
    const late = momentAt((beat + 0.97) * BEAT), next = momentAt((beat + 1.5) * BEAT);
    visited.add(next.world);
    assert.ok(LOOKS[next.world] && LOOKS[next.figure]);
    if (next.world !== late.world) assert.ok(late.effects.glitch > 0.5);
    assert.equal(momentAt((beat + 0.97) * BEAT, { world: 'noir' }).world, 'noir');
  }
  assert.ok(visited.size >= 10);
});

test('calm mode has no flashes, words or panels', () => {
  for (let t = 0; t < BEAT * 8; t += 0.05) {
    const moment = momentAt(t, { calm: true });
    assert.deepEqual([moment.effects, moment.word, moment.caption, moment.panels], [{}, '', '', false]);
  }
});

test('loud effects keep one pattern from the tear before a cut to the hit after it', () => {
  for (let beat = 1; beat < 9; beat++) {
    const patterns = new Set();
    for (let frame = -10; frame < 14; frame++) patterns.add(momentAt(beat * BEAT + (frame + 0.5) / 24).effects.cut);
    assert.equal(patterns.size, 1);
  }
});
