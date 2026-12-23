const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = t => t * t * (3 - 2 * t);
const spring = value => ({ value, velocity: 0 });
const closed = 1.5;
const spread = 0.1;

function follow(state, target, frequency, damping, dt) {
  state.velocity += ((target - state.value) * frequency ** 2 - 2 * damping * frequency * state.velocity) * dt;
  state.value += state.velocity * dt;
}

/** Holds the butterfly in front of the viewer. Its wings open on cue, then beat once and lie flat. */
export function createPerformance() {
  const position = [0, 0, 0];
  const wings = [-1, 1].flatMap(side => [0, 1].map(lobe => ({
    side, lobe, root: spring(closed), tip: spring(closed), twist: spring(0),
  })));
  const abdomen = spring(0.1), lean = spring(0), sway = spring(0);
  let time = 0, openness = 0, settling = false, settled = 0;

  function step(dt) {
    time += dt;
    let target;
    if (settling) {
      settled += dt;
      const raise = smooth(clamp(settled / 0.3, 0, 1)) * (1 - smooth(clamp((settled - 0.3) / 0.45, 0, 1)));
      target = spread * (1 - clamp(settled, 0, 1)) + 0.85 * raise;
    } else {
      // Slow breathing keeps the wings alive between cues.
      target = closed + (spread - closed) * openness + 0.07 * Math.sin(time * 1.7) * (0.3 + openness);
    }
    position[1] = 0.025 * Math.sin(time * 1.1);
    for (const wing of wings) {
      follow(wing.root, target + (settling ? 0 : 0.05 * wing.lobe), settling ? 18 : 5.2 - 0.7 * wing.lobe, settling ? 0.9 : 0.72, dt);
      follow(wing.tip, wing.root.value, settling ? 13 : 8, 0.75, dt);
      follow(wing.twist, clamp(-0.04 * wing.root.velocity, -0.4, 0.4), 14, 0.85, dt);
    }
    follow(lean, settling ? 0 : 0.07 * Math.sin(time * 0.9), 6, 1, dt);
    follow(sway, settling ? 0 : 0.2 * Math.sin(time * 0.63), 3, 1, dt);
    follow(abdomen, 0.1 - 0.12 * (wings[0].root.value - 0.3), 9, 0.8, dt);
  }

  return {
    position, wings, abdomen, step,
    still: true,
    open: amount => { openness = amount; },
    settle: () => { settling = true; },
    settledFor: () => settled,
    // Sway turns the body about its length and lean tips its head toward the viewer.
    frame() {
      const cl = Math.cos(lean.value), sl = Math.sin(lean.value);
      const cs = Math.cos(sway.value), ss = Math.sin(sway.value);
      return { right: [cs, ss * sl, -ss * cl], forward: [0, cl, sl], up: [ss, -cs * sl, cs * cl] };
    },
  };
}
