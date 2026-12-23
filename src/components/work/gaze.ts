import { paint } from '../paint';
import { calm } from './liveness';

const pointer = { x: -1, y: -1 };
window.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  pointer.x = event.clientX;
  pointer.y = event.clientY;
}, { passive: true });

export { pointer };

export interface Look { x: number; y: number }

// Eases the eyes toward the pointer. Units are the face's own 100-unit grid.
export function look(eyes: SVGElement, current: Look, centreX: number, centreY: number, dt: number, tilt = 0, reach = 6) {
  let x = 0, y = 0;
  if (pointer.x >= 0 && !calm.matches) {
    const dx = (pointer.x - centreX) / innerWidth * 1.8;
    const dy = (pointer.y - centreY) / innerHeight * 1.8;
    const pull = reach / Math.max(1, Math.hypot(dx, dy));
    x = (dx * Math.cos(tilt) + dy * Math.sin(tilt)) * pull;
    y = (dy * Math.cos(tilt) - dx * Math.sin(tilt)) * pull;
  }
  const ease = 1 - Math.exp(-dt * 9);
  current.x += (x - current.x) * ease;
  current.y += (y - current.y) * ease;
  paint(eyes, 'translate', `${current.x.toFixed(2)}px ${current.y.toFixed(2)}px`);
}
