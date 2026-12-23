uniform float swallow, charge, bang, time, aspect, pixel;
uniform vec2 pointer;
uniform vec3 word;
uniform sampler2D scene;
const float TAU = 6.2831853;

float eventHorizon(float k) { return .17 * smoothstep(.05, .5, k) * (1. - smoothstep(.78, 1., k)); }
