import { cubic, outline, rims, seat } from './anatomy.js';

const columns = 8;
const rows = 44;
// The left wing of Luzir-Butterfly.svg.
const mark = {
  crest: [[2, 9], [34, 15, 47, 27, 47, 52]],
  body: [[47, 52], [47, 73, 31, 80, 17, 92]],
  tail: [[17, 92], [19, 69, 41, 66, 41, 49]],
  arch: [[41, 49], [41, 34, 29, 22, 14, 18]],
  fold: [[14, 18], [26, 30, 18, 39, 34, 47]],
  leaf: [[34, 47], [11, 45, 14, 26, 2, 9]],
};

function even(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  }
  let at = 1;
  return Array.from({ length: rows + 1 }, (_, row) => {
    const goal = (row / rows) * lengths.at(-1);
    while (at < points.length - 1 && lengths[at] < goal) at++;
    const t = (goal - lengths[at - 1]) / (lengths[at] - lengths[at - 1] || 1);
    return blend(points[at - 1], points[at], Math.min(1, t));
  });
}
const blend = (a, b, t) => a.map((value, i) => value + (b[i] - value) * t);
const stroke = ([start, curve]) => even(Array.from({ length: 65 }, (_, i) => cubic(start, curve, i / 64)));
const back = rail => rail.slice().reverse();

function patch(forewing, from, to) {
  const rest = [], coordinates = [], target = [], indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const across = column / columns;
      const { uv, place } = seat(...blend(from[0][row], from[1][row], across), forewing);
      rest.push(...place);
      coordinates.push(...uv);
      const [x, y] = blend(to[0][row], to[1][row], across);
      target.push((50 - x) / 100, (50 - y) / 100);
      if (row === rows || column === columns) continue;
      const a = row * (columns + 1) + column, c = a + columns + 1;
      indices.push(a, a + 1, c, a + 1, c + 1, c);
    }
  }
  return { forewing, columns, rows, indices, target, rest, coordinates: new Float32Array(coordinates) };
}

/** Wing pieces, each running from the body to a tip, that settle into the studio mark. */
export function makeEmblem() {
  const s = Object.fromEntries(Object.entries(mark).map(([name, curve]) => [name, stroke(curve)]));
  const fore = outline(rims.fore), hind = outline(rims.hind);
  // Forty points a segment: the forewing tip closes the first and the tail the fourth.
  const lead = even(fore.slice(0, 41)), trail = back(even([...fore.slice(40), fore[0]]));
  const slit = lead.map((point, i) => blend(point, trail[i], .5));
  const outer = even(hind.slice(0, 161)), inner = back(even([...hind.slice(160), hind[0]]));
  return [
    patch(true, [lead, slit], [back(s.crest), s.arch]),
    patch(true, [slit, trail], [back(s.fold), s.leaf]),
    patch(false, [outer, inner], [back(s.tail), s.body]),
  ];
}

export function settle(vertices, piece, side, { amount, center, size }) {
  const { target, rest } = piece;
  for (let i = 0; i < rest.length / 2; i++) {
    const x = side * target[i * 2], y = target[i * 2 + 1], at = i * 6;
    const goal = [center[0] + x * size, center[1] + y * size, center[2]];
    for (let axis = 0; axis < 3; axis++) vertices[at + axis] += (goal[axis] - vertices[at + axis]) * amount;
  }
  // The pieces close to a point at each end, where a normal cannot be measured.
  const width = (columns + 1) * 6;
  for (const [end, near] of [[0, 1], [rows, rows - 1]]) {
    for (let column = 0; column <= columns; column++) {
      const to = end * width + column * 6 + 3, from = near * width + column * 6 + 3;
      vertices.copyWithin(to, from, from + 3);
    }
  }
}
