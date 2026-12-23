// The school rises in front of the sky before the deep water fills in.
export const waterStart = .41;
export const dimStart = .66;
export const surfaceEnd = .98;

// Scenes keep one shared beat, so their frames land together and the display redraws less often.
// The beat follows the display, which is rarely exactly 60 Hz.
const beat = 1000/60;
let origin: number | undefined;

export function frameBudget(fps = 30) {
  const interval = 1000/fps;
  let previous = -1;
  let last = -Infinity;
  let next = 0;
  return (now: number, progress: number, force: boolean) => {
    const moving = previous !== progress;
    if (!force && (moving ? now-last < 15 : now < next-1)) return false;
    origin ??= now;
    if (!force && !moving) {
      const late = (now-origin+beat/2)%beat - beat/2;
      if (Math.abs(late) < 2) origin += late*.1;
    }
    next = origin + (Math.floor((now-origin+1)/interval) + 1)*interval;
    last = now;
    previous = progress;
    return true;
  };
}
