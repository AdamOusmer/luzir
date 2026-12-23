const mapWidth = 468;
const mapHeight = 448;
const unit = 415;
const hinge = [12, 255];
export const fieldSize = [192, 184];

const fore = {
  rim: [
    [14, 253],
    [58, 196, 226, 52, 456, 12],
    [424, 52, 416, 112, 386, 148],
    [352, 188, 304, 202, 246, 217],
    [188, 232, 128, 248, 88, 254],
    [53, 262, 28, 260, 14, 253],
  ],
  veins: [
    [23, 249, 100, 202, 183, 151, 251, 114, 5.6, 2.6],
    [251, 114, 292, 92, 340, 58, 424, 28, 2.7, 1.1],
    [251, 114, 292, 113, 353, 88, 421, 52, 3.1, 1.2],
    [23, 249, 110, 213, 205, 161, 251, 114, 4.8, 2.6],
    [162, 183, 231, 163, 329, 134, 408, 94, 3.7, 1.2],
    [135, 204, 214, 189, 309, 165, 388, 130, 4, 1.2],
    [76, 233, 155, 223, 244, 206, 336, 176, 4.4, 1.2],
  ],
  spots: [2, 3],
  mark: [0, 0.2],
  wake: [0.21, 0.52],
};
const hind = {
  rim: [
    [12, 255],
    [76, 237, 215, 166, 338, 160],
    [362, 160, 374, 186, 366, 216],
    [354, 262, 318, 296, 314, 336],
    [312, 372, 322, 408, 334, 440],
    [304, 416, 272, 402, 232, 408],
    [186, 416, 98, 442, 67, 388],
    [46, 345, 29, 289, 12, 255],
  ],
  veins: [
    [21, 258, 102, 254, 167, 245, 228, 238, 5.4, 3],
    [228, 238, 274, 229, 314, 211, 358, 190, 3, 1.2],
    [228, 238, 261, 249, 302, 239, 350, 232, 3.2, 1.2],
    [22, 260, 96, 265, 171, 262, 228, 238, 4.2, 2.4],
    [65, 264, 149, 277, 228, 282, 326, 280, 4.2, 1.2],
    [53, 267, 127, 290, 211, 309, 310, 326, 4.3, 1.2],
    [37, 269, 95, 299, 210, 342, 322, 418, 4.6, 1.2],
    [32, 270, 83, 311, 140, 366, 226, 388, 4.2, 1.2],
    [23, 267, 51, 310, 78, 356, 136, 396, 4, 1.2],
  ],
  spots: [1, 2, 3, 4],
  mark: [4 / 7, 1],
  wake: [0.44, 0.66],
};

export const rims = { fore: fore.rim, hind: hind.rim };

export function cubic(start, c, t) {
  const s = 1 - t;
  return [0, 1].map((i) =>
    s * s * s * start[i] + 3 * s * s * t * c[i] + 3 * s * t * t * c[i + 2] + t * t * t * c[i + 4]);
}

export function outline(rim) {
  const points = [];
  for (let i = 1; i < rim.length; i++) {
    const start = rim[i - 1].slice(-2);
    for (let k = 0; k < 40; k++) points.push(cubic(start, rim[i], k / 40));
  }
  return points;
}

const runLength = 8 * 5;

function boundRuns(edges) {
  const bounds = new Float64Array(Math.ceil(edges.length / runLength) * 4);
  for (let run = 0; run < bounds.length / 4; run++) {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (let i = run * runLength; i < Math.min(edges.length, (run + 1) * runLength); i += 5) {
      const x = edges[i], y = edges[i + 1];
      left = Math.min(left, x, x + edges[i + 2]);
      right = Math.max(right, x, x + edges[i + 2]);
      top = Math.min(top, y, y + edges[i + 3]);
      bottom = Math.max(bottom, y, y + edges[i + 3]);
    }
    bounds.set([left, right, top, bottom], run * 4);
  }
  return bounds;
}

function nearestInRun(edges, run, x, y, nearest) {
  const end = Math.min(edges.length, (run + 1) * runLength);
  for (let i = run * runLength; i < end; i += 5) {
    const dx = x - edges[i], dy = y - edges[i + 1];
    const ex = edges[i + 2], ey = edges[i + 3];
    let t = (dx * ex + dy * ey) / edges[i + 4];
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = dx - t * ex, py = dy - t * ey;
    const distance = px * px + py * py;
    if (distance < nearest) nearest = distance;
  }
  return nearest;
}

