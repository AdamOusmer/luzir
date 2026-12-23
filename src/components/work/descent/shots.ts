import { glows, type Colour, type Point } from '../../creatures/jellyfish/swim';

// `size` and the height of `centre` are in half-screen heights, its side in half-screen widths, angles in radians.
export interface Shot {
  turn: number; tilt: number; size: number; centre: Point;
  heart: Colour; light: number; crowd: number; near: number; camera: Point; dive: number;
}
export const shots: Shot[] = [
  { turn: .35, tilt: .14, size: .52, centre: [0, .34], heart: glows.rose, light: 1, crowd: .7, near: .5, camera: [0, 0], dive: 0 },
  { turn: .8, tilt: .1, size: .62, centre: [.4, .34], heart: glows.amber, light: .6, crowd: .3, near: 0, camera: [.35, .1], dive: 0 },
  { turn: 1.25, tilt: .1, size: .62, centre: [.4, .34], heart: glows.ice, light: .6, crowd: .3, near: 0, camera: [.7, .2], dive: 0 },
  { turn: 1.7, tilt: .1, size: .62, centre: [.4, .34], heart: glows.pearl, light: .6, crowd: .3, near: 0, camera: [1.05, .3], dive: 0 },
];
export function between(from: Shot, to: Shot, t: number): Shot {
  const mix = (a: number, b: number) => a + (b - a) * t;
  const mixed = <T extends number[]>(a: T, b: T) => a.map((value, i) => mix(value, b[i])) as T;
  return {
    turn: mix(from.turn, to.turn), tilt: mix(from.tilt, to.tilt), size: mix(from.size, to.size), light: mix(from.light, to.light),
    centre: mixed(from.centre, to.centre), heart: mixed(from.heart, to.heart), camera: mixed(from.camera, to.camera),
    crowd: mix(from.crowd, to.crowd), near: mix(from.near, to.near), dive: mix(from.dive, to.dive),
  };
}
