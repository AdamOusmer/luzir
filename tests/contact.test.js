import { afterEach, mock, spyOn, test } from 'bun:test';
import assert from 'node:assert/strict';
import { POST } from '../src/server/contact-preview.js';
import { onRequestPost } from '../functions/api/contact.js';

afterEach(() => mock.restore());

function request(fields = {}, origin = 'https://luzir.ca') {
  return new Request('https://luzir.ca/api/contact', {
    method: 'POST',
    headers: { origin },
    body: new URLSearchParams({
      name: 'Jane', email: 'jane@example.com', message: 'Design & engineering', ...fields,
    }),
  });
}

test('preview validates without sending or claiming delivery', async () => {
  assert.deepEqual(await (await POST({ request: request() })).json(), { ok: true, preview: true });
  for (const fields of [{ website: 'bot' }, { name: '  ' }, { email: 'bad' }, { message: ' '.repeat(5) }, { message: 'x'.repeat(3001) }]) {
    assert.equal((await POST({ request: request(fields) })).status, 400);
  }
  assert.equal((await POST({ request: request({}, 'https://example.com') })).status, 403);
});

test('delivery uses one fixed recipient and only confirms an accepted email', async () => {
  const env = { CF_ACCOUNT_ID: 'test', CF_EMAIL_TOKEN: 'test' };
  const send = () => onRequestPost({ request: request(), env });
  const provider = spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ success: true, result: { queued: ['adam@luzir.ca'] } }));
  assert.equal((await onRequestPost({ request: request(), env: {} })).status, 502);
  assert.equal(provider.mock.calls.length, 0);
  assert.deepEqual(await (await send()).json(), { ok: true });
  assert.equal(provider.mock.calls.length, 1);
  const payload = JSON.parse(provider.mock.calls[0][1].body);
  assert.equal(payload.to, 'adam@luzir.ca');
  assert.equal(payload.reply_to, 'jane@example.com');
  assert.match(payload.text, /Design & engineering/);
  provider.mockImplementation(async () => Response.json({}, { status: 429 }));
  assert.equal((await send()).status, 502);
  provider.mockImplementation(async () => Response.json({ success: true, result: { permanent_bounces: ['adam@luzir.ca'] } }));
  assert.equal((await send()).status, 502);
});

test('every flower mesh is finite, indexable and grows from its stem', async () => {
  const { bud, flower, flowerMesh, half, stemPart, stride } = await import('../src/components/poppy/model.js');
  for (const plant of [flower,half,bud]) {
    const { vertices, indices } = flowerMesh(plant);
    const count = vertices.length/stride;
    assert.ok(count < 65536 && vertices.every(Number.isFinite));
    assert.ok(indices.every(i => i < count));
    const roots = new Set();
    for (let i=0; i<count; i++) {
      const [x,y,z,,,,along,,part] = vertices.subarray(stride*i,stride*i+9);
      if (part >= stemPart || along) continue;
      assert.ok(Math.hypot(x,y,z) < 8.5, 'petals start inside the stem');
      roots.add(part);
    }
    assert.equal(roots.size,plant.spathes.length);
  }
});

test('nested petals stay apart and the stem bends without a kink', async () => {
  const { bud, flower, half, meridian, stemRing } = await import('../src/components/poppy/model.js');
  const radiusAt = (points,height) => {
    const i = points.findIndex(p => p.height >= height);
    return i < 0 ? undefined : points[i].radius;
  };
  for (const { spathes } of [flower,half]) for (const turn of [0,.4,.8,1.2,1.6,2,2.4,2.8]) {
    for (const height of [30,50,70,90]) {
      const radii = spathes.map(shape => radiusAt(meridian(shape,turn),height));
      for (let i=1; i<radii.length; i++) {
        if (radii[i-1] === undefined || radii[i] === undefined) continue;
        assert.ok(radii[i-1] > radii[i]+1, `petal ${i} crosses its neighbour at ${turn}, ${height}`);
      }
    }
  }
  for (const plant of [flower,half,bud]) for (let t=.02; t<=1; t+=.02) {
    const a = stemRing(t-.02,plant).tangent, b = stemRing(t,plant).tangent;
    assert.ok(a[0]*b[0]+a[1]*b[1]+a[2]*b[2] > .99);
  }
});

