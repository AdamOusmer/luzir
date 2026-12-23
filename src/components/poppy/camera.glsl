uniform vec3 joint;

vec4 project(vec3 fromJoint) {
  vec3 p = fromJoint+joint;
  return vec4((p.xy-vec2(210.,455.))*vec2(1./368.,-1./474.),-p.z/450.,1.-p.z/1450.);
}
