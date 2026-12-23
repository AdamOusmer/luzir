import { afterEach, beforeEach, test } from 'bun:test';
import assert from 'node:assert/strict';
import { nativeScroller } from '../src/layouts/native-scroll.ts';

const names = ['window', 'document', 'scrollY', 'innerHeight', 'performance', 'requestAnimationFrame',
  'cancelAnimationFrame', 'addEventListener', 'removeEventListener'];
const originals = names.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
let page;

beforeEach(() => {
  page = { now: 0, next: undefined, listeners: new Map() };
  const fakes = {
    window: { scrollTo: ({ top }) => { globalThis.scrollY = top; } },
    document: { documentElement: { scrollHeight: 5000 } },
    scrollY: 0,
    innerHeight: 1000,
    performance: { now: () => page.now },
    requestAnimationFrame: step => { page.next = step; return 1; },
    cancelAnimationFrame: () => { page.next = undefined; },
    addEventListener: (type, listener) => page.listeners.set(type, listener),
    removeEventListener: type => page.listeners.delete(type),
  };
  for (const name of names) Object.defineProperty(globalThis, name, { value: fakes[name], configurable: true, writable: true });
});
afterEach(() => {
  for (const [name, original] of originals) {
    if (original) Object.defineProperty(globalThis, name, original);
    else delete globalThis[name];
  }
});

function run(ms) {
  for (const end = page.now + ms; page.now < end && page.next;) {
    page.now += 10;
    const step = page.next;
    page.next = undefined;
    step(page.now);
  }
}

test('a timed jump follows its easing and lands exactly', () => {
  let landed = 0;
  nativeScroller().scrollTo(2000, { duration: 1, easing: share => share, onComplete: () => landed++ });
  run(500);
  assert.equal(Math.round(scrollY), 1000);
  run(600);
  assert.equal(scrollY, 2000);
  assert.equal(landed, 1);
  assert.equal(page.listeners.size, 0);
});

test('a jump without a duration settles on the target', () => {
  nativeScroller().scrollTo({ getBoundingClientRect: () => ({ top: 1200 }) });
  run(5000);
  assert.equal(scrollY, 1200);
  assert.equal(page.next, undefined);
});

test('a jump stops at the end of the page', () => {
  nativeScroller().scrollTo(9000, { duration: .5 });
  run(1000);
  assert.equal(scrollY, 4000);
});

test('a finger cancels the jump for good', () => {
  let landed = 0;
  nativeScroller().scrollTo(2000, { duration: 1, onComplete: () => landed++ });
  run(100);
  const reached = scrollY;
  page.listeners.get('touchmove')();
  run(2000);
  assert.equal(scrollY, reached);
  assert.equal(landed, 0);
});

test('an immediate jump replaces the one under way', () => {
  const scroller = nativeScroller();
  scroller.scrollTo(2000, { duration: 1 });
  run(100);
  scroller.scrollTo(300, { immediate: true });
  run(2000);
  assert.equal(scrollY, 300);
});

test('a jump reports that it is under way until it lands', () => {
  const scroller = nativeScroller();
  assert.equal(scroller.jumping, false);
  scroller.scrollTo(2000, { duration: .5 });
  run(200);
  assert.equal(scroller.jumping, true);
  run(1000);
  assert.equal(scroller.jumping, false);
});
