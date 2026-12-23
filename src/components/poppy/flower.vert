attribute vec3 position, normal, surface;
attribute vec2 weave;
uniform float time;
uniform vec2 orbit, pulse;
uniform vec3 axis, lead, at;
uniform float size, supple;
varying vec3 facing, part, place;
varying vec2 thread;

mat2 rotate(float a) {
  return mat2(cos(a),sin(a),-sin(a),cos(a));
}

vec3 turned(vec3 v) {
  v.xz = rotate(orbit.x)*v.xz;
  v.yz = rotate(orbit.y)*v.yz;
  return v;
}

// Opens the cup as the light swells and sends slow waves around its lips.
void unfurl(inout vec3 p, inout vec3 n) {
  float layer = surface.z;
  float height = dot(p,axis);
  vec3 outward = p-height*axis;
  float radius = max(length(outward),1.);
  outward /= radius;
  vec3 around = cross(axis,outward);

  // The long petal moves most; the short seam side stays nearly still.
  float loose = supple*mix(.4,1.,smoothstep(-.7,.5,dot(outward,lead)));
  float swell = mix(pulse.x,pulse.y,.5*layer);
  float open = (.12*swell+.02*sin(1.1*time-.7*layer))*loose*smoothstep(40.,240.,surface.x);
  mat2 turn = rotate(-open);
  vec2 q = turn*vec2(radius,height);
  vec3 tilt = vec3(dot(n,outward),dot(n,axis),dot(n,around));
  tilt.xy = turn*tilt.xy;

  // Whole turns keep the wave continuous around the cup.
  float azimuth = atan(outward.z,outward.x);
  float free = loose*smoothstep(110.,270.,surface.x);
  float slow = 2.*azimuth-1.3*time+1.4*layer, quick = 5.*azimuth+2.1*time+layer;
  float wave = free*(7.*sin(slow)+2.2*sin(quick));
  tilt.z -= free*(14.*cos(slow)+11.*cos(quick))/max(radius,60.);

  n = normalize(tilt.x*outward+tilt.y*axis+tilt.z*around);
  p = q.x*outward+q.y*axis+n*wave;
}

void main() {
  vec3 p = position, n = normal;
  if (surface.z < 3.) unfurl(p,n);
  place = turned(at+size*p);
  facing = turned(n);
  part = surface;
  thread = weave;
  gl_Position = project(place);
}
