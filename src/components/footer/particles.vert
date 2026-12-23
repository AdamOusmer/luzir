in vec2 target;
in vec4 seed;
in float kind;
out vec3 tint;
out float glow;

void main() {
  float t = max(bang, 0.), lit = step(.0001, t);
  float r = mix(.12, 2.3, sqrt(seed.x));
  float fall = pow(clamp(charge * 1.2 - seed.y * .16, 0., 1.), 1.75);
  r *= 1. - fall * .994;
  float a = seed.z * TAU + time * .16 / (.3 + r) + fall * 8.;
  vec2 disc = vec2(cos(a), sin(a) * .36 + (seed.w - .5) * .12) * r;
  disc = mat2(.96, -.27, .27, .96) * disc;

  float z = seed.x * 2. - 1., b = seed.z * TAU;
  vec3 way = vec3(sqrt(1. - z * z) * vec2(cos(b), sin(b)), z);
  float reach = (.35 + 3.4 * seed.w * seed.w + .8 * seed.y) * (1. - exp(-2.5 * t));
  vec3 blast = way * reach;
  blast.xy *= 1. / max(.28, 1. - blast.z * .32);
  float turn = t * .5 * (seed.y - .3) * exp(-t * .4);
  blast.xy = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * blast.xy;

  float settle = smoothstep(.75 + seed.y * .75, 2. + seed.y * 1.1, t);
  vec2 letter = target * word.z;
  letter += vec2(sin(time * .9 + seed.x * 40.), cos(time * .8 + seed.z * 40.)) * .0016;
  vec2 star = vec2((seed.x * 2. - 1.) * aspect * 1.1, seed.w * 2. - 1. - word.y) + vec2(sin(time * .05 + b), cos(time * .06 + b)) * .06;
  vec2 rest = mix(star, letter, kind);
  vec2 at = word.xy + mix(disc, mix(blast.xy, rest, settle), lit);

  vec2 away = at - pointer;
  float push = exp(-dot(away, away) * 26.) * settle * lit;
  at += push * (normalize(away + 1e-4) * .17 + vec2(-away.y, away.x) * .9) * (.35 + seed.w);

  float heat = lit * exp(-t * 1.5);
  float side = smoothstep(-.55, .55, (at.x - word.x) / max(word.z, .3));
  vec3 hue = mix(vec3(1., .33, .5), vec3(.3, .95, .96), side);
  tint = mix(hue, vec3(1.), max(heat, kind * settle * (.8 - .7 * push)));
  tint = mix(mix(vec3(1., .4, .55), vec3(.55, .95, 1.), seed.y), tint, lit);
  tint *= mix(1., .4 + .6 * sin(time * (.5 + seed.y) + b), (1. - kind) * settle * lit);
  vec2 origin = clamp(at / vec2(aspect, 1.) * .5 + .5, 0., 1.);
  tint = mix(textureLod(scene, origin, 3.).rgb * 2.4, tint, max(lit, smoothstep(.25, .75, swallow)));
  tint *= max(lit, smoothstep(.04, .55, swallow));
  float edge = eventHorizon(swallow);
  tint *= max(lit, smoothstep(edge, edge + .02, length(at - word.xy) + .02 * step(edge, 0.)));
  glow = mix(.8 + fall * .2, mix(.95, .8, settle), lit);
  gl_Position = vec4(at.x / aspect, at.y, 0., 1.);
  gl_PointSize = pixel * mix(1.6 + 1.5 * seed.y, mix(1.6 + 3.2 * seed.y * exp(-t * .7), kind > .5 ? 1.75 : 1. + 2.2 * seed.y * seed.y, settle), lit);
}
