/** Every page a visitor can reach without signing in. Czech pages are the same under /cz. */
export const PUBLIC = [
  '/',
  '/about',
  '/guides',
  '/guides/commanders',
  '/guides/equipment',
  '/guides/events',
  '/guides/tips',
  // rendered in the browser from the API (RenderMode.Client); an auto-updated guide, so it exists on every database
  '/guides/commanders/cavalry-pairs',
  '/calendar',
  // the one tool open to everyone
  '/tools/migration',
  '/glossary',
  '/terms',
  '/privacy',
];

/** The tools: for signed-in players the superadmin approved (Gether 24. 12. 2026). */
export const TOOLS = ['/tools', '/tools/skins', '/tools/heads', '/tools/gems', '/tools/materials', '/tools/armaments', '/tools/action-points', '/tools/healing', '/tools/commander-level', '/tools/crystal-tech', '/tools/pair-finder', '/tools/what-can-i-build'];

/** Pages for players: without a session they show the sign-in prompt and are `noindex`. */
export const ACCOUNT = ['/account', '/reminders', '/marches', '/kvk', '/evaluation', ...TOOLS];

/** Addresses that do not exist: the 404 page in the language of the address. */
export const MISSING = ['/xyz', '/cz/xyz', '/guides/neexistuje', '/guides/commanders/neexistuje'];

export const cz = (path: string) => (path === '/' ? '/cz' : `/cz${path}`);

/** SK and CZ variant of every path. */
export const both = (paths: string[]) => paths.flatMap((p) => [p, cz(p)]);
