// The school rises in front of the sky before the deep water fills in.
export const waterStart = .41;
export const dimStart = .66;
export const surfaceEnd = .98;

export function frameBudget() {
  let previous = -1;
  let last = -Infinity;
  let next = 0;
  return (now: number, progress: number, force: boolean) => {
    const moving = previous !== progress;
    if (!force && (moving ? now-last < 15 : now < next-1)) return false;
    const interval = 1000/30;
    next = (force || moving || now-next > interval ? now : next) + interval;
    last = now;
    previous = progress;
    return true;
  };
}
