type Box = { left: number; top: number; height: number };

const pen = document.createElement('canvas').getContext('2d')!;

function letterBoxes(title: Element) {
  const drawn = title.querySelectorAll('.letter .face');
  if (drawn.length) return Array.from(drawn, face => face.getBoundingClientRect());
  const boxes: DOMRect[] = [];
  const texts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node; node = texts.nextNode();) {
    for (let i = 0; i < node.nodeValue!.length; i++) {
      if (!node.nodeValue![i].trim()) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      boxes.push(range.getBoundingClientRect());
    }
  }
  return boxes;
}

function finishEntrance(title: Element) {
  for (let element: Element | null = title; element && element !== document.body; element = element.parentElement) {
    for (const animation of element.getAnimations()) {
      if (animation.timeline === document.timeline && animation.effect?.getComputedTiming().endTime !== Infinity) animation.finish();
    }
  }
}

function inkBox(letter: HTMLElement, line: DOMRect): Box {
  const { font } = getComputedStyle(letter);
  pen.font = font;
  const ink = pen.measureText(letter.textContent!);
  return {
    left: line.left - ink.actualBoundingBoxLeft,
    top: line.top + ink.fontBoundingBoxAscent - ink.actualBoundingBoxAscent,
    height: ink.actualBoundingBoxAscent + ink.actualBoundingBoxDescent,
  };
}

export function land(word: HTMLElement, title: HTMLElement | null, duration: number) {
  const letters = Array.from(word.children as HTMLCollectionOf<HTMLElement>).filter(letter => letter.textContent!.trim());
  if (title) finishEntrance(title);
  const places = title ? letterBoxes(title) : [];
  const seen = places.length === letters.length
    && places.every(({ left, right, top, bottom }) => right > 0 && left < innerWidth && bottom > 0 && top < innerHeight);
  const drawn = !!title?.querySelector('.letter .face');
  const range = document.createRange();
  const starts = letters.map(letter => {
    range.selectNodeContents(letter);
    const line = range.getBoundingClientRect();
    return { line, box: drawn ? inkBox(letter, line) : line as Box, frame: letter.getBoundingClientRect() };
  });
  const animations = letters.map((letter, i) => {
    const delay = i * 28;
    if (!seen) {
      return letter.animate({ opacity: [1, 0], transform: ['none', 'translateX(.3em)'] },
        { duration: duration * .5, delay, easing: 'ease-in', fill: 'both' });
    }
    const { box, frame } = starts[i], place = places[i];
    const scale = place.height / box.height;
    const x = place.left - frame.left - (box.left - frame.left) * scale;
    const y = place.top - frame.top - (box.top - frame.top) * scale;
    return letter.animate({ transform: ['none', `translate(${x}px, ${y}px) scale(${scale})`] },
      { duration: duration - delay, delay, easing: 'cubic-bezier(.6, 0, .15, 1)', fill: 'both' });
  });
  const swap = { duration: 240, delay: seen ? duration : duration * .35, fill: 'both', easing: 'ease-in-out' } as const;
  if (seen) animations.push(word.animate({ opacity: [1, 0] }, { ...swap, delay: duration + 120 }));
  if (title) animations.push(title.animate({ opacity: [0, 1] }, swap));
  return () => animations.forEach(animation => animation.cancel());
}
