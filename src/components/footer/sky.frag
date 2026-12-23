in vec2 p;
out vec4 color;

float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
float value(vec2 v) {
  vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
}
float fbm(vec2 v) {
  float a = .5, s = 0.;
  for (int i = 0; i < 4; i++) { s += a * value(v); v = mat2(1.6, 1.2, -1.2, 1.6) * v; a *= .5; }
  return s;
}

vec3 bent(vec2 way, float reach, out float inside) {
  vec2 uv = (word.xy + way * reach) / vec2(aspect, 1.) * .5 + .5;
  float beyond = length(max(abs(uv - .5) - .5, 0.));
  inside = exp(-beyond * beyond * 9.);
  return texture(scene, clamp(uv, .004, .996), min(beyond * 26., 7.)).rgb;
}
void main() {
  vec2 q = p - word.xy;
  float d = length(q), t = max(bang, 0.);
  float lit = step(.0001, t);
  vec3 c = vec3(.058, .022, .042);
  float pull = pow(charge, 5.) * (1. - lit);
  c += pull * (vec3(1., .72, .8) * .0016 / (d * d + .0009) + vec3(.8, .16, .3) * exp(-d * 4.) * .3);
  c += pull * vec3(.75, .95, 1.) * .0011 / (abs(q.y) + .004) * exp(-abs(q.x) * 2.2);
  float flash = lit * smoothstep(0., .07, t) * exp(-t * 2.4);
  c += flash * (vec3(1., .93, .95) * exp(-d * .75) * 2.6 + vec3(.9, .2, .35) * .5);
  float wide = .02 + t * .055, front = t * 1.9 - .02 * t * t;
  vec3 ring = vec3(d - front * 1.03, d - front, d - front * .965) / wide;
  ring = exp(-ring * ring);
  c += lit * exp(-t * 1.35) * (ring.x * vec3(1.5, .3, .5) + ring.y * 1.1 + ring.z * vec3(.2, 1.2, 1.2));
  vec3 echo = vec3(d - front * .52, d - front * .5, d - front * .48) / (wide * 1.6);
  c += lit * exp(-echo.y * echo.y) * exp(-t * 1.9) * vec3(.9, .25, .42);
  float after = smoothstep(.25, 2.8, t);
  if (after > 0.) {
    vec2 flow = q * 1.25 + vec2(time * .018, -time * .011);
    float gas = fbm(flow + 1.7 * fbm(flow * 1.3 + 4.));
    float rays = .65 + .35 * value(q / (d + 1e-4) * 4. + 9.);
    float side = smoothstep(-.75, .75, q.x / max(aspect, .7));
    vec3 tint = mix(vec3(.95, .16, .31), vec3(.05, .74, .74), side);
    c += after * tint * pow(gas, 2.1) * 1.55 * rays * smoothstep(.05, .85, d) * exp(-d * .38);
    c *= 1. - after * .62 * smoothstep(-.35, -.95, p.y);
  }
  c = 1. - exp(-c * 1.35);
  if (swallow < 1.) {
    float k = swallow, drained = 1.65 * max(1.5, aspect) * pow(k, 1.75);
    float horizon = eventHorizon(k);
    float e = max(d - horizon, 0.);
    float reach = sqrt(e * e + drained * drained);
    float twist = k * (.45 + 2.1 * k) / (e + .24);
    vec2 way = q / (d + 1e-4);
    way = mat2(cos(twist), -sin(twist), sin(twist), cos(twist)) * way;
    float inside, unused, split = .008 * k;
    vec3 old = bent(way, reach, inside);
    old.r = bent(way, reach * (1. - split), unused).r;
    old *= 1. + 1.7 * smoothstep(0., .5, k) * exp(-e * 3.2);
    old *= mix(1., smoothstep(0., .03, d - horizon), smoothstep(.05, .12, k));
    c = mix(c * smoothstep(.1, .6, k), old, inside * (1. - smoothstep(.82, 1., k)));
    float rim = (d - horizon) / (.007 + .012 * k);
    float side = smoothstep(-.8, .8, q.x / (d + 1e-4));
    vec3 hot = mix(vec3(1., .42, .56), vec3(.42, .97, .98), side) + .35;
    float lit = smoothstep(.08, .32, k) * (1. - smoothstep(.72, .98, k));
    c += lit * hot * (exp(-rim * rim) + .3 * exp(-abs(d - horizon) * 13.)) * (.75 + .35 * sin(atan(q.y, q.x) - time * .9));
  }
  float cover = smoothstep(0., .015, swallow);
  color = vec4(c + (hash(gl_FragCoord.xy + fract(time)) - .5) / 160., 1.) * cover;
}
