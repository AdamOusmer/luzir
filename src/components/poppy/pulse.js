const rise = 4.6, fall = 6.8, rest = 4.6;
const travel = 1.1;

const ease = t => {
  const x = Math.min(1,Math.max(0,t));
  return x*x*x*(x*(6*x-15)+10);
};

function swell(seconds) {
  const cycle = rise+fall+rest;
  const t = ((seconds-rest/2)%cycle+cycle)%cycle;
  return ease(t/rise)*(1-ease((t-rise)/fall));
}

// Light swells in the core first and reaches the petal edges a moment later.
export function pulse(seconds) {
  return { core:swell(seconds), edge:swell(seconds-travel) };
}