test('flower scheduling targets 60 frames per second on standard and high refresh displays', async () => {
  const { frameBudget } = await import('../src/components/scene.ts');
  for (const hz of [60,90,120,144]) {
    const due = frameBudget(60);
    let frames=0;
    for (let i=0; i<hz*10; i++) {
      if (due(1000*i/hz,0,i===0)) frames++;
    }
    assert.equal(frames,600);
  }
});

test('scenes that start at different times still draw on the same frames', async () => {
  const { frameBudget } = await import('../src/components/scene.ts');
  const scenes = [[60,0],[60,3],[30,7]].map(([fps,start]) => ({ due:frameBudget(fps), start, drawn:0 }));
  let redraws = 0;
  for (let i=0; i<1200; i++) {
    let drew = false;
    for (const scene of scenes) {
      if (i < scene.start || !scene.due(1000*i/120,0,i === scene.start)) continue;
      scene.drawn++;
      drew = true;
    }
    redraws += drew;
  }
  assert.ok(redraws <= 604, `${redraws} redraws in 10 seconds`);
  assert.ok(scenes[0].drawn >= 598 && scenes[2].drawn >= 298);
});

test('the flower uses six distinct landing page colors', async () => {
  const { garnet } = await import('../src/components/hero/colors.ts');
  const { spathes } = await import('../src/components/poppy/model.js');
  const dyes = spathes.flatMap(shape => shape.dyes);
  const palette = new Set(Object.values(garnet).map(rgb =>
    '#' + rgb.map(channel => Math.round(channel * 255).toString(16).padStart(2, '0')).join('')
  ));
  assert.equal(new Set(dyes).size,6);
  for (const dye of dyes) {
    assert.ok(palette.has(dye.toLowerCase()), `Unmatched petal colour ${dye}`);
  }
});

test('the flower light rests, swells and fades without a jump', async () => {
  const { pulse } = await import('../src/components/poppy/pulse.js');
  assert.deepEqual(pulse(0),{ core:0, edge:0 });
  let last = pulse(0), peak = 0, dark = 0;
  for (let i=1; i<=60*60; i++) {
    const next = pulse(i/60);
    for (const key of ['core','edge']) {
      assert.ok(next[key] >= 0 && next[key] <= 1);
      assert.ok(Math.abs(next[key]-last[key]) < .01, 'light never jumps between frames');
    }
    peak = Math.max(peak,next.core);
    dark += next.core === 0 && next.edge === 0;
    last = next;
  }
  assert.ok(peak > .99 && dark > 60*8);
});

test('each Work scroll commits to one project and glides there without overshoot', async () => {
  const { createGlide, createStops, leanAt } = await import('../src/components/work/timing.ts');
  const route = createStops(0, 3);
  const through = (...positions) => positions.map(position => route.follow(position));
  assert.deepEqual(through(.15, .3, .5, .5, .5, 1), [0, 1, 1, 1, 1, 1]);
  assert.deepEqual(through(.9, 1, 1.5, 1.5, 2), [1, 1, 2, 2, 2]);
  assert.deepEqual(through(1.5, 1.5, 1, 1), [1, 1, 1, 1]);
  assert.deepEqual(through(1.4, 3.6, 3.5, 3.1, 3), [2, 3, 3, 3, 3]);
  assert.equal(createStops(2.7, 3).current, 3);
  assert.equal(leanAt(9, 3, 3), 3);
  assert.equal(leanAt(-1, 0, 3), 0);
  for (const fps of [30, 60, 120]) {
    const glide = createGlide(0);
    let before = 0;
    for (let i = 0; i < fps * 1.5; i++) {
      glide.advance(1, 1 / fps);
      assert.ok(glide.value >= before && glide.value <= 1);
      before = glide.value;
    }
    assert.ok(glide.value > .99);
  }
});
