uniform float reach, strength, wingSide;
in vec3 surface;
in vec2 sheet;
out vec4 color;
void main() {
  float u = 2.*sheet.x-1., age = sheet.y;
  float fade = smoothstep(0.,.018,age)*pow(1.-age,1.8);
  float edge = 1.-u*u;
  float drift = .34*sin(age*7.-clock*.5+strength*5.)*smoothstep(0.,.35,age);
  float core = glow(u-drift,mix(.20,.36,age));
  float echo = glow(u+drift*1.3+.12,mix(.15,.30,age));
  vec3 tint = mix(wingColor(wingSide,.85,0.),sceneTint(surface.x/reach*1.1),smoothstep(.15,.8,age));
  float body = .15*edge*edge;
  float thread = (.36*core+.20*echo)*edge*mix(1.,.45,age);
  vec3 light = tint*body + mix(tint,vec3(1.,.97,.93),.5)*thread;
  color = vec4(light,(body+thread)*.4)*fade*strength;
}
