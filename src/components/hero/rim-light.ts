import rimLight from './rim-light.glsl?raw';

// Insert after each shader's precision, extension and time declarations.
export function withRimLight(source: string) {
  return source.replace('#include <rim-light>', rimLight);
}
