import { rest } from '../rest';

type Artwork = Map<SVGSVGElement, HTMLImageElement>;

export async function decodeArtwork(root: HTMLElement): Promise<Artwork> {
  const artwork: Artwork = new Map();
  const decoding: Promise<void>[] = [];
  for (const svg of root.querySelectorAll('svg')) {
    if (!svg.viewBox.baseVal?.width) continue;
    await rest();
    const copy = svg.cloneNode(true) as SVGSVGElement;
    const { x, y, width, height } = svg.viewBox.baseVal;
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.setAttribute('viewBox', `${x} ${y} ${width} ${height}`);
    copy.setAttribute('width', String(width * 5));
    copy.setAttribute('height', String(height * 5));
    copy.removeAttribute('style');
    const originals = svg.querySelectorAll<SVGElement>('*');
    copy.querySelectorAll<SVGElement>('*').forEach((shape, index) => {
      const { fill, stroke } = getComputedStyle(originals[index]);
      shape.style.fill = fill;
      shape.style.stroke = stroke;
    });
    const image = new Image();
    image.src = 'data:image/svg+xml,' + encodeURIComponent(new XMLSerializer().serializeToString(copy));
    // The transition still works without a drawing that fails.
    decoding.push(image.decode().then(() => { artwork.set(svg, image); }, () => {}));
  }
  await Promise.all(decoding);
  return artwork;
}

// Redraws the pinned scene so the footer shader can bend it. `complete` tells whether
// every WebGL canvas in the scene had a readable frame: its buffer only survives
// until the browser composites, so call this after the scene's own frame callbacks.
export function snapshot(stage: HTMLCanvasElement, root: HTMLElement, scrolledPast: number, artwork: Artwork) {
  const box = stage.getBoundingClientRect();
  const scale = stage.width / box.width;
  const canvas = document.createElement('canvas');
  canvas.width = stage.width;
  canvas.height = stage.height;
  const pen = canvas.getContext('2d')!;
  pen.scale(scale, scale);
  pen.translate(-box.left, scrolledPast - box.top);
  paintFallbackSky(pen, box.left, box.top - scrolledPast, box.width, box.height);
  root.querySelector('.dive')?.dispatchEvent(new Event('resurface'));

  const range = document.createRange();
  const samples: CanvasRenderingContext2D[] = [];

  function onScreen(area: DOMRect) {
    return area.width > 0 && area.height > 0
      && area.bottom + scrolledPast > 0 && area.top + scrolledPast < innerHeight;
  }

  function paint(element: Element, inherited: number) {
    const style = getComputedStyle(element);
    const alpha = inherited * Number(style.opacity);
    if (style.display === 'none' || alpha < .01 || style.clipPath === 'inset(50%)') return;
    const area = element.getBoundingClientRect();
    pen.save();
    pen.globalAlpha = alpha;
    if (style.visibility !== 'hidden' && onScreen(area)) {
      paintBox(pen, element, area, style);
      if (/clip|hidden/.test(style.overflow)) {
        pen.beginPath();
        pen.rect(area.left, area.top, area.width, area.height);
        pen.clip();
      }
      if (element instanceof HTMLCanvasElement) {
        if (!element.getContext('2d')) samples.push(sample(element));
        pen.drawImage(element, area.left, area.top, area.width, area.height);
      } else if (element instanceof HTMLImageElement) {
        paintImage(pen, element, area, style);
      } else if (element instanceof SVGSVGElement) {
        paintArtwork(pen, element, artwork.get(element));
      } else if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        paintValue(pen, element, area, style);
      }
    }
    if (!(element instanceof SVGElement)) {
      for (const child of element.childNodes) {
        if (child instanceof Element) paint(child, alpha);
        else if (child instanceof Text && child.data.trim() && style.visibility !== 'hidden') {
          range.selectNodeContents(child);
          if (!onScreen(range.getBoundingClientRect())) continue;
          pen.globalAlpha = alpha;
          paintText(pen, child, range, style);
        }
      }
    }
    pen.restore();
  }

  for (const child of root.children) paint(child, 1);
  return { picture: canvas, complete: () => !samples.some(isBlank) };
}

const sampleSize = 16;

function sample(source: HTMLCanvasElement) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = sampleSize;
  const pen = canvas.getContext('2d')!;
  pen.drawImage(source, 0, 0, sampleSize, sampleSize);
  return pen;
}

function isBlank(pen: CanvasRenderingContext2D) {
  const { data } = pen.getImageData(0, 0, sampleSize, sampleSize);
  return data.every((value, index) => index % 4 === 3 || value === 0);
}

function paintFallbackSky(pen: CanvasRenderingContext2D, left: number, top: number, width: number, height: number) {
  pen.fillStyle = '#2b1a24';
  pen.fillRect(left, top, width, height);
  for (const [x, color] of [[.02, '190,70,90'], [.98, '39,156,157']] as const) {
    const centre = [left + width * x, top + height * .45] as const;
    const glow = pen.createRadialGradient(...centre, 0, ...centre, width * .55);
    glow.addColorStop(0, `rgba(${color},.8)`);
    glow.addColorStop(1, `rgba(${color},0)`);
    pen.fillStyle = glow;
    pen.fillRect(left, top, width, height);
  }
}

// Percentage ellipses only. Browsers serialize a 0% position as 0px.
const ellipse = /radial-gradient\((?:ellipse )?([\d.]+)% ([\d.]+)% at ([\d.]+)(?:%|px) ([\d.]+)(?:%|px), (rgba?\([^)]+\))/g;

