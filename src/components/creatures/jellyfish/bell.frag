in vec3 normal, seen;
in vec2 way;
uniform vec3 heart;
uniform float charge, time, front;
layout(location = 0) out vec4 color;

float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }

void main() {
  float u = way.x, v = way.y, inside = step(1., v);
  vec3 n = normalize(normal + vec3(0., 0., 1e-6));
  if ((n.z > 0. ? 1. : 0.) != front) discard;
  float turn = clamp(1. - abs(n.z), 0., 1.);
  float rim = pow(turn, 2.6);
  float across = smoothstep(-.8, .8, n.x * (front * 2. - 1.) + seen.x * .5);
  vec3 hue = mix(vec3(1., .30, .47), vec3(.18, .86, .92), across);

  // Canals branch once on their way to the margin.
  float reach = smoothstep(.22, .95, v);
  float fork = .16 * smoothstep(.5, .8, v);
  float canal = pow(.5 + .5 * cos(u * 16. + fork * 6.), 26.) + .7 * pow(.5 + .5 * cos(u * 32.), 30.) * smoothstep(.52, .72, v);
  canal *= reach * (1. - inside) * (1. - smoothstep(.93, 1., v));

  // The four-leaf heart of a moon jelly, seen through the crown.
  vec2 crown = vec2(cos(u), sin(u)) * min(v, 1.);
  float quarter = TAU / 4., slice = mod(u + quarter * .5, quarter) - quarter * .5;
  vec2 leaf = vec2(cos(slice), sin(slice)) * min(v, 1.) - vec2(.31, 0.);
  leaf.y *= .86;
  float loop_ = abs(length(leaf) - .145);
  float open_ = smoothstep(2.9, 2.2, abs(atan(leaf.y, -leaf.x)));
  float organ = (exp(-loop_ * loop_ * 1900.) + .35 * exp(-loop_ * loop_ * 160.)) * mix(.35, 1., open_) * (1. - inside);

  float light = .35 + .65 * charge;
  vec3 c = vec3(.05, .03, .07) * (1. - inside);
  c += hue * (.055 + .80 * rim);
  c += vec3(1., .96, .95) * pow(turn, 7.) * .55;
  c += mix(hue, vec3(1.), .35) * canal * (.10 + .36 * light);
  c += heart * organ * (.34 + .72 * light);
  c += heart * exp(-dot(crown, crown) * 5.) * light * .12;
  float margin = exp(-pow((v - .985) / .02, 2.));
  c += mix(hue, vec3(1.), .6) * margin * (.30 + .55 * light);
  vec2 cell = vec2(u * 26., v * 34.);
  float pick = hash(floor(cell));
  vec2 dot_ = fract(cell) - .5 - .3 * (vec2(pick, fract(pick * 71.)) - .5);
  float fleck = step(.62, pick) * smoothstep(.16, .04, length(dot_)) * smoothstep(.4, .9, v) * (1. - inside);
  c += mix(hue, vec3(1.), .3) * fleck * .30;
  // A soft window of light on the upper left of the dome.
  vec3 lamp = normalize(vec3(-.42, .62, .66));
  c += front * (1. - inside) * vec3(1., .93, .95) * (pow(max(dot(n, lamp), 0.), 46.) * .55 + pow(max(dot(n, lamp), 0.), 7.) * .10);
  c *= mix(.55, 1., front);
  float body = (.16 + .5 * rim + .3 * canal + .4 * organ) * mix(1., .5, inside);
  color = vec4(c * mix(1., .55, inside), clamp(body, 0., .9));
}
