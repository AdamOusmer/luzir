const visited = new Map<string, Promise<void>>();
const imports = /(?:\bfrom|\bimport)\s*["'](\.{0,2}\/[^"']+\.js)["']/g;
const fetched = new Set<string>();

async function page(address: string, priority?: RequestPriority) {
  const html = await (await fetch(address, { priority })).text();
  const next = new DOMParser().parseFromString(html, 'text/html');
  const files: string[] = [];
  function want(file: string | null, base = address) {
    if (!file) return;
    const url = new URL(file, base);
    if (url.origin !== location.origin || fetched.has(url.href)) return;
    fetched.add(url.href);
    files.push(url.href);
  }
  next.querySelectorAll('link[rel="stylesheet"], link[rel="preload"], link[rel="modulepreload"]').forEach(link => want(link.getAttribute('href')));
  next.querySelectorAll('script[src]').forEach(script => want(script.getAttribute('src')));
  next.querySelectorAll('img:not([loading="lazy"])').forEach(image => {
    if (!image.hasAttribute('srcset')) want(image.getAttribute('src'));
  });

  async function worker() {
    for (let file; file = files.shift();) {
      try {
        const response = await fetch(file, { priority });
        if (/\.js(\?|$)/.test(file)) {
          for (const [, inner] of (await response.text()).matchAll(imports)) want(inner, file);
        } else await response.arrayBuffer();
      } catch { fetched.delete(file); }
    }
  }
  await Promise.all(Array.from({ length: 4 }, worker));
}

/** Downloads a page and the files it needs into the browser cache. */
export function preload(href: string, priority?: RequestPriority) {
  const url = new URL(href, location.href);
  const address = url.origin + url.pathname + url.search;
  if (!visited.has(address)) {
    visited.set(address, page(address, priority).catch(() => { visited.delete(address); }));
  }
  return visited.get(address)!;
}