function fillRow(field, edges, bounds, row, closest) {
  const [columns, rows] = fieldSize;
  const y = ((row + 0.5) * mapHeight) / rows;
  const crossings = [];
  for (let i = 0; i < edges.length; i += 5) {
    const dy = y - edges[i + 1], ey = edges[i + 3];
    if (dy < 0 !== ey > dy) crossings.push(edges[i] + (edges[i + 2] * dy) / ey);
  }
  for (let column = 0; column < columns; column++) {
    const x = ((column + 0.5) * mapWidth) / columns;
    const first = closest;
    let nearest = nearestInRun(edges, first, x, y, Infinity);
    for (let run = 0, at = 0; at < bounds.length; run++, at += 4) {
      if (run === first) continue;
      const dx = x < bounds[at] ? bounds[at] - x : x > bounds[at + 1] ? x - bounds[at + 1] : 0;
      const dy = y < bounds[at + 2] ? bounds[at + 2] - y : y > bounds[at + 3] ? y - bounds[at + 3] : 0;
      if (dx * dx + dy * dy > nearest + 1e-6) continue;
      const distance = nearestInRun(edges, run, x, y, nearest);
      if (distance < nearest) {
        nearest = distance;
        closest = run;
      }
    }
    let inside = false;
    for (let i = 0; i < crossings.length; i++) if (x < crossings[i]) inside = !inside;
    field[row * columns + column] = (Math.sqrt(nearest) * (inside ? 1 : -1)) / unit;
  }
  return closest;
}

function distanceField(points) {
  const [columns, rows] = fieldSize;
  const field = new Float32Array(columns * rows);
  const edges = new Float64Array(points.length * 5);
  points.forEach(([bx, by], i) => {
    const [ax, ay] = points.at(i - 1);
    const ex = bx - ax, ey = by - ay;
    edges.set([ax, ay, ex, ey, ex * ex + ey * ey || 1], i * 5);
  });
  const bounds = boundRuns(edges);
  let closest = 0;
  for (let row = 0; row < rows; row++) closest = fillRow(field, edges, bounds, row, closest);
  return field;
}

// Red stores the veins, green the pearls and blue the crescent of the studio mark.
function markings(wing, points) {
  const scale = 1024 / mapWidth;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = Math.round(mapHeight * scale);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.scale(scale, scale);
  context.globalCompositeOperation = 'lighter';
  context.strokeStyle = '#f00';
  context.lineCap = 'round';
  for (const [x, y, ax, ay, bx, by, ex, ey, root, tip] of wing.veins) {
    let last = [x, y];
    for (let i = 1; i <= 40; i++) {
      const next = cubic([x, y], [ax, ay, bx, by, ex, ey], i / 40);
      context.lineWidth = 1.05 * (root + ((tip - root) * i) / 40);
      context.beginPath();
      context.moveTo(...last);
      context.lineTo(...next);
      context.stroke();
      last = next;
    }
  }
  context.strokeStyle = '#00f';
  const [first, last] = wing.mark.map((arc) => Math.round(arc * points.length));
  for (let i = first; i < last; i++) {
    context.lineWidth = 0.6 + 4.6 * Math.sin((Math.PI * (i - first)) / (last - first));
    context.beginPath();
    context.moveTo(...points[i]);
    context.lineTo(...points[(i + 1) % points.length]);
    context.stroke();
  }
  context.fillStyle = '#0f0';
  for (const index of wing.spots) {
    const start = wing.rim[index - 1].slice(-2);
    const segment = wing.rim[index];
    const count = Math.max(2, Math.round(Math.hypot(start[0] - segment[4], start[1] - segment[5]) / 16));
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count;
      const [x, y] = cubic(start, segment, t);
      const [nx, ny] = cubic(start, segment, t + 0.002);
      const angle = Math.atan2(ny - y, nx - x);
      const pearl = (depth, long, short) => {
        context.beginPath();
        context.ellipse(x - Math.sin(angle) * depth, y + Math.cos(angle) * depth, long, short, angle - 0.3, 0, 2 * Math.PI);
        context.fill();
      };
      pearl(6.6, 3.8 + 1.2 * Math.sin(k + index) ** 2, 2.7);
      if ((k + index) % 3 !== 1) pearl(14, 4.4, 2.9);
    }
  }
  return canvas;
}

function place(x, y, forewing) {
  const span = (x - hinge[0]) / unit;
  const chord = (hinge[1] - y) / unit;
  if (forewing) return [0.92 * span, 1.19 * chord - 0.11 * Math.abs(span)];
  return [0.91 * span + 0.4 * chord, 1.04 * chord - 0.43 * span];
}

