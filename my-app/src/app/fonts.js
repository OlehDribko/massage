import { Faustina, Montserrat, Piazzolla } from 'next/font/google';

/*
 * Site fonts, shared by the root layout (app/[lang]/layout.js) and the
 * 404 document (app/global-not-found.js), which renders without it.
 */

// Only Latin is preloaded; the Cyrillic file (uk, ru pages) is declared
// with its unicode-range and fetched by the browser when glyphs need it.
const montserrat = Montserrat({
  subsets: ['latin'],
  variable: '--font-montserrat',
});

// Faustina ships as a variable font (wght 300–800): one file per style
// instead of one per weight. It has no Cyrillic, so the uk / ru pages set
// their headings in Piazzolla, a close variable serif with Cyrillic, under
// the same CSS variable (one typeface per heading, no mixed glyphs).
const faustina = Faustina({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-faustina',
  style: ['normal', 'italic'],
});
const piazzolla = Piazzolla({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-faustina',
  style: ['normal', 'italic'],
  preload: false,
});
const CYRILLIC = new Set(['uk', 'ru']);

/** Classes of <body>: font variables and the base look of every page. */
export function bodyClassName(lang) {
  const serif = CYRILLIC.has(lang) ? piazzolla : faustina;
  return `${montserrat.variable} ${serif.variable} font-montserrat bg-background text-foreground flex min-h-screen flex-col antialiased`;
}
