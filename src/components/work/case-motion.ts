import { hiddenAbove, scrollTop } from '../../layouts/page';
import { ramp } from '../journey';
import { calm, setLive, whileSeen } from './liveness';
import { look, pointer } from './gaze';

export function caseMotion(root: HTMLElement) {
  const cover = root.querySelector<HTMLElement>('.opening')!;
  const story = root.querySelector<HTMLElement>('.story')!;
  const sections = Array.from(story.querySelectorAll<HTMLElement>('section'), section => ({
    text: section.querySelector<HTMLElement>('.text')!,
    figure: section.querySelector<HTMLElement>('.figure'),
    run: section.querySelector<HTMLElement>('[data-run]'),
    enter: 0, rise: 0,
    lastEnter: NaN, lastFigure: NaN, lastRun: NaN,
  }));
  let height = 0, above = 0, storyTop = 0, lastRecede = NaN;

  // Untransformed positions, so an entrance never feeds back into its own progress.
  function pageTop(element: HTMLElement) {
    let top = 0;
    for (let node: HTMLElement | null = element; node; node = node.offsetParent as HTMLElement | null) top += node.offsetTop;
    return top - above;
  }
  function measure() {
    height = innerHeight;
    above = hiddenAbove();
    storyTop = pageTop(story);
    for (const section of sections) {
      section.enter = pageTop(section.text);
      section.rise = section.figure ? pageTop(section.figure) : 0;
    }
    update();
  }
  function update() {
    if (calm.matches) {
      setLive(cover, true);
      cover.style.removeProperty('--recede');
      lastRecede = NaN;
      for (const section of sections) {
        section.text.style.removeProperty('--enter');
        section.figure?.style.removeProperty('--figure');
        section.run?.style.removeProperty('--run');
        section.lastEnter = section.lastFigure = section.lastRun = NaN;
      }
      return;
    }
    const covered = 1 - (storyTop - scrollTop()) / height;
    const recede = ramp(covered);
    if (recede !== lastRecede) {
      lastRecede = recede;
      cover.style.setProperty('--recede', String(recede));
    }
    setLive(cover, covered < 1);
    const through = (top: number, from: number, to: number) => ramp((scrollTop() + height - top) / height, from, to);
    for (const section of sections) {
      const enter = through(section.enter, .04, .26);
      if (enter !== section.lastEnter) {
        section.lastEnter = enter;
        section.text.style.setProperty('--enter', String(enter));
      }
      if (section.figure) {
        const figure = through(section.rise, .02, .46);
        if (figure !== section.lastFigure) {
          section.lastFigure = figure;
          section.figure.style.setProperty('--figure', String(figure));
        }
      }
      if (section.run) {
        const run = Math.min(1, Math.max(0, (scrollTop() + height * .8 - section.rise) / (height * .45)));
        if (run !== section.lastRun) {
          section.lastRun = run;
          section.run.style.setProperty('--run', String(run));
        }
      }
    }
  }

  const light = new IntersectionObserver(entries => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting) continue;
      light.unobserve(target);
      target.classList.add('illuminate');
    }
  }, { rootMargin: '0px 0px -14%' });
  story.querySelectorAll('h2').forEach(title => light.observe(title));

  window.addEventListener('scroll', update, { passive: true });
  calm.addEventListener('change', measure);
  const size = new ResizeObserver(measure);
  for (const part of [cover, story]) size.observe(part);

  story.querySelectorAll<SVGSVGElement>('.face').forEach(face => {
    const eyes = face.lastElementChild as SVGElement, gaze = { x: 0, y: 0 };
    whileSeen(face, (_, dt) => {
      const box = face.getBoundingClientRect();
      look(eyes, gaze, box.left + box.width / 2, box.top + box.height / 2, dt);
    });
  });
  story.querySelectorAll<HTMLElement>('[data-weights]').forEach(weighNumbers);
}

// Each digit takes on weight as the pointer nears it. Without one, a slow wave passes through.
function weighNumbers(line: HTMLElement, row: number) {
  if (calm.matches) return;
  const label = line.textContent!;
  const digits = Array.from(label, digit => {
    const span = document.createElement('span');
    span.textContent = digit;
    span.setAttribute('aria-hidden', 'true');
    return span;
  });
  const spoken = document.createElement('span');
  spoken.className = 'spoken';
  spoken.textContent = label;
  line.replaceChildren(spoken, ...digits);
  const weights = digits.map(() => 400);
  whileSeen(line, (now, dt) => {
    const box = line.getBoundingClientRect();
    const near = pointer.x >= 0 && pointer.y > box.top - box.height && pointer.y < box.bottom + box.height;
    const x = (pointer.x - box.left) / digits[digits.length - 1].offsetLeft * digits.length;
    digits.forEach((digit, index) => {
      const pull = near
        ? Math.exp(-(((index + .5 - x) / 1.7) ** 2))
        : .5 + .5 * Math.sin(now / 900 - index * .62 - row * 1.1);
      weights[index] += (400 + 300 * pull - weights[index]) * (1 - Math.exp(-dt * 8));
      digit.style.fontWeight = weights[index].toFixed(0);
    });
  });
}
