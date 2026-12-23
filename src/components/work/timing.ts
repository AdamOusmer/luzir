export const stepScreens = .9;
export const stopAt = (index: number) => index * stepScreens;

const commitAfter = .22;
const maxLean = .07;

export function createStops(position: number, last: number) {
  const clamp = (index: number) => Math.min(last, Math.max(0, index));
  let current = clamp(Math.round(position)), forward = true, furthest = position;
  return {
    get current() { return current; },
    follow(position: number) {
      if (forward ? position < furthest - commitAfter : position > furthest + commitAfter) {
        forward = !forward;
        furthest = position;
      }
      furthest = forward ? Math.max(furthest, position) : Math.min(furthest, position);
      current = forward
        ? Math.max(current, clamp(Math.ceil(position - commitAfter)))
        : Math.min(current, clamp(Math.floor(position + commitAfter)));
      return current;
    },
  };
}

export function leanAt(position: number, current: number, last: number) {
  const pulled = Math.max(-1, Math.min(1, position - current));
  return current + maxLean * (current === last ? Math.min(0, pulled) : current ? pulled : Math.max(0, pulled));
}

export function createGlide(value: number, stiffness = 5.4) {
  let speed = 0;
  return {
    get value() { return value; },
    get speed() { return speed; },
    jump(target: number) { value = target; speed = 0; },
    advance(target: number, dt: number) {
      const away = value - target, push = speed + stiffness * away, fade = Math.exp(-stiffness * dt);
      value = target + (away + push * dt) * fade;
      speed = (speed - stiffness * push * dt) * fade;
    },
  };
}
