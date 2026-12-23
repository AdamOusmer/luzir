precision highp float;
uniform vec2 size;
uniform float time;
uniform float lean;
uniform float rise;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(float x) {
  float i = floor(x), f = fract(x);
  return mix(hash(vec2(i, 3.)), hash(vec2(i + 1., 3.)), f * f * (3. - 2. * f));
}

// A folded curtain: bright at its hem, with rays that thin out as they climb.
float curtain(vec2 p, float seed, float hem, float tall) {
  float sway = p.x + lean * .16 * p.y;
  float fold = noise(sway * 2.1 + seed + time * .05) + .4 * noise(sway * 5.7 - time * .08 + seed);
  float d = p.y - hem - .20 * fold;
  float rays = .35 + .65 * noise(sway * 26. + seed * 9. + time * .22 + fold * 3.);
  rays *= .55 + .45 * noise(sway * 71. - time * .3);
  float body = smoothstep(-.018, .03, d) * exp(-max(d, 0.) / (tall * (.35 + .65 * rays) * rise));
  return body * rays;
}

void main() {
  vec2 uv = gl_FragCoord.xy / size;
  float aspect = size.x / size.y;
  vec2 p = vec2((uv.x - .5) * aspect, uv.y);
  vec3 cream = vec3(.93, .74, .45), jade = vec3(.20, .72, .57), ice = vec3(.42, .86, .74);
  vec3 color = vec3(.094, .094, .106);
  float spread = 1. - smoothstep(.35, .72, abs(uv.x - .5) * 1.25);

  float warm = smoothstep(.62, .2, uv.x) + .8 * smoothstep(.74, .92, uv.x);
  color += mix(jade, cream, clamp(warm, 0., 1.)) * curtain(p, 2.3, .20, .30) * .95 * spread;
  color += mix(ice, jade, uv.x) * curtain(p * vec2(.8, 1.) + vec2(.3, 0.), 7.1, .25, .24) * .7 * spread;
  color += cream * curtain(p * vec2(1.3, 1.) - vec2(.4, 0.), 12.7, .16, .16) * .4 * spread;

  // Light pools on the ground below the hem.
  float ground = smoothstep(.27, .0, uv.y);
  float pool = exp(-pow(p.x * 1.5, 2.)) * exp(-pow((uv.y - .135) * 13., 2.));
  color = mix(color, vec3(.071, .078, .086), ground * .72);
  color += (jade * .13 + cream * .17) * pool * rise;

  vec2 cell = gl_FragCoord.xy / size.y * 44.;
  float star = hash(floor(cell));
  float twinkle = .5 + .5 * sin(time * (.6 + star) + star * 90.);
  float dot = smoothstep(.09, .0, length(fract(cell) - .5 + (hash(floor(cell) + 7.) - .5) * .6));
  color += vec3(.9, .95, .9) * step(.955, star) * dot * twinkle * smoothstep(.34, .7, uv.y) * .7;

  color += (hash(gl_FragCoord.xy + fract(time)) - .5) / 110.;
  gl_FragColor = vec4(color, 1.);
}
