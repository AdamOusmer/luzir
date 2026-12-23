in vec2 uv;
uniform sampler2D image;
uniform float time;
out vec4 color;
float hash(vec2 v) { v = fract(v * vec2(123.34, 456.21)); v += dot(v, v + 45.32); return fract(v.x * v.y); }
void main() { color = vec4(texture(image, uv).rgb + (hash(gl_FragCoord.xy + fract(time)) - .5) / 160., 1.); }
