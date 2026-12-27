// The controls inside a node. Each returns an element and reports changes; none of them knows the graph.
// begin and commit stand around a drag, so that it is one step of undo.
import { MAX_POINTS, MAX_STOPS, hexToRgb } from './library.js';

const DRAG_START = 3;   // pixels before a press on a number becomes a drag

export const element = (tag, properties = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
};
const svg = (tag, attributes = {}) => {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
  return node;
};
const clamp = (value, low = -Infinity, high = Infinity) => Math.min(high, Math.max(low, value));
const tidy = value => Number(value.toFixed(4));
const shown = value => (Math.abs(value) >= 1000 ? value.toFixed(0) : value.toFixed(3));

/** Follows a pointer from a press to its release. */
function drag(event, { move, end }) {
  const target = event.currentTarget;
  target.setPointerCapture(event.pointerId);
  const stop = () => { target.removeEventListener('pointermove', move); target.removeEventListener('pointerup', stop); target.removeEventListener('pointercancel', stop); end?.(); };
  target.addEventListener('pointermove', move);
  target.addEventListener('pointerup', stop);
  target.addEventListener('pointercancel', stop);
}

/** A number: drag sideways to change it (Shift is finer), click or Enter to type, arrow keys for steps. */
export function numberField({ label, value, min, max, onInput, begin, commit }) {
  const bounded = min !== undefined && max !== undefined && max - min <= 1000;
  const text = element('input', { type: 'text', readOnly: true, spellcheck: false, autocomplete: 'off' });
  text.setAttribute('role', 'spinbutton');
  text.setAttribute('aria-label', label);
  const field = element('div', { className: 'number' }, element('span', { textContent: label }), text);
  let now = value;
  const show = () => {
    text.value = shown(now);
    text.setAttribute('aria-valuenow', tidy(now));
    field.style.setProperty('--fill', bounded ? `${clamp((now - min) / (max - min), 0, 1) * 100}%` : '0%');
  };
  const set = next => {
    if (!Number.isFinite(next)) return;
    now = tidy(clamp(next, min, max));
    show();
    onInput(now);
  };
  const step = fine => (bounded ? (max - min) / 200 : Math.max(Math.abs(now) * 0.01, 0.01)) * (fine ? 0.1 : 1);
  const edit = () => { text.readOnly = false; text.value = tidy(now); text.select(); };
  const close = keep => {
    if (text.readOnly) return;
    text.readOnly = true;
    if (keep && text.value.trim() !== '') set(Number(text.value.replace(',', '.')));
    show();
  };
  text.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !text.readOnly) return;
    const from = event.clientX;
    let last = from, moved = false;
    drag(event, {
      move(next) {
        if (!moved && Math.abs(next.clientX - from) < DRAG_START) return;
        if (!moved) { moved = true; begin(); }
        set(now + (next.clientX - last) * step(next.shiftKey));
        last = next.clientX;
      },
      end() { if (moved) { commit(); text.blur(); } else edit(); },
    });
  });
  text.addEventListener('keydown', event => {
    if (!text.readOnly) {
      if (event.key === 'Enter') close(true);
      if (event.key === 'Escape') close(false);
      if (event.key !== 'Tab') event.stopPropagation();
      return;
    }
    const way = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[event.key];
    if (way) set(now + way * step(event.shiftKey) * 5);
    else if (event.key === 'Enter') edit();
    else return;
    event.preventDefault();
    event.stopPropagation();
  });
  text.addEventListener('blur', () => close(true));
  show();
  return field;
}

export function vectorField({ label, value, onInput, ...more }) {
  const now = [...value];
  return element('fieldset', { className: 'vector' }, element('legend', { textContent: label }), ...['X', 'Y', 'Z'].map((axis, i) =>
    numberField({ ...more, label: axis, value: value[i], onInput: next => { now[i] = next; onInput([...now]); } })));
}

export function colorField({ label, value, onInput, begin, commit }) {
  const input = element('input', { type: 'color', value });
  // The colour window of the browser reports every move; one visit to it is one step of undo.
  let open = false;
  input.addEventListener('input', () => { if (!open) { open = true; begin(); } onInput(input.value); });
  input.addEventListener('change', () => { if (open) { open = false; commit(); } });
  return element('label', { className: 'color' }, element('span', { textContent: label }), input);
}

