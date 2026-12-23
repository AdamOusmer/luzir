import { calm, onArrival, whileSeen } from './liveness';
import { look, pointer } from './gaze';

interface Body {
  svg: SVGSVGElement; eyes: SVGElement; gaze: { x: number; y: number };
  x: number; y: number; vx: number; vy: number;
  angle: number; spin: number;
  r: number; w: number; h: number; mass: number; drop: number;
}

const gravity = 2900;
const bounce = .32;
const pushReach = 26;
const stillTravel = 1;
const stillSeconds = 1;

export function pile(container: HTMLElement) {
  if (calm.matches) return;
  const svgs = Array.from(container.querySelectorAll('svg'));
  let width = 0, height = 0, age = 0, landed = false;
  let bodies: Body[] = [];
  const finger = { x: 0, y: 0, vx: 0, vy: 0, ready: false };
  let asleep = false, still = 0;
  let marks: { x: number; y: number }[] = [];

  function size() {
    const nextWidth = container.clientWidth, nextHeight = container.clientHeight;
    if (!nextWidth || (nextWidth === width && nextHeight === height)) return;
    const [oldWidth, oldHeight] = [width, height];
    width = nextWidth;
    height = nextHeight;
    asleep = false;
    marks = [];
    const unit = Math.sqrt(width * height * .36 / (svgs.length * 4300));
    bodies = svgs.map((svg, index) => {
      const { width: w, height: h } = svg.viewBox.baseVal;
      const r = (w + h) / 4 * unit * .97;
      svg.style.width = `${w * unit}px`;
      svg.style.height = `${h * unit}px`;
      const known = bodies[index];
      const lane = ((index * 7) % svgs.length + .5) / svgs.length;
      return {
        svg, eyes: svg.lastElementChild as SVGElement, gaze: known?.gaze ?? { x: 0, y: 0 },
        x: known ? known.x / oldWidth * width : r + lane * (width - 2 * r),
        y: known ? known.y / oldHeight * height : -r * 1.4,
        vx: known?.vx ?? (index % 2 ? 160 : -160), vy: 0,
        angle: known?.angle ?? (index % 3 - 1) * .5, spin: 0,
        r, w: w * unit, h: h * unit, mass: r * r, drop: index * .075,
      };
    });
  }

  function step(dt: number) {
    for (const body of bodies) {
      if (age < body.drop) continue;
      body.vy += gravity * dt;
      body.x += body.vx * dt;
      body.y += body.vy * dt;
      // A low centre of mass rolls each face back upright.
      body.spin += (-Math.sin(body.angle) * 95 - body.spin * 4) * dt;
      body.angle += body.spin * dt;
      const floor = height - body.r - 6;
      if (body.y > floor) {
        body.y = floor;
        if (body.vy > 90) body.vy *= -bounce; else body.vy = 0;
        body.vx *= Math.exp(-5 * dt);
        body.spin += (body.vx / body.r - body.spin) * Math.min(1, dt * 7);
      }
      if (body.x < body.r) { body.x = body.r; body.vx = Math.abs(body.vx) * bounce; }
      if (body.x > width - body.r) { body.x = width - body.r; body.vx = -Math.abs(body.vx) * bounce; }
    }
    for (let pass = 0; pass < 4; pass++) {
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) collide(bodies[i], bodies[j]);
        if (finger.ready) push(bodies[i]);
      }
    }
  }

  function collide(a: Body, b: Body) {
    if (age < a.drop || age < b.drop) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    const reach = a.r + b.r, distance = Math.hypot(dx, dy) || .01;
    if (distance >= reach) return;
    const nx = dx / distance, ny = dy / distance;
    const share = b.mass / (a.mass + b.mass);
    const overlap = (reach - distance) * .55;
    a.x -= nx * overlap * share; a.y -= ny * overlap * share;
    b.x += nx * overlap * (1 - share); b.y += ny * overlap * (1 - share);
    const approach = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    if (approach >= 0) return;
    const impulse = -(1 + (approach < -90 ? bounce : 0)) * approach;
    a.vx -= nx * impulse * share; a.vy -= ny * impulse * share;
    b.vx += nx * impulse * (1 - share); b.vy += ny * impulse * (1 - share);
    const slip = (b.vx - a.vx) * -ny + (b.vy - a.vy) * nx;
    a.spin += slip / a.r * .06; b.spin += slip / b.r * .06;
  }

  function push(body: Body) {
    const dx = body.x - finger.x, dy = body.y - finger.y;
    const reach = body.r + pushReach, distance = Math.hypot(dx, dy) || .01;
    if (distance >= reach) return;
    const nx = dx / distance, ny = dy / distance;
    body.x += nx * (reach - distance) * .3;
    body.y += ny * (reach - distance) * .3;
    const speed = Math.min(1500, Math.max(0, finger.vx * nx + finger.vy * ny));
    const gain = speed - (body.vx * nx + body.vy * ny);
    if (gain > 0) { body.vx += nx * gain * .5; body.vy += ny * gain * .5; }
  }

  function rest(dt: number) {
    const travelled = marks.length ? Math.max(...bodies.map((body, i) => Math.hypot(body.x - marks[i].x, body.y - marks[i].y))) : Infinity;
    if (age < bodies.length * .075 || travelled > stillTravel) {
      marks = bodies.map(({ x, y }) => ({ x, y }));
      still = 0;
      return;
    }
    still += dt;
    asleep = still > stillSeconds;
  }

  const wake = whileSeen(container, (_, dt) => {
    size();
    if (!landed || !width) return;
    age += dt;
    const box = container.getBoundingClientRect();
    const scale = box.width / width;
    const x = (pointer.x - box.left) / scale, y = (pointer.y - box.top) / scale;
    const present = pointer.x >= 0 && scale < 1.02;
    if (present && finger.ready && dt) {
      finger.vx = (x - finger.x) / dt;
      finger.vy = (y - finger.y) / dt;
    } else finger.vx = finger.vy = 0;
    finger.x = x; finger.y = y; finger.ready = present;
    if (present && bodies.some(body => Math.hypot(body.x - x, body.y - y) < body.r + pushReach)) {
      asleep = false;
      marks = [];
    }
    if (!asleep) {
      const steps = Math.max(1, Math.round(dt * 120));
      for (let i = 0; i < steps; i++) step(dt / steps);
      rest(dt);
    }
    for (const body of bodies) {
      if (!asleep) body.svg.style.transform = `translate(${(body.x - body.w / 2).toFixed(1)}px, ${(body.y - body.h / 2).toFixed(1)}px) rotate(${body.angle.toFixed(3)}rad)`;
      look(body.eyes, body.gaze, box.left + body.x * scale, box.top + body.y * scale, dt, body.angle);
    }
  });

  // Taking the still faces out of the layout first keeps their exit from counting as a layout shift.
  container.style.display = 'none';
  container.getBoundingClientRect();
  container.style.display = '';
  container.classList.add('loose');
  svgs.forEach((svg, index) => {
    svg.style.transform = 'translateY(-200vh)';
    svg.style.setProperty('--wait', `${-(index * 1.37 % 4.6)}s`);
  });
  onArrival(container, () => { landed = true; wake(); });
}
