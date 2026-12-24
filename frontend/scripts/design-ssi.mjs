// Lets nginx write the website's design into every page: <html data-design="dusk"> of the built HTML becomes an SSI
// include of /_design (nginx/default.conf.template), which serves the file Django writes when the superadmin publishes a
// design on /design. The page has the right look with its first byte, without a request to Django and also when it is down.
// `ng build` inlines the critical CSS of the pages as they were prerendered – in the kingdom's default design; the rest of
// the stylesheet loads later. Every design but dusk has a stylesheet of its own on top (design-<id>.css, angular.json): it
// would flash, so there both stylesheets block the first paint.
// Run after `ng build`, before guide-shell.mjs (frontend/Dockerfile).
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'dist/frontend/browser';
const attribute = /(<html [^>]*data-design=")([a-z]+)(")/;
const pages = readdirSync(dist, { recursive: true }).filter((file) => file.endsWith('.html'));
const styles = readdirSync(dist).find((file) => /^styles-[\w-]+\.css$/.test(file));
if (!pages.length || !styles) throw new Error(`design-ssi: no pages or no styles-*.css in ${dist}`);

let fallback;
for (const page of pages) {
  const file = join(dist, page);
  const html = readFileSync(file, 'utf8');
  const design = html.match(attribute)?.[2];
  const preload = '<link rel="preload" as="image" href="img/hero/castle.svg" fetchpriority="high">';
  if (!design || !html.includes(preload)) throw new Error(`design-ssi: ${page} has no data-design or no preload of the castle`);
  fallback ??= design;
  // the castle stands only on the home page (/, /cz)
  const castle = /^([a-z]{2}[\\/])?index\.html$/.test(page) ? preload : '';
  writeFileSync(
    file,
    html
      .replace('<html ', '<!--# include virtual="/_design" set="design" wait="yes" --><html ')
      .replace(attribute, '$1<!--# echo var="design" default="' + design + '" -->$3')
      .replace(
        preload,
        `<!--# if expr="$design = dusk" -->${castle}<!--# else --><link rel="stylesheet" href="${styles}"><link rel="stylesheet" href="design-<!--# echo var="design" default="${design}" -->.css"><!--# endif -->`,
      ),
  );
}
writeFileSync(join(dist, 'design-default'), fallback);
console.log(`design-ssi: ${pages.length} pages, default ${fallback}, ${styles}`);
