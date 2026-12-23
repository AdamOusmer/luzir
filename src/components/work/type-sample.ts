import { calm, onArrival, whileSeen } from './liveness';
import { pointer } from './gaze';
import { quality } from '../quality';

const lines = 58;
const rest = 2.5;

export function typeSample(scene: HTMLElement) {
  const canvas = scene.querySelector('canvas')!;
  const context = canvas.getContext('2d')!;
  const slots = Array.from(scene.querySelectorAll<HTMLElement>('.slot'), slot => Array.from(slot.children) as HTMLElement[]);
  let time = 4, turn = 0, wait = rest, arrived = false, lift = 0;
  let ink: CanvasGradient | null = null, inkWidth = -1;

  function gradient(w: number) {
    if (ink && inkWidth === w) return ink;
    inkWidth = w;
    ink = context.createLinearGradient(0, 0, w, 0);
    ink.addColorStop(0, '#e2646f'); ink.addColorStop(.42, '#f0c3b8');
    ink.addColorStop(.6, '#cfe6de'); ink.addColorStop(1, '#2fb0ad');
    return ink;
  }

  function roll() {
    slots.forEach((glyphs, index) => {
      const from = glyphs[turn % glyphs.length], to = glyphs[(turn + 1) % glyphs.length];
      const timing = { duration: 980, delay: index * 95, easing: 'cubic-bezier(.72,0,.17,1)', fill: 'backwards' } as const;
      to.style.visibility = 'visible';
      to.animate([{ transform: 'translateY(112%) rotate(7deg)' }, { transform: 'none' }], timing);
      from.animate([{ transform: 'none' }, { transform: 'translateY(-112%) rotate(-7deg)' }], timing)
        .finished.then(() => { from.style.visibility = 'hidden'; }, () => {});
    });
    turn++;
  }

  // Hairlines gather into a ribbon, then spread. The pointer lifts the nearest stretch.
  function draw(dt: number) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    const scale = Math.min(devicePixelRatio, 1.5) * quality();
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);
    }
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.clearRect(0, 0, w, h);
    context.strokeStyle = gradient(w);
    context.lineWidth = .8;
    lift += ((pointer.x < 0 ? 0 : 1) - lift) * Math.min(1, dt * 2);
    const px = pointer.x / w, py = (pointer.y / h - .55) * lift;
    for (let i = 0; i < lines; i++) {
      const s = i / (lines - 1) - .5;
      context.globalAlpha = .1 + .34 * (1 - Math.abs(s) * 2);
      context.beginPath();
      for (let step = 0; step <= 72; step++) {
        const x = step / 72;
        const pinch = .12 + .88 * Math.sin((x - .53) * 2.6 + .3 * Math.sin(time * .31)) ** 2;
        const near = Math.exp(-(((x - px) * 5) ** 2));
        const y = .6 + .13 * Math.sin(x * 5.2 + time * .38) - .05 * Math.sin(x * 9 - time * .27)
          + s * pinch * (.72 + .08 * Math.sin(time * .5 + x * 4)) + near * py * .26 * (1 - Math.abs(s));
        if (step) context.lineTo(x * w, y * h); else context.moveTo(0, y * h);
      }
      context.stroke();
    }
  }

  whileSeen(scene, (_, dt) => {
    time += dt;
    draw(dt);
    if (!arrived || calm.matches) return;
    wait -= dt;
    if (wait > 0) return;
    wait = rest + 1;
    roll();
  });
  onArrival(scene, () => { arrived = true; wait = 1.1; });
}
