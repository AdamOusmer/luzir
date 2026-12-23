import { afterEach, beforeEach, expect, test } from 'bun:test';

const names = ['document', 'requestAnimationFrame'];
const originals = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
let frames, now, copy = 0;

beforeEach(() => {
  frames = [];
  now = 0;
  globalThis.document = {
    documentElement: { dataset: {} },
    hidden: false,
    addEventListener() {},
  };
  globalThis.requestAnimationFrame = callback => frames.push(callback);
});

afterEach(() => names.forEach((name, i) => {
  if (originals[i]) Object.defineProperty(globalThis, name, originals[i]);
  else delete globalThis[name];
}));

const load = () => import(`../src/components/quality.ts?copy=${copy++}`);

function run(seconds, interval) {
  for (const end = now + seconds * 1000; now < end;) {
    now += typeof interval === 'function' ? interval() : interval;
    for (const callback of frames.splice(0)) callback(now);
  }
}

test('a smooth device keeps full quality', async () => {
  const { quality } = await load();
  expect(quality()).toBe(1);
  run(30, 1000 / 60);
  expect(quality()).toBe(1);
});

test('a slow device keeps the lower quality that made it smooth', async () => {
  const { quality } = await load();
  quality();
  run(40, () => quality() === 1 ? 40 : quality() === .8 ? 30 : 17);
  expect(quality()).toBe(.62);
  expect(frames.length).toBe(0);
});

test('a capped frame rate gets its full quality back', async () => {
  const { quality, onQuality } = await load();
  const seen = [];
  onQuality(() => seen.push(quality()));
  quality();
  run(40, 1000 / 30);
  expect(seen).toEqual([.8, .62, 1]);
  expect(frames.length).toBe(0);
});
