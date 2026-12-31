import assert from 'node:assert/strict';
import test from 'node:test';
import { init } from '../public/assets/js/motion.js';

// These tests exercise the real title-sequence initializer without a GPU.
// The mock WebGL context deliberately returns null, which also tests poster fallback.
function fixture(t, { hidden = false, choice = null } = {}) {
  const listeners = new Map();
  const changes = new Map();
  let target, callback, decodes = 0, contexts = 0;
  const element = () => ({
    hidden: false,
    dataset: {},
    classList: { toggle() {}, remove() {} },
    addEventListener(name, fn) { this.events ??= new Map(); this.events.set(name, fn); },
    setAttribute(name, value) { (this.attributes ??= new Map()).set(name, value); },
    getAttribute(name) { return this.attributes?.get(name); },
  });
  const poster = { decode() { decodes++; return Promise.resolve(); } };
  const canvas = { ...element(), getContext(type) { assert.equal(type, 'webgl2'); contexts++; return null; } };
  const stage = { ...element(), querySelector(s) { return s === '.still' ? poster : canvas; } };
  const button = element(), seek = element();
  const bar = { ...element(), querySelector(s) { return s === 'button' ? button : s === 'input' ? seek : {}; } };
  const hero = { ...element(), querySelector(s) { return s === '.stage' ? stage : bar; } };
  const doc = {
    hidden,
    getElementById() { return null; },
    querySelector() { return null; },
    addEventListener(name, fn) { listeners.set(name, fn); },
  };
  const observer = class {
    constructor(fn) { callback = fn; }
    observe(node) { target = node; }
  };
  const mocks = {
    document: doc, window: { IntersectionObserver: observer }, IntersectionObserver: observer,
    location: { href: 'https://expertmotion.biz.id/' },
    sessionStorage: { getItem() { return choice; }, setItem(k, v) { changes.set(k, v); } },
    navigator: { connection: { saveData: false } },
    matchMedia() { return { matches: false }; },
    cancelAnimationFrame() {}, addEventListener() {},
  };
  for (const [key, value] of Object.entries(mocks)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, key, previous) : delete globalThis[key]);
  }
  init(hero, { matches: false, addEventListener() {} });
  return {
    stage, hero, button, bar, seek, doc, changes,
    target: () => target,
    intersect: value => callback([{ isIntersecting: value }]),
    visibility: () => listeners.get('visibilitychange')(),
    decodes: () => decodes, contexts: () => contexts,
  };
}
const flush = () => new Promise(resolve => setImmediate(resolve));

test('rendering is gated by the visual stage, not the headline/hero', async t => {
  const f = fixture(t);
  assert.equal(f.target(), f.stage);
  assert.notEqual(f.target(), f.hero);
  f.intersect(false);
  await flush();
  assert.equal(f.decodes(), 0);
  assert.equal(f.contexts(), 0);
  f.intersect(true);
  await flush();
  assert.equal(f.decodes(), 1);
  assert.equal(f.contexts(), 1);
  assert.equal(f.bar.dataset.state, 'static');
});

test('the visible stage does not initialise WebGL while the tab is hidden', async t => {
  const f = fixture(t, { hidden: true });
  f.intersect(true);
  await flush();
  assert.equal(f.contexts(), 0);
  f.doc.hidden = false;
  f.visibility();
  await flush();
  assert.equal(f.contexts(), 1);
});

test('an explicitly paused visitor keeps the play button and waits for their action', async t => {
  const f = fixture(t, { choice: 'pause' });
  f.intersect(true);
  await flush();
  assert.equal(f.contexts(), 0);
  assert.equal(f.button.hidden, false);
  assert.equal(f.button.getAttribute('aria-label'), 'Putar animasi');
  f.button.events.get('click')();
  await flush();
  assert.equal(f.contexts(), 1);
  assert.equal(f.changes.get('expertmotion:hero'), 'play');
});
