precision mediump float;
uniform vec3 rimLeft, rimRight;
varying float energy, warmth, side;

void main() {
  vec2 q = 2.*gl_PointCoord-1.;
  float d = dot(q,q);
  if (d > 1.) discard;
  vec3 tint = mix(mix(rimLeft,rimRight,smoothstep(-.35,.45,side)),vec3(1.,.74,.58),warmth);
  vec3 light = vec3(1.,.97,.92)*exp(-22.*d)+tint*.55*exp(-4.*d)*(1.-d);
  gl_FragColor = vec4(light*energy,0.);
}
