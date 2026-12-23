precision highp float;
uniform float clock, emblem;
uniform vec3 rimLeft, rimRight;

float glow(float d, float radius) {
  return exp(-d*d/(radius*radius));
}
vec3 sceneTint(float x) {
  vec3 middle = vec3(.94,.84,.92);
  return x < 0. ? mix(middle,rimLeft,smoothstep(0.,.62,-x)) : mix(middle,rimRight,smoothstep(0.,.62,x));
}

// The studio mark is rose on the left wing and teal on the right.
vec3 wingColor(float wing, float root, float sheen) {
  bool left = wing < 0.;
  vec3 deep = left ? vec3(.30,.05,.12) : vec3(.0,.22,.24);
  vec3 body = left ? vec3(.84,.32,.42) : vec3(.10,.62,.63);
  vec3 tip = left ? vec3(1.,.76,.82) : vec3(.70,.95,.96);
  vec3 color = mix(mix(deep,body,smoothstep(.0,.40,root)),tip,smoothstep(.34,.95,root)*.9);
  vec3 across = left ? vec3(.55,.80,.90) : vec3(1.,.74,.80);
  return mix(color,across,sheen);
}
