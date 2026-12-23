const painted = new WeakMap<HTMLElement | SVGElement, Map<string, string>>();

/** Sets a style only when its value changed, so a scene at rest costs no style recalculation. */
export function paint(element: HTMLElement | SVGElement, property: string, value: string) {
  let values = painted.get(element);
  if (!values) painted.set(element, values = new Map());
  if (values.get(property) === value) return;
  values.set(property, value);
  element.style.setProperty(property, value);
}
