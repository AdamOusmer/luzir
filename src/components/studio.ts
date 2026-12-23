import bagel from '../assets/work/bagel.webp';
import bolota from '../assets/work/bolota.webp';
import type from '../assets/work/type.webp';

export { email } from '../server/contact.js';
export const projectLink = '/contact#note';

export const services = [
  { name: 'Web design & development', text: 'Responsive websites with custom typography, illustration, and motion.' },
  { name: 'Product development', text: 'Interactive prototypes, web apps, and dashboards built around the tasks your users do every day.' },
  { name: 'Backend engineering', text: 'APIs, real-time integrations, and deployment infrastructure for your product.' },
];

export const projects = [
  {
    slug: 'itsbagelbot', name: 'ItsBagelBot', category: 'Twitch bot', image: bagel,
    site: 'https://itsbagelbot.com', year: 2025, ground: '#18181b',
    summary: 'A free Twitch bot that runs song requests, commands and moderation from one place.',
  },
  {
    slug: 'bolota', name: 'Bolota', category: 'Avatar library', image: bolota,
    site: 'https://bolota.adam-ousmer.dev', year: 2026, ground: '#262730',
    summary: 'A small library that turns any name into a face. It blinks, drifts and looks at your cursor.',
  },
  {
    slug: 'luzir-type', name: 'Luzir Type', category: 'Typeface collection', image: type,
    site: 'https://type.luzir.ca', year: 2026, ground: '#0d1214',
    summary: 'Three open-source typefaces, free to use in personal and commercial work.',
  },
] as const;

export type Project = (typeof projects)[number];
export const projectPath = ({ slug }: Project) => `/work/${slug}`;
