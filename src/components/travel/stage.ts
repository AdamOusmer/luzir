type Scene = { run: () => unknown; done: (value?: unknown) => void };

const scenes: Scene[] = [];
let added = 0, finished = 0, running = false;
let report = (_share: number) => {};
let settle = () => {};
const parsed = new Promise<void>(done => {
  if (document.readyState === 'complete') done();
  else document.addEventListener('DOMContentLoaded', () => done(), { once: true });
});

// Hidden tabs do not run animation frames.
export const breathe = () => new Promise<void>(done => {
  const timer = setTimeout(done, 120);
  requestAnimationFrame(() => requestAnimationFrame(() => { clearTimeout(timer); done(); }));
});

/** Starts heavy scenes one at a time and gives the display a frame between them. */
export function stage(run: () => unknown) {
  added++;
  return new Promise(done => {
    scenes.push({ run, done });
    if (!running) void perform();
  });
}

async function perform() {
  running = true;
  // Scenes can still arrive during the last pause.
  do {
    for (let scene; scene = scenes.shift();) {
      // Announced early so the light keeps gliding while the scene holds the page.
      report((finished + .7) / added);
      await breathe();
      try { scene.done(await scene.run()); }
      catch (reason) { scene.done(); console.error(reason); }
      finished++;
      report(finished / added);
    }
    await breathe();
  } while (scenes.length);
  running = false;
  settle();
}

/** Resolves once every scene on the page has started. */
export async function staged(onProgress: (share: number) => void) {
  report = onProgress;
  if (running) report((finished + .7) / added);
  await parsed;
  if (running) await new Promise<void>(done => { settle = done; });
  onProgress(1);
}
