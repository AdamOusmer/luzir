type Scheduler = { yield?: () => Promise<void> };

/** Lets the page paint and answer input before the next piece of heavy work. */
export function rest() {
  const { scheduler } = globalThis as { scheduler?: Scheduler };
  return scheduler?.yield?.() ?? new Promise<void>(done => setTimeout(done));
}

type Context = WebGLRenderingContext | WebGL2RenderingContext;

/** Links a program. The extension has to be on beforehand, or asking whether the program is done blocks the page. */
export function link(gl: Context, program: WebGLProgram) {
  gl.getExtension('KHR_parallel_shader_compile');
  gl.linkProgram(program);
}

/** Waits for programs to finish compiling without holding the page. */
export async function compiled(gl: Context, programs: WebGLProgram[]) {
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  if (!parallel) return;
  // Programs from before a lost context report null, never true.
  while (!gl.isContextLost() && programs.some(program => gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR) === false)) {
    await new Promise(done => setTimeout(done, 4));
  }
}
