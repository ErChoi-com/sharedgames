import test from 'node:test';
import assert from 'node:assert/strict';
import { momentAt, BEAT } from '../src/story.js';

test('the figure is drawn 12 times a second while the fall is smooth', () => {
  const frames = Array.from({ length: 60 }, (_, i) => momentAt(5 + i / 60));
  assert.equal(new Set(frames.map(f => f.figureTime)).size, 12);
  assert.equal(new Set(frames.map(f => f.fallen)).size, 60);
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
