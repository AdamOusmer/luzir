# Luzir Studio

The Astro site for Luzir Studio, an independent software studio in Montréal.

## Local development

Use Bun 1.5. Run `bun install` and `bun run dev`. For a background server, use `bun run dev --background`. The scripts run Astro on Bun, so Node.js isn’t needed.

The homepage lives in `src/pages/index.astro`. Project links and contact details are in `src/components/studio.ts`.

The project pages are at `/work` and `/work/<slug>`. To add a project, add it to `studio.ts`, give it artwork in `src/components/work/Exhibit.astro` and add its case in `src/pages/work/[slug].astro`. The scroll journey on `/work` is in `src/components/work/descent/`, and `shots.ts` holds one camera view and colour per project.

The butterfly and the jellyfish are in `src/components/creatures/`. `<Butterfly />` and `<Jellyfish />` fill their container, so give it a size. `<Jellyfish glow="ice" size={.8} />` changes the light (`rose`, `amber`, `ice` or `pearl`) and the scale.

## Cloudflare Pages

Run `bun run build` to generate the static site in `dist/`. Use `bun run preview` to review it locally. Set `BUN_VERSION` to `1.5.0` in the Pages build environment, because Cloudflare defaults to an older Bun.

## Fonts

Luzir Display, Luzir Studio and Anna Luz are distributed under the SIL Open Font License. The notices are in [design/type/fonts](design/type/fonts).

## Contact form

The Astro dev server validates submissions at `/api/contact` without sending or storing them.
Cloudflare Pages runs `functions/api/contact.js` in production. Only the contact endpoint invokes the function.

1. Onboard `luzir.ca` for [Cloudflare Email Sending](https://developers.cloudflare.com/email-service/) and verify `adam@luzir.ca` as a destination. Leave the inbox provider’s existing MX records in place.
2. Set `CF_ACCOUNT_ID` and the encrypted secret `CF_EMAIL_TOKEN` in the Pages production environment. Use an account token scoped to [sending email](https://developers.cloudflare.com/email-service/api/send-emails/rest-api/).
3. Deploy Pages with the repository’s `functions` directory. The form sends from `contact@luzir.ca` to the studio inbox only. The visitor’s address is the reply address.

The form preserves the message if Cloudflare does not confirm acceptance. Run `bun run test` to exercise validation, mocked delivery and particle motion without sending mail.
