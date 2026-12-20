# Luzir Studio

The Astro site for Luzir Studio, an independent software studio in Montréal.

## Local development

Use Node.js 26 and npm. Run `npm ci` and `npm run dev`. For a background server, use `npm run dev -- --background`.

The homepage lives in `src/pages/index.astro`. Project links and contact details are in `src/components/studio.ts`.

## Cloudflare Pages

Run `npm run build` to generate the static site in `dist/`. Use `npm run preview` to review it locally.

## Fonts

Luzir Display and Luzir Studio are distributed under the SIL Open Font License. The notices are in [design/type/fonts](design/type/fonts).