function paintBox(pen: CanvasRenderingContext2D, element: Element, area: DOMRect, style: CSSStyleDeclaration) {
  if (style.backgroundClip === 'text' || style.webkitBackgroundClip === 'text') return;
  const { left, top, width, height, bottom } = area;
  if (element.matches('.control.pearl')) {
    const pearl = pen.createLinearGradient(left, top, left + width, bottom);
    pearl.addColorStop(0, '#fff6fa');
    pearl.addColorStop(.54, '#fff');
    pearl.addColorStop(1, '#eafafa');
    pen.fillStyle = pearl;
    pen.beginPath();
    pen.roundRect(left, top, width, height, height / 2);
    pen.fill();
    return;
  }
  if (!style.backgroundColor.endsWith(', 0)')) {
    pen.fillStyle = style.backgroundColor;
    pen.fillRect(left, top, width, height);
  }
  for (const [, w, h, x, y, color] of style.backgroundImage.matchAll(ellipse)) {
    const radius = width * Number(w) / 100;
    pen.save();
    pen.beginPath();
    pen.rect(left, top, width, height);
    pen.clip();
    pen.translate(left + width * Number(x) / 100, top + height * Number(y) / 100);
    pen.scale(1, height * Number(h) / 100 / radius);
    const glow = pen.createRadialGradient(0, 0, 0, 0, 0, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, color.replace(/^rgba?\(([^,]+,[^,]+,[^,)]+).*$/, 'rgba($1, 0)'));
    pen.fillStyle = glow;
    pen.fillRect(-radius, -radius, 2 * radius, 2 * radius);
    pen.restore();
  }
  const rule = parseFloat(style.borderBottomWidth);
  if (rule) {
    pen.fillStyle = style.borderBottomColor;
    pen.fillRect(left, bottom - rule, width, rule);
  }
  if (element.matches('#work .list, #work .project')) {
    pen.fillStyle = '#ffffff40';
    pen.fillRect(left, element.matches('.list') ? top : bottom - 1, width, 1);
  }
}

function paintImage(pen: CanvasRenderingContext2D, image: HTMLImageElement, area: DOMRect, style: CSSStyleDeclaration) {
  if (!image.complete || !image.naturalWidth) return;
  pen.save();
  pen.beginPath();
  pen.roundRect(area.left, area.top, area.width, area.height, parseFloat(style.borderRadius) || 0);
  pen.clip();
  pen.drawImage(image, area.left, area.top, area.width, area.height);
  pen.restore();
}

function paintArtwork(pen: CanvasRenderingContext2D, svg: SVGSVGElement, image?: HTMLImageElement) {
  const matrix = svg.getScreenCTM();
  if (!image || !matrix) return;
  const { x, y, width, height } = svg.viewBox.baseVal;
  pen.save();
  pen.transform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
  pen.drawImage(image, x, y, width, height);
  pen.restore();
}

function setFont(pen: CanvasRenderingContext2D, style: CSSStyleDeclaration) {
  pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  pen.letterSpacing = style.letterSpacing === 'normal' ? '0px' : style.letterSpacing;
  // Gradient text is transparent in CSS and white in every scene that uses it.
  pen.fillStyle = style.color.endsWith(', 0)') ? '#fff' : style.color;
}

function paintValue(pen: CanvasRenderingContext2D, field: HTMLInputElement | HTMLTextAreaElement, area: DOMRect, style: CSSStyleDeclaration) {
  if (!field.value) return;
  setFont(pen, style);
  const lineHeight = parseFloat(style.lineHeight) || parseFloat(style.fontSize) * 1.4;
  const width = area.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
  const lines = field instanceof HTMLTextAreaElement ? wrap(pen, field.value, width) : [field.value];
  pen.save();
  pen.beginPath();
  pen.rect(area.left, area.top, area.width, area.height);
  pen.clip();
  pen.textBaseline = 'middle';
  lines.forEach((line, index) => pen.fillText(
    line,
    area.left + parseFloat(style.paddingLeft) - field.scrollLeft,
    area.top + parseFloat(style.paddingTop) - field.scrollTop + (index + .5) * lineHeight,
  ));
  pen.restore();
}

function wrap(pen: CanvasRenderingContext2D, value: string, width: number) {
  return value.split('\n').flatMap(paragraph => {
    const lines = [''];
    for (const word of paragraph.split(/(?<=\s)/)) {
      const line = lines[lines.length - 1];
      if (line && pen.measureText((line + word).trimEnd()).width > width) lines.push(word);
      else lines[lines.length - 1] = line + word;
    }
    return lines;
  });
}

function paintText(pen: CanvasRenderingContext2D, node: Text, range: Range, style: CSSStyleDeclaration) {
  setFont(pen, style);
  if (style.textShadow !== 'none') {
    pen.shadowColor = '#fffa';
    pen.shadowBlur = parseFloat(style.fontSize) * .3;
  }
  let line = '', left = 0, top = NaN, height = 0;
  function flush() {
    if (!line.trim()) return;
    const { fontBoundingBoxAscent: ascent, fontBoundingBoxDescent: descent } = pen.measureText(line);
    pen.fillText(line, left, top + height * ascent / (ascent + descent));
  }
  for (let i = 0; i < node.length; i++) {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    const glyph = range.getBoundingClientRect();
    if (!glyph.width) continue;
    if (!(Math.abs(glyph.top - top) <= 2)) {
      flush();
      line = '';
      ({ left, top, height } = glyph);
    }
    line += node.data[i];
  }
  flush();
  pen.shadowBlur = 0;
}
