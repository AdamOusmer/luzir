// @ts-check
import { existsSync } from "node:fs";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { defineConfig } from 'astro/config';

const previews = {
  '/type/display': 'Typeface',
  '/type/studio': 'Typeface',
  '/type/mark': 'Mark',
  '/scratchpad': 'Buttons',
  '/buttons': 'Buttons',
  '/scratchpad/foundations': 'Foundations',
  '/butterfly': 'Butterfly',
  '/butterfly-only': 'ButterflyOnly',
  '/jellyfish': 'Jellyfish',
  '/ocean': 'Ocean',
  '/lighting': 'Lighting',
  '/fonts': 'Fonts',
  '/palette': 'Palette',
  '/direction/lamp': 'directions/lamp/Page',
  '/direction/window': 'directions/window/Page',
  '/direction/still': 'directions/still/Page',
  '/finale/supernova': 'footers/SupernovaPage',
  '/finale/swarm': 'footers/SwarmPage',
  '/finale/daybreak': 'footers/DaybreakPage',
};

// Code that every page loads travels in one file instead of a dozen small ones.
const everyPage = /preload-helper|node_modules\/@liquidglassjs\/|src\/(?:layouts\/(?:page|edges|(?:native-)?scroll)|components\/(?:rest|paint|quality|scene|journey|nav-glass|hero\/(?:colors|first-light|rim-light)|travel\/(?:landing|pace|preload|stage|travel)))\.(?:ts|glsl)/;

const inlineBytes = 3000;
const assets = 'assets';

// Small entry scripts move into the page, and the files that scripts import download beside them.
async function flattenScripts(dir) {
  const sources = new Map();
  async function source(path) {
    if (!sources.has(path)) sources.set(path, await readFile(new URL(`.${path}`, dir), 'utf8'));
    return sources.get(path);
  }
  const files = await readdir(dir, { recursive: true });
  for (const file of files.filter(name => name.endsWith('.html'))) {
    const page = new URL(file, dir);
    let html = await readFile(page, 'utf8');
    const scripts = new Set([...html.matchAll(/<script type="module" src="([^"]+)"/g)].map(([, src]) => src));
    const wanted = new Set(scripts);
    for (const path of wanted) {
      const code = await source(path);
      for (const [, name] of code.matchAll(/(?:\bfrom|\bimport)\s*"\.\/([^"]+\.js)"/g)) wanted.add(`/${assets}/${name}`);
      if (!scripts.has(path) || code.length > inlineBytes || /<\/script|import\.meta/i.test(code)) continue;
      const inline = code.replace(/(["'`])\.\/([^"'`]+\.js)\1/g, `$1/${assets}/$2$1`);
      html = html.replace(`<script type="module" src="${path}"></script>`, () => `<script type="module">${inline}</script>`);
    }
    const links = [...wanted].filter(path => !scripts.has(path)).map(path => `<link rel="modulepreload" href="${path}">`);
    await writeFile(page, html.replace('</head>', () => links.join('') + '</head>'));
  }
}

export default defineConfig({
  // Cloudflare Pages serves contact.html at /contact and contact/index.html at /contact/.
  build: { format: 'file', inlineStylesheets: 'always', assets },
  devToolbar: { enabled: false },
  vite: {
    environments: {
      client: {
        build: {
          rolldownOptions: {
            output: { codeSplitting: { groups: [{ name: 'shared', test: everyPage }] } },
          },
        },
      },
    },
  },
  integrations: [{
    name: 'studio-preview',
    hooks: {
      'astro:build:done': ({ dir }) => flattenScripts(dir),
      'astro:server:setup'({ server }) {
        // Mirror public/_redirects without changing API requests or asset URLs.
        server.middlewares.use((req, res, next) => {
          if (req.method !== 'GET' && req.method !== 'HEAD') return next();
          const url = req.url ?? '';
          if (!/^\/(?:contact|work(?:\/[\w-]+)?)\/(?:\?|$)/.test(url)) return next();
          res.writeHead(301, { Location: url.replace(/\/(?=\?|$)/, '') });
          res.end();
        });
      },
      'astro:config:setup'({ command, injectRoute }) {
        if (command !== 'dev') return;
        injectRoute({
          pattern: '/api/contact',
          entrypoint: new URL('./src/server/contact-preview.js', import.meta.url),
        });
        if (!existsSync(new URL('./src/preview/', import.meta.url))) return;
        for (const [pattern, page] of Object.entries(previews)) {
          injectRoute({ pattern, entrypoint: new URL(`./src/preview/${page}.astro`, import.meta.url) });
        }
      },
    },
  }],
});
