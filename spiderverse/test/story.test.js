import test from 'node:test';
import assert from 'node:assert/strict';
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

test('calm mode has no flashes, words or panels', () => {
  for (let t = 0; t < BEAT * 8; t += 0.05) {
    const moment = momentAt(t, { calm: true });
    assert.deepEqual([moment.burst, moment.word, moment.panels], [0, '', false]);
  }
});
