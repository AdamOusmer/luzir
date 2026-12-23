const life = 2.6;
const spacing = 1 / 20;
export const wakeRows = Math.ceil(life / spacing) + 2;
export const wakeStride = 5;
export const wakeColumns = 7;

// Buffers are allocated once and rows shift in place, so a frame creates no garbage.
export function createTrail(width, phase) {
  const points = new Float64Array(wakeRows * 3);
  const velocities = new Float64Array(wakeRows * 3);
  const placed = new Float64Array(wakeRows * 3);
  const ages = new Float64Array(wakeRows).fill(life);
  const previous = new Float64Array(3);
  const spread = new Float64Array(3);
  const pull = new Float64Array(3);
  let sinceRow = 0, now = 0, started = false;

  function step(source, dt, clock) {
    now = clock;
    if (!started) {
      for (let i = 0; i < points.length; i++) points[i] = source[i % 3];
      previous.set(source);
      started = true;
    }
    const drag = Math.exp(-dt * 2.2);
    const relax = 0.5 * (1 - Math.exp(-dt * 12));
    for (let row = wakeRows - 1; row > 0; row--) {
      const at = row * 3, newer = at - 3, older = Math.min(wakeRows - 1, row + 1) * 3;
      const age = ages[row] = Math.min(life, ages[row] + dt);
      const x = points[at], y = points[at + 1], z = points[at + 2];
      const loose = 0.6 + 0.7 * age;
      const airX = loose * (0.11 * Math.sin(2.3 * y + 1.1 * z + 0.8 * clock) + 0.06 * Math.cos(3.4 * z - 0.6 * clock));
      const airY = loose * (0.09 * Math.sin(2.1 * z + 1.3 * x + 0.7 * clock) + 0.05 * Math.cos(3.1 * x + 0.5 * clock)) - 0.06;
      const airZ = loose * 0.1 * Math.sin(2 * x - 1.2 * y - 0.7 * clock);
      for (let axis = 0; axis < 3; axis++) {
        const air = axis === 0 ? airX : axis === 1 ? airY : airZ;
        velocities[at + axis] *= drag;
        points[at + axis] += (velocities[at + axis] + air) * dt
          + relax * (0.5 * (points[newer + axis] + points[older + axis]) - points[at + axis]);
      }
    }
    for (let axis = 0; axis < 3; axis++) {
      velocities[axis] = (0.22 * (source[axis] - previous[axis])) / dt;
      points[axis] = source[axis];
      previous[axis] = source[axis];
    }
    sinceRow += dt;
    if (sinceRow >= spacing) {
      sinceRow %= spacing;
      points.copyWithin(3, 0, points.length - 3);
      velocities.copyWithin(3, 0, velocities.length - 3);
      ages.copyWithin(1, 0, wakeRows - 1);
      ages[0] = 0;
    }
  }

  // The ribbon faces the camera, so a turn never exposes a hard sheet edge.
  function write(vertices, view, margin) {
    for (let axis = 0; axis < 3; axis++) {
      const middle = (margin[axis] + margin[axis + 3]) / 2;
      spread[axis] = margin[axis + 3] - middle;
      pull[axis] = middle - points[axis];
    }
    for (let row = 0; row < wakeRows; row++) {
      const age = ages[row], at = row * 3;
      const hold = Math.exp(-4.2 * age);
      const sway = 0.13 * (age / life) * Math.min(1, age * 2);
      const wave = 2.3 * (now - age) + 1.2 * now + phase;
      placed[at] = points[at] + pull[0] * hold + sway * Math.sin(wave);
      placed[at + 1] = points[at + 1] + pull[1] * hold + sway * Math.cos(0.83 * wave + 1);
      placed[at + 2] = points[at + 2] + pull[2] * hold + sway * Math.sin(0.71 * wave + 2.4);
    }
    for (let pass = 0; pass < 9; pass++) {
      for (let at = 3; at < placed.length - 3; at++) {
        placed[at] = 0.5 * placed[at] + 0.25 * (placed[at - 3] + placed[at + 3]);
      }
    }
    const screen = (x, y, z, column) => x * view[column] + y * view[column + 3] + z * view[column + 6];
    const startX = placed[9] - placed[0], startY = placed[10] - placed[1], startZ = placed[11] - placed[2];
    const side = screen(spread[0], spread[1], spread[2], 1) * screen(startX, startY, startZ, 0)
      - screen(spread[0], spread[1], spread[2], 0) * screen(startX, startY, startZ, 1);
    const flip = side < 0 ? -1 : 1;
    let nx = 0, ny = 0, write = 0;
    for (let row = 0; row < wakeRows; row++) {
      const first = Math.max(0, row - 2), last = Math.min(wakeRows - 1, row + 2);
      const dx = placed[last * 3] - placed[first * 3];
      const dy = placed[last * 3 + 1] - placed[first * 3 + 1];
      const dz = placed[last * 3 + 2] - placed[first * 3 + 2];
      const tx = screen(dx, dy, dz, 0), ty = screen(dx, dy, dz, 1);
      const length = Math.hypot(tx, ty);
      const weight = row ? 0.55 * Math.min(1, length / 0.04) : 1;
      if (length > 1e-5) {
        nx += (-ty / length - nx) * weight;
        ny += (tx / length - ny) * weight;
      }
      const age = ages[row], t = age / life;
      const stretch = Math.min(1, length / (0.028 * (last - first)));
      const breath = 1 + 0.3 * t * Math.sin(2.6 * (now - age) + 0.9 * now + phase);
      const half = width * stretch * breath * (0.3 + 0.7 * Math.sqrt(t));
      const hold = flip * Math.exp(-5.5 * age);
      const offsetX = half * (nx * view[0] + ny * view[1]) + spread[0] * hold;
      const offsetY = half * (nx * view[3] + ny * view[4]) + spread[1] * hold;
      const offsetZ = half * (nx * view[6] + ny * view[7]) + spread[2] * hold;
      for (let column = 0; column < wakeColumns; column++) {
        const u = column / (wakeColumns - 1), direction = u * 2 - 1;
        vertices[write++] = placed[row * 3] + direction * offsetX;
        vertices[write++] = placed[row * 3 + 1] + direction * offsetY;
        vertices[write++] = placed[row * 3 + 2] + direction * offsetZ;
        vertices[write++] = u;
        vertices[write++] = t;
      }
    }
  }
  return { step, write };
}

