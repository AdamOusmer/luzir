const levels = [1, .8, .62];
const sampleSize = 45;
const slowMs = 1000 / 48;
const settleMs = 3000;
const worthwhile = .88;

const { dataset } = document.documentElement;
let level = 0, settledAt = 0, atFull = 0, decided = false;
const listeners = new Set<() => void>();
let intervals: number[] = [];
let last = 0, frame = 0, slow = 0, used = false;

function sample(now: number) {
  frame = 0;
  // Slow frames while scenes start up say nothing about how the page runs afterwards.
  if (!settledAt || dataset.loading || dataset.travel) settledAt = now + settleMs;
  if (now < settledAt) {
    last = slow = 0;
    intervals = [];
    watch();
    return;
  }
  const interval = last ? now - last : 0;
  last = now;
  // Long gaps are page work or a hidden tab, not a busy graphics chip.
  if (interval && interval < 200) intervals.push(interval);
  if (intervals.length === sampleSize) {
    const typical = intervals.sort((a, b) => a - b)[Math.floor(sampleSize * .6)];
    intervals = [];
    slow = typical > slowMs ? slow + 1 : 0;
    // One slow stretch can be a scene starting up.
    if (slow === 2) {
      slow = 0;
      judge(typical);
    } else if (!slow && level === levels.length - 1) decided = true;
  }
  watch();
}

function judge(typical: number) {
  atFull ||= typical;
  if (level < levels.length - 1) level++;
  else {
    decided = true;
    if (typical < atFull * worthwhile) return;
    // Low Power Mode caps the frame rate, so fewer pixels bring no gain.
    level = 0;
  }
  for (const changed of listeners) changed();
}

function watch() {
  const wanted = used && !decided && !document.hidden;
  if (wanted) frame ||= requestAnimationFrame(sample);
  else last = 0;
}
document.addEventListener('visibilitychange', () => {
  last = slow = 0;
  intervals = [];
  watch();
});

/** Share of the usual canvas resolution, per side, that keeps this device smooth. */
export function quality() {
  used = true;
  watch();
  return levels[level];
}

/** Calls back when the quality changes. Returns a function that stops listening. */
export function onQuality(changed: () => void) {
  listeners.add(changed);
  return () => { listeners.delete(changed); };
}