export function choiceField({ label, choices, value, onInput }) {
  if (typeof choices[0] === 'boolean') {
    const box = element('input', { type: 'checkbox', checked: value });
    box.addEventListener('change', () => onInput(box.checked));
    return element('label', { className: 'tick' }, box, element('span', { textContent: label }));
  }
  const select = element('select', {}, ...choices.map(choice => element('option', { value: choice, textContent: choice, selected: choice === value })));
  select.setAttribute('aria-label', label);
  // Options may be numbers, and a select only knows text.
  select.addEventListener('change', () => onInput(choices[select.selectedIndex]));
  return select;
}

const mixHex = (a, b, t) => `rgb(${hexToRgb(a).map((part, i) => Math.round((part + (hexToRgb(b)[i] - part) * t) * 255)).join(' ')})`;

/** The strip of a ramp. The cubic ways of blending are close to linear at this size. */
function stripOf(stops, interpolation) {
  const sorted = stops.toSorted((a, b) => a.at - b.at), parts = [];
  sorted.forEach((stop, i) => {
    const next = sorted[i + 1];
    parts.push(`${stop.color} ${stop.at * 100}%`);
    if (!next) return;
    if (interpolation === 'Constant') parts.push(`${stop.color} ${next.at * 100}%`);
    if (interpolation === 'Ease') [0.25, 0.5, 0.75].forEach(t => parts.push(`${mixHex(stop.color, next.color, t * t * (3 - 2 * t))} ${(stop.at + (next.at - stop.at) * t) * 100}%`));
  });
  return `linear-gradient(90deg, ${parts.join(', ')})`;
}

/** The colour ramp: click the strip to add a stop, drag stops, Delete removes the chosen one. */
export function rampField({ value, interpolation, onInput, begin, commit }) {
  let stops = structuredClone(value), active = 0;
  const strip = element('div', { className: 'strip' }), controls = element('div', { className: 'ramp-controls' }), field = element('div', { className: 'ramp' }, strip, controls);
  const report = () => onInput(structuredClone(stops));
  const one = change => { begin(); change(); report(); commit(); show(); };
  const remove = () => { if (stops.length > 1) one(() => { stops.splice(active, 1); active = Math.max(0, active - 1); }); };
  const placeOf = event => { const box = strip.getBoundingClientRect(); return tidy(clamp((event.clientX - box.left) / box.width, 0, 1)); };
  const showStrip = () => { strip.style.backgroundImage = stripOf(stops, interpolation); };

  function show() {
    showStrip();
    strip.replaceChildren(...stops.map((stop, i) => {
      const handle = element('button', { type: 'button', className: 'stop', title: `Stop ${i + 1}` });
      handle.setAttribute('aria-label', `Stop ${i + 1} at ${stop.at.toFixed(2)}, ${stop.color}`);
      handle.setAttribute('aria-pressed', i === active);
      handle.style.left = `${stop.at * 100}%`;
      handle.style.setProperty('--stop', stop.color);
      handle.addEventListener('pointerdown', event => {
        event.stopPropagation();
        active = i;
        strip.querySelectorAll('.stop').forEach((other, k) => other.setAttribute('aria-pressed', k === i));
        begin();
        drag(event, { move(next) { stop.at = placeOf(next); handle.style.left = `${stop.at * 100}%`; showStrip(); report(); }, end() { commit(); show(); } });
      });
      handle.addEventListener('focus', () => { if (active !== i) { active = i; showControls(); } });
      handle.addEventListener('keydown', event => {
        const way = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (way) one(() => { stop.at = tidy(clamp(stop.at + way * 0.01, 0, 1)); });
        else if (['Delete', 'x', 'X'].includes(event.key)) remove();
        else return;
        event.preventDefault();
        event.stopPropagation();
        strip.children[active]?.focus();
      });
      return handle;
    }));
    showControls();
  }
  function showControls() {
    const stop = stops[active], minus = element('button', { type: 'button', textContent: '−', title: 'Remove this stop', disabled: stops.length < 2 });
    minus.setAttribute('aria-label', 'Remove this stop');
    minus.addEventListener('click', remove);
    controls.replaceChildren(
      numberField({ label: 'Pos', value: stop.at, min: 0, max: 1, begin, commit() { commit(); show(); }, onInput(at) { stop.at = at; showStrip(); strip.children[active].style.left = `${at * 100}%`; report(); } }),
      colorField({ label: '', value: stop.color, begin, commit, onInput(color) { stop.color = color; showStrip(); strip.children[active].style.setProperty('--stop', color); report(); } }), minus);
  }
  strip.addEventListener('pointerdown', event => {
    if (event.target !== strip || stops.length >= MAX_STOPS) return;
    const at = placeOf(event), nearest = stops.toSorted((a, b) => Math.abs(a.at - at) - Math.abs(b.at - at))[0];
    one(() => { stops = [...stops, { at, color: nearest.color }].toSorted((a, b) => a.at - b.at); active = stops.findIndex(stop => stop.at === at); });
  });
  show();
  return field;
}

