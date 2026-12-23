const memory = 24, memoryStep = 1 / 22;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export type Point = [number, number];
export type Colour = [number, number, number];

export const glows = {
  rose: [1, .74, .78],
  amber: [1, .62, .44],
  ice: [.36, .92, .98],
  pearl: [.72, .60, .68],
} satisfies Record<string, Colour>;
export type Glow = keyof typeof glows;

// Where to put the jellyfish. `size` and `centre` are in half-canvas heights, angles in radians.
// `drift` scales the idle wandering, and `roll` is for a path that already steers the body.
export interface Aim {
  size: number; centre: Point; turn: number; tilt: number; heart: Colour;
  veil: number; drift: number; roll?: number;
}

function rotation(yaw: number, pitch: number, roll: number) {
  const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const [cr, sr] = [Math.cos(roll), Math.sin(roll)];
  return [[cy, sp * sy, -cp * sy], [0, cp, sp], [sy, -sp * cy, cp * cy]]
    .flatMap(([x, y, z]) => [cr * x - sr * y, sr * x + cr * y, z]);
}

// The living part: its pulse, its lean towards the pointer and the tentacles that follow it.
export function createSwimmer() {
  const pointer: Point = [0, 0], gaze: Point = [0, 0];
  const past = new Float32Array(memory * 4), track = new Float32Array(memory * 2), trail = new Float32Array(memory * 3);
  let time = 0, beat = 2.2, fall = 0, offset = 0, drift = 0, lean = 0, stored = 0;
  let bank = 0, across = 0, tracked = false;

  function remember(dt: number) {
    stored += dt;
    while (stored > memoryStep) {
      stored -= memoryStep;
      past.copyWithin(4, 0, (memory - 1) * 4);
      track.copyWithin(2, 0, (memory - 1) * 2);
    }
    past.set([offset, lean, fall, 0]);
  }

  // Turns the track across the screen into the frame of the bell, for the tentacles to follow.
  function follow([x, y]: Point, view: number[], size: number) {
    if (tracked) track.set([x, y]);
    else for (let i = 0; i < memory; i++) track.set([x, y], i * 2);
    for (let i = 0; i < memory; i++) {
      const dx = (track[i * 2] - x) * .5 / size, dy = (track[i * 2 + 1] - y) * .5 / size;
      for (let axis = 0; axis < 3; axis++) trail[i * 3 + axis] = view[axis * 3] * dx + view[axis * 3 + 1] * dy;
    }
  }

  return {
    gaze,
    get time() { return time; },
    // Both from -1 to 1, up and right positive.
    look(x: number, y: number) {
      pointer[0] = x;
      pointer[1] = y;
    },
    // `speed` is how fast it is being carried down; it swims harder and its tentacles lift.
    advance(dt: number, speed = 0) {
      time += dt;
      fall += (clamp(speed * 1.1, -.55, 1) - fall) * (1 - Math.exp(-dt * 4));
      beat += dt * (1.75 + 2.6 * Math.min(1, Math.abs(speed)));
      for (const axis of [0, 1]) gaze[axis] += (pointer[axis] - gaze[axis]) * (1 - Math.exp(-dt * 2));
      const goal = gaze[0] * .34 + .07 * Math.sin(time * .31);
      drift += ((goal - offset) * 3.2 - drift * 2.6) * dt;
      offset += drift * dt;
      lean += (-drift * .75 + .05 * Math.sin(time * .43) - lean) * (1 - Math.exp(-dt * 3));
    },
    // Without a `dt` it holds still, with everything hanging straight.
    pose(aim: Aim, dt = 0) {
      const wave = .5 + .5 * Math.cos(beat - .55 * Math.sin(beat));
      const size = aim.size * (1 + .08 * Math.abs(fall));
      const centre: Point = [
        aim.centre[0] + .06 * aim.drift * Math.sin(time * .42),
        aim.centre[1] + .02 * Math.sin(time * .84) + .025 * wave + .05 * gaze[1] - .08 * fall,
      ];
      if (!dt) tracked = false;
      // It banks into a turn like a swimmer, unless its path already steers it.
      const pull = aim.roll || !tracked ? 0 : clamp((centre[0] - across) / dt * -.32, -.75, .75);
      bank = dt ? bank + (pull - bank) * (1 - Math.exp(-dt * 4)) : 0;
      across = centre[0];
      const view = rotation(aim.turn + time * .05 + gaze[0] * .25, aim.tilt - gaze[1] * .12, (aim.roll ?? 0) + bank);
      remember(dt);
      follow(centre, view, size);
      tracked = dt > 0;
      return { time, beat, past, trail, view, size, centre, charge: wave * wave, heart: aim.heart, veil: aim.veil };
    },
  };
}
