import { afterEach, beforeEach, test } from 'bun:test';
import assert from 'node:assert/strict';
import { setupEdges } from '../src/layouts/edges.ts';

const lengths = { '--above': '72px', '--screen': '867px' };
let fakes, originals, listeners, moves;

beforeEach(() => {
  listeners = {};
  moves = [];
  fakes = {
    document: { documentElement: { scrollHeight: 5000, dataset: { full: '' } }, body: {}, activeElement: null },
    window: { scrollTo: move => moves.push(move) },
    scrollY: 72, innerWidth: 394, innerHeight: 735,
    getComputedStyle: () => ({ getPropertyValue: name => lengths[name] }),
    matchMedia: () => ({ matches: false }),
    ResizeObserver: class { observe() {} },
    addEventListener: (type, listener) => { listeners[type] = listener; },
    setTimeout: () => 0, clearTimeout: () => {},
  };
  originals = Object.keys(fakes).map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  for (const name in fakes) Object.defineProperty(globalThis, name, { value: fakes[name], configurable: true, writable: true });
});
afterEach(() => {
  for (const [name, original] of originals) {
    if (original) Object.defineProperty(globalThis, name, original);
    else delete globalThis[name];
  }
});

function scrollBy(top) {
  globalThis.scrollY = top;
  listeners.scroll();
}

test('a page left in a margin glides back to its edge once', () => {
  setupEdges();
  scrollBy(400);
  assert.deepEqual(moves, []);
  scrollBy(30);
  scrollBy(45);
  assert.deepEqual(moves, [{ top: 72, behavior: 'smooth' }]);
  scrollBy(72);
  scrollBy(4265);
  assert.deepEqual(moves[1], { top: 5000 - 867 + 72, behavior: 'smooth' });
});

test('a finger or an open keyboard keeps the page where it is', () => {
  setupEdges();
  listeners.touchstart();
  scrollBy(10);
  assert.deepEqual(moves, []);
  listeners.touchend({ touches: [] });
  assert.deepEqual(moves, [{ top: 72, behavior: 'smooth' }]);
  moves.length = 0;
  document.activeElement = { matches: () => true };
  scrollBy(72);
  scrollBy(10);
  assert.deepEqual(moves, []);
});

test('other browsers keep their own edges', () => {
  document.documentElement.dataset = {};
  setupEdges();
  assert.deepEqual(listeners, {});
});