export const seat = (x, y, forewing) => ({ uv: [x / mapWidth, y / mapHeight], place: place(x, y, forewing) });

const columns = 18;
const rows = 16;

const made = new Map();

// Every butterfly on a page shares the same two read-only wings.
export function makeWing(forewing) {
  if (!made.has(forewing)) made.set(forewing, buildWing(forewing));
  return made.get(forewing);
}

function buildWing(forewing) {
  const wing = forewing ? fore : hind;
  const points = outline(wing.rim);
  const field = distanceField(points);
  const vertexCount = (columns + 1) * (rows + 1);
  const rest = new Float32Array(vertexCount * 2);
  const coordinates = new Float32Array(vertexCount * 2);
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const at = (row * (columns + 1) + column) * 2;
      const u = column / columns, v = row / rows;
      rest.set(place(u * mapWidth, v * mapHeight, forewing), at);
      coordinates.set([u, v], at);
    }
  }
  const indices = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column, c = a + columns + 1;
      indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  const wake = wing.wake.map((arc) =>
    place(...points[Math.floor(arc * points.length)], forewing).map((value) => value * 0.96));
  return { forewing, columns, rows, rest, coordinates, indices, field, markings: markings(wing, points), wake };
}

export function bendWing(out, at, span, chord, side, wing, forewing, position, frame) {
  const root = wing.root.value;
  const bend = Math.max(-0.5, Math.min(0.5, 0.95 * (wing.tip.value - root)));
  const reach = span;
  const leadingEdge = reach * (forewing ? 0.67 : 0.08);
  const behind = Math.max(0, leadingEdge - chord);
  const settle = Math.max(0, Math.min(1, reach / 0.75));
  const twist = wing.twist.value * settle * settle * (3 - 2 * settle);
  const halfArc = 0.5 * bend * reach;
  const chordLength = reach * (1 - (halfArc * halfArc) / 6);
  const angle = root + bend * reach;
  const camber = 0.045 * Math.sin(Math.min(reach, 1) * Math.PI) * Math.exp(-2.2 * behind);
  const height = -behind * Math.sin(twist) * 0.9 - 0.13 * behind * behind + camber + (forewing ? 0.012 : 0);
  const x = side * (chordLength * Math.cos(root + halfArc) - Math.sin(angle) * height);
  const y = chord + behind * (1 - Math.cos(twist)) + (forewing ? 0.07 : 0.025) * root * reach * reach;
  const z = chordLength * Math.sin(root + halfArc) + Math.cos(angle) * height;
  for (let i = 0; i < 3; i++) out[at + i] = position[i] + frame.right[i] * x + frame.forward[i] * y + frame.up[i] * z;
}

const spineStations = 128;
const feelerStations = 72;

export function makeCore() {
  const stations = [];
  const layer = (power, size) => {
    for (let i = 0; i <= spineStations; i++) {
      const t = i / spineStations;
      const taper = Math.sin(Math.PI * t ** 0.8) ** 0.7;
      const seat = [0.01 * Math.sin(2 * Math.PI * t), 0.15 - 0.55 * t, 0.052 + 0.016 * Math.sin(Math.PI * t)];
      stations.push({ seat, t, feeler: false, power: power * taper, size: 0.003 + size * taper });
    }
  };
  // Negative power marks the soft shade that lifts the line off the wings.
  layer(-0.2, 0.046);
  layer(0.12, 0.034);
  layer(0.5, 0.015);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= feelerStations; i++) {
      const t = i / feelerStations;
      const [x, y] = cubic([0, 0.145], [0.025, 0.25, 0.16, 0.34, 0.16, 0.43], t);
      stations.push({
        seat: [side * x, y, 0.053 + 0.035 * Math.sin(Math.PI * t)], t, feeler: true,
        power: 0.5 * (1 - t * t), size: 0.0055 - 0.002 * t,
      });
    }
  }
  return stations;
}

export function bendCore(out, stations, flex, position, frame) {
  stations.forEach(({ seat, t, feeler, power, size }, index) => {
    const tail = Math.max(0, t - 0.36);
    const z = seat[2] - flex * (feeler ? 0.09 * t * t : 0.95 * tail * tail);
    const at = index * 5;
    for (let i = 0; i < 3; i++) {
      out[at + i] = position[i] + frame.right[i] * seat[0] + frame.forward[i] * seat[1] + frame.up[i] * z;
    }
    out[at + 3] = power;
    out[at + 4] = size;
  });
}