/** The same line as ndCurve in glsl.js, so the drawing is honest. */
export function curveAt(points, x) {
  const at = points.toSorted((a, b) => a[0] - b[0]);
  if (x <= at[0][0]) return at[0][1];
  const i = at.findIndex(point => x <= point[0]);
  if (i < 0) return at.at(-1)[1];
  const a = at[i - 1], b = at[i], before = at[Math.max(i - 2, 0)], after = at[Math.min(i + 1, at.length - 1)];
  const span = Math.max(b[0] - a[0], 1e-5), t = (x - a[0]) / span, slope = (from, to) => (to[1] - from[1]) / Math.max(to[0] - from[0], 1e-5) * span;
  return a[1] * (2 * t ** 3 - 3 * t ** 2 + 1) + slope(before, b) * (t ** 3 - 2 * t ** 2 + t) + b[1] * (3 * t ** 2 - 2 * t ** 3) + slope(a, after) * (t ** 3 - t ** 2);
}

/** Curves: drag points, click the field to add one, Delete or a double click removes it. `curves` is { name: points }. */
export function curveField({ curves, onInput, begin, commit }) {
  const names = Object.keys(curves), all = structuredClone(curves);
  let name = names[0], active = 0;
  const tabs = element('div', { className: 'curve-tabs' }), board = svg('svg', { viewBox: '-4 -4 108 108', class: 'curve-board' });
  const report = () => onInput(name, structuredClone(all[name]));
  const one = change => { begin(); change(); report(); commit(); show(); };
  const placeOf = event => {
    const box = board.getBoundingClientRect();
    return [(event.clientX - box.left) / box.width * 108 - 4, 104 - (event.clientY - box.top) / box.height * 108].map(part => tidy(clamp(part / 100, 0, 1)));
  };
  const remove = () => { if (all[name].length > 2) one(() => { all[name].splice(active, 1); active = 0; }); };
  const lineOf = () => `M ${Array.from({ length: 51 }, (_, i) => `${i * 2} ${100 - clamp(curveAt(all[name], i / 50), -0.04, 1.04) * 100}`).join(' L ')}`;

  function show() {
    tabs.replaceChildren(...(names.length < 2 ? [] : names.map(other => {
      const tab = element('button', { type: 'button', textContent: other });
      tab.setAttribute('aria-pressed', other === name);
      tab.addEventListener('click', () => { name = other; active = 0; show(); });
      return tab;
    })));
    const line = svg('path', { d: lineOf(), class: 'curve-line' });
    const points = all[name].map((point, i) => {
      const dot = svg('circle', { cx: point[0] * 100, cy: 100 - point[1] * 100, r: 4.5, tabindex: 0, role: 'button', 'aria-label': `Point ${i + 1} at ${point.join(', ')}`, class: i === active ? 'on' : '' });
      dot.addEventListener('pointerdown', event => {
        event.stopPropagation();
        active = i;
        begin();
        drag(event, {
          move(next) { all[name][i] = placeOf(next); dot.setAttribute('cx', all[name][i][0] * 100); dot.setAttribute('cy', 100 - all[name][i][1] * 100); line.setAttribute('d', lineOf()); report(); },
          end() { commit(); show(); },
        });
      });
      dot.addEventListener('dblclick', remove);
      dot.addEventListener('focus', () => { active = i; });
      dot.addEventListener('keydown', event => {
        const way = { ArrowRight: [0.02, 0], ArrowLeft: [-0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[event.key];
        if (way) one(() => { all[name][i] = all[name][i].map((part, k) => tidy(clamp(part + way[k], 0, 1))); });
        else if (['Delete', 'x', 'X'].includes(event.key)) remove();
        else return;
        event.preventDefault();
        event.stopPropagation();
        board.querySelectorAll('circle')[active]?.focus();
      });
      return dot;
    });
    board.replaceChildren(svg('path', { d: 'M 0 0 H 100 V 100 H 0 Z M 25 0 V 100 M 50 0 V 100 M 75 0 V 100 M 0 25 H 100 M 0 50 H 100 M 0 75 H 100', class: 'curve-grid' }), line, ...points);
  }
  board.addEventListener('pointerdown', event => {
    if (event.target.tagName === 'circle' || all[name].length >= MAX_POINTS) return;
    one(() => { const point = placeOf(event); all[name] = [...all[name], point].toSorted((a, b) => a[0] - b[0]); active = all[name].indexOf(point); });
  });
  show();
  return element('div', { className: 'curves' }, tabs, board);
}
