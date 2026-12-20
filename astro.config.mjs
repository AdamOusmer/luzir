// @ts-check
import { existsSync } from "node:fs";
import { defineConfig } from 'astro/config';

const previews = {
  '/type/display': 'Typeface',
  '/type/studio': 'Typeface',
  '/type/mark': 'Mark',
  '/scratchpad': 'Buttons',
  '/buttons': 'Buttons',
  '/scratchpad/foundations': 'Foundations',
  '/ocean': 'Ocean',
  '/lighting': 'Lighting',
  '/fonts': 'Fonts',
  '/palette': 'Palette',
};

export default defineConfig({
  devToolbar: { enabled: false },
  integrations: [{
    name: 'studio-preview',
    hooks: {
      'astro:config:setup'({ command, injectRoute }) {
        if (command !== 'dev' || !existsSync(new URL('./src/preview/', import.meta.url))) return;
        for (const [pattern, page] of Object.entries(previews)) {
          injectRoute({ pattern, entrypoint: new URL(`./src/preview/${page}.astro`, import.meta.url) });
        }
      },
    },
  }],
});