export const moteCount = 70;

export function createMotes() {
  const motes = Array.from({ length: moteCount }, (_, i) => ({
    age: 1, span: 1.6 + 2.4 * Math.random(), delay: (i / moteCount) * 3, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, seed: Math.random(),
  }));
  const vertices = new Float32Array(moteCount * 5);
  function step(margins, dt, clock) {
    for (const mote of motes) {
      if (mote.delay > 0) {
        mote.delay -= dt;
        continue;
      }
      mote.age += dt / mote.span;
      if (mote.age >= 1) {
        [mote.x, mote.y, mote.z] = margins[Math.floor(Math.random() * margins.length)];
        mote.age = 0;
        mote.vx = (Math.random() - 0.5) * 0.5;
        mote.vy = (Math.random() - 0.4) * 0.4;
        mote.vz = (Math.random() - 0.5) * 0.5;
        continue;
      }
      const drag = Math.exp(-dt * 1.8);
      mote.vx *= drag;
      mote.vz *= drag;
      mote.vy = mote.vy * drag - 0.1 * dt;
      mote.x += (mote.vx + 0.07 * Math.sin(2.3 * mote.y + clock * 0.7 + mote.seed * 6)) * dt;
      mote.y += mote.vy * dt;
      mote.z += (mote.vz + 0.07 * Math.cos(2.1 * mote.x + clock * 0.6)) * dt;
    }
  }
  function write() {
    motes.forEach(({ x, y, z, age, seed, delay }, i) => vertices.set([x, y, z, delay > 0 ? 1 : age, seed], i * 5));
    return vertices;
  }
  return { step, write };
}
