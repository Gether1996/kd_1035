// What players actually do: menu, language, guides, calendar, back button, keyboard – and the site without its API.
import type { Page } from '@playwright/test';
import { PROD, SESSION, expect, open, test } from './fixtures';

/** How far (px) a section's top is from the bottom of the fixed header – 0 when a section link landed right. */
const belowHeader = (page: Page, selector: string) =>
  page.evaluate((selector) => {
    const header = document.querySelector('app-header')!.getBoundingClientRect().height;
    const section = document.querySelector(selector);
    return section ? Math.abs(section.getBoundingClientRect().top - header) : Infinity; // not rendered yet
  }, selector);

/** How far (px) the visitor has scrolled past the spot where a link to the section lands (negative: above it). */
const pastSection = (page: Page, selector: string) =>
  page.evaluate((selector) => {
    const header = document.querySelector('app-header')!.getBoundingClientRect().height;
    const section = document.querySelector(selector);
    return section ? Math.round(header - section.getBoundingClientRect().top) : NaN; // not rendered yet
  }, selector);

/** Holds the answers of /api/events/ (the home page's next events) back from `hold()` until `release()`. */
async function holdEvents(page: Page) {
  let waiting: (() => void)[] | null = null;
  await page.route('**/api/events/**', async (route) => {
    if (waiting) await new Promise<void>((done) => waiting!.push(done));
    await route.continue().catch(() => {}); // the request may be gone with the page
  });
  return {
    /** Lets the held answers and all next ones through. */
    release: () => {
      waiting?.forEach((done) => done());
      waiting = null;
    },
    /** Holds the next answers back again. */
    hold: () => {
      waiting ??= [];
    },
  };
}

test.describe('navigation', () => {
  test('the mobile menu opens, navigates, closes with Escape @journey', async ({ page }) => {
    await open(page, '/');
    const burger = page.locator('.burger');
    test.skip(!(await burger.isVisible()), 'the menu is in the bar on this width');

    await burger.click();
    await expect(page.locator('#mobile-menu')).toHaveClass(/is-open/);
    await expect(burger).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-menu')).not.toHaveClass(/is-open/);
    await expect(burger).toBeFocused(); // the focus goes back to the button

    // the search opened from the menu gives it back too (its own button is in the closed menu)
    await burger.click();
    await page.locator('.drawer__search').click();
    await expect(page.locator('app-site-search input')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('app-site-search')).toHaveCount(0);
    await expect(burger).toBeFocused();

    await burger.click();
    await page.locator('#mobile-menu').getByRole('link', { name: 'Kalendár' }).click();
    await expect(page).toHaveURL(/\/calendar$/);
    await expect(page.locator('#mobile-menu')).not.toHaveClass(/is-open/);
    await expect(page.locator('h1')).toBeVisible();
  });

  test('the bar links reach every main page @journey', async ({ page }) => {
    await open(page, '/');
    test.skip(await page.locator('.burger').isVisible(), 'phones use the menu (test above)');
    for (const [name, url] of [
      ['O nás', /\/about$/],
      ['Návody', /\/guides$/],
      ['Kalendár', /\/calendar$/],
    ] as const) {
      await page.locator('app-header .nav').getByRole('link', { name, exact: true }).click();
      await expect(page).toHaveURL(url);
      await expect(page.locator('h1')).toBeVisible();
    }
  });

  test('a shared link to a section stays on it while the page loads @journey', async ({ page }) => {
    // the next events load above #alliance after the browser jumped there and pushed it away (fixed in app.ts)
    await page.goto('/#alliance', { waitUntil: 'networkidle' });
    await expect.poll(() => belowHeader(page, '#alliance')).toBeLessThan(4);
  });

  // PR #1 (d4ac49a): forward to /#alliance stopped above the section, back to /about jumped to the top. The next events
  // load above #alliance: held back here until the test lets them through, so a visitor who leaves before they arrive
  // (the position saved then is a whole section short – on CI's iPhone that failed only by chance), also twice in a
  // row, one who leaves after and one who scrolled on from the section are all checked on every run
  for (const { name, loaded, scroll, rounds } of [
    { name: 'left before the next events loaded', loaded: false, scroll: 0, rounds: 1 },
    { name: 'left before the next events loaded, twice', loaded: false, scroll: 0, rounds: 2 },
    { name: 'left after the next events loaded', loaded: true, scroll: 0, rounds: 1 },
    { name: 'scrolled on from the section', loaded: true, scroll: 400, rounds: 1 },
  ]) {
    test(`back and forward return to where the visitor was, ${name} @journey`, async ({ page }) => {
      await open(page, '/about');
      const events = await holdEvents(page);
      const contacts = page.locator('main a.step-action[href="/#alliance"]');
      await contacts.scrollIntoViewIfNeeded();
      const left = await page.evaluate(() => Math.round(scrollY));
      expect(left).toBeGreaterThan(300);
      if (!loaded) events.hold();
      await contacts.click();
      await expect(page).toHaveURL(/\/#alliance$/);
      // the section of the next events (#events) is only there once they have loaded
      if (loaded) await expect(page.locator('#events')).toBeAttached();
      await expect.poll(() => belowHeader(page, '#alliance')).toBeLessThan(4);
      expect(await page.locator('#events').count()).toBe(loaded ? 1 : 0);
      // a scroll of the visitor (the wheel event ends the section link's corrections, like a real one)
      if (scroll) {
        await page.evaluate((by) => {
          dispatchEvent(new WheelEvent('wheel'));
          scrollBy({ top: by, behavior: 'instant' });
        }, scroll);
      }
      const past = await pastSection(page, '#alliance');

      // the next events of the page coming back load only once it is there
      events.hold();
      for (let round = 0; round < rounds; round++) {
        await page.goBack();
        await expect(page).toHaveURL(/\/about$/);
        await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(left);
        await page.goForward();
        await expect(page).toHaveURL(/\/#alliance$/);
        await expect.poll(async () => Math.abs((await pastSection(page, '#alliance')) - past)).toBeLessThan(4);
      }
      // the same spot once the next events have loaded above the section
      events.release();
      await expect(page.locator('#events')).toBeAttached();
      await expect.poll(async () => Math.abs((await pastSection(page, '#alliance')) - past)).toBeLessThan(4);
    });
  }

  test('a new page starts at the top @journey', async ({ page }) => {
    await open(page, '/about');
    const terms = page.locator('app-footer a[href="/terms"]');
    await terms.scrollIntoViewIfNeeded();
    await terms.click();
    await expect(page).toHaveURL(/\/terms$/);
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });

  test('the skip link moves the keyboard focus to the content @journey', async ({ page, browserName }) => {
    test.skip(browserName === 'webkit', 'Safari tabs only to form fields by default');
    await open(page, '/guides');
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
    // on this page, not on the home page (<base href>)
    await expect(page).toHaveURL(/\/guides$/);
  });
});

test.describe('language', () => {
  test('the switch keeps the page and the scroll position @journey', async ({ page }) => {
    await open(page, '/about');
    await page.evaluate(() => scrollTo({ top: 600, behavior: 'instant' }));
    const switchTo = page.locator('app-header a[hreflang="cs"]:visible, #mobile-menu a[hreflang="cs"]');
    if (!(await page.locator('app-header a[hreflang="cs"]:visible').count())) await page.locator('.burger').click();
    await switchTo.first().click();
    await expect(page).toHaveURL(/\/cz\/about$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
    await expect(page.locator('h1')).toHaveText(/\S/);
    expect(await page.evaluate(() => localStorage.getItem('kd1035.lang'))).toBe('cs');
  });

  test.describe('in a Czech browser', () => {
    test.use({ locale: 'cs-CZ' });

    test('the home page opens in Czech @journey', async ({ page }) => {
      await page.goto('/', { waitUntil: 'networkidle' });
      await expect(page).toHaveURL(/\/cz$/);
      await expect(page.locator('html')).toHaveAttribute('lang', 'cs');
    });
  });
});

test.describe('guides', () => {
  test('hub → category → guide → breadcrumbs back @journey', async ({ page }) => {
    await open(page, '/guides');
    await page.locator('.tabs').getByRole('link', { name: 'Commanderi' }).click();
    await expect(page).toHaveURL(/\/guides\/commanders$/);

    const first = page.locator('ol.list a.row').first();
    const title = (await first.locator('strong').textContent())!.trim();
    await first.click();
    await expect(page.locator('h1')).toHaveText(title);
    await expect(page.locator('.prose')).not.toBeEmpty();

    await page.locator('app-breadcrumbs').getByRole('link', { name: 'Commanderi' }).click();
    await expect(page).toHaveURL(/\/guides\/commanders$/);
  });

  test('the search finds a guide and Escape clears it @journey', async ({ page }) => {
    await open(page, '/guides');
    const search = page.locator('#guide-search');
    await search.fill('jazd');
    const results = page.locator('a.row--result');
    await expect(results.first()).toBeVisible();
    await expect(results.first()).toContainText(/jazd/i);
    await search.press('Escape');
    await expect(results).toHaveCount(0);
    await expect(page.locator('section.group').first()).toBeVisible();
  });

  test('an unknown guide shows the 404 links @journey', async ({ page, guard }) => {
    guard.allow(/status of 404/);
    await open(page, '/guides/commanders/neexistuje');
    await expect(page.locator('app-not-found-links a')).toHaveCount(2);
  });
});

test.describe('calendar', () => {
  test('an event opens in a dialog, Escape closes it and gives the focus back @journey', async ({ page }) => {
    await open(page, '/calendar');
    const event = page.locator('button.bar:visible, button.row:visible, button.pill-event:visible').first();
    test.skip(!(await event.count()), 'no event this month');
    await event.click();
    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await expect(dialog.locator('.modal__title')).not.toBeEmpty();
    await expect(page).toHaveURL(/[?&]event=\d+/); // shareable
    await expect(dialog).toBeInViewport({ ratio: 0.5 });
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(event).toBeFocused();
  });

  test('the next and previous month buttons work @journey', async ({ page }) => {
    await open(page, '/calendar');
    const heading = page.locator('.toolbar__title');
    const now = await heading.textContent();
    await page.getByRole('button', { name: /ďalší|nasledujúci/i }).click();
    await expect(heading).not.toHaveText(now!);
    await page.getByRole('button', { name: /predchádzajúci|predošlý/i }).click();
    await expect(heading).toHaveText(now!);
  });
});

test.describe('without the API', () => {
  test('pages still show and the guides say they could not load @journey', async ({ page, guard }) => {
    // CLAUDE.md: the frontend must work when the API fails – sections hide, nothing breaks
    guard.allow(/request failed: .*\/api\/|Failed to load resource/);
    await page.route('**/api/**', (route) => route.abort('failed'));
    for (const path of ['/', '/guides', '/calendar', '/about']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      await expect(page.locator('h1')).toBeVisible();
      await expect(page.locator('app-footer')).toBeAttached();
    }
    await page.goto('/guides', { waitUntil: 'networkidle' });
    await expect(page.locator('p.state')).toBeVisible();
  });
});

test.describe('production server', () => {
  test.skip(!PROD, 'nginx only (PROD=1)');

  test('pages are never cached stale, built files forever @journey', async ({ page, request }) => {
    const html = await request.get('/about');
    expect(html.headers()['cache-control']).toContain('no-cache');
    await open(page, '/');
    const script = await page.locator('script[src*="main-"]').first().getAttribute('src');
    const js = await request.get(script!);
    expect(js.headers()['cache-control']).toContain('immutable');
  });

  test('the sitemap lists the guides and robots.txt points at it @journey', async ({ request }) => {
    const sitemap = await request.get('/sitemap.xml');
    expect(sitemap.ok()).toBe(true);
    expect(await sitemap.text()).toContain('/guides/commanders/cavalry-pairs');
    const robots = await request.get('/robots.txt');
    expect(await robots.text()).toMatch(/Sitemap: https?:\/\/[^/\s]+\/sitemap\.xml/);
  });

  test('a Discord link preview shows the guide title @journey', async ({ request }) => {
    const preview = await request.get('/guides/commanders/cavalry-pairs', { headers: { 'User-Agent': 'Discordbot/2.0' } });
    expect(preview.ok()).toBe(true);
    expect(await preview.text()).toMatch(/<meta property="og:title" content="Páry commanderov pre jazdu/);
  });

  test('a guide page has its own meta before any JavaScript, SK and CZ @journey', async ({ request }) => {
    // guide pages are rendered in the browser; Django puts their head into the app shell (nginx SSI)
    for (const [path, lang, title] of [
      ['/guides/commanders/cavalry-pairs', 'sk', 'Páry commanderov pre jazdu'],
      ['/cz/guides/commanders/cavalry-pairs', 'cs', 'Páry commanderů pro jízdu'],
    ]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      const html = await response.text();
      expect(html).toContain(`<html lang="${lang}"`);
      expect(html.match(/<title>[^<]*<\/title>/g), path).toEqual([expect.stringContaining(title)]);
      expect(html).not.toContain('Slovenské a české kráľovstvo v Rise of Kingdoms</title>');
      expect(html).toMatch(/<meta name="description" content="[^"]{20,}">/);
      expect(html).toMatch(new RegExp(`<link rel="canonical" href="https?://[^"]+${path}">`));
      expect(html).toMatch(/<link rel="alternate" hreflang="cs" href="https?:\/\/[^"]+\/cz\/guides\/commanders\/cavalry-pairs">/);
      expect(html).toMatch(new RegExp(`<meta property="og:title" content="${title}`));
      expect(html).not.toContain('__SITE_ORIGIN__');
      expect(html).not.toContain('<!--#');
      expect(html).toMatch(/<script src="main-[A-Z0-9]+\.js"/);
    }
  });

  test('a guide page still renders in the browser @journey', async ({ page }) => {
    await open(page, '/cz/guides/commanders/cavalry-pairs');
    await expect(page.locator('h1')).toContainText('Páry commanderů pro jízdu');
    await expect(page).toHaveTitle(/Páry commanderů pro jízdu/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);
  });

  test('an unknown guide answers 404 with noindex @journey', async ({ request }) => {
    for (const path of ['/guides/commanders/neexistuje', '/cz/guides/equipment/neexistuje']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      const html = await response.text();
      expect(html).toContain('<meta name="robots" content="noindex">');
      expect(html).not.toContain('rel="canonical"');
      expect(html).toMatch(/<script src="main-[A-Z0-9]+\.js"/); // the app shows its 404 page
    }
  });

  test('an unknown address answers 404 @journey', async ({ request }) => {
    expect((await request.get('/xyz')).status()).toBe(404);
    expect((await request.get('/cz/xyz')).status()).toBe(404);
  });
});

// the tools are for approved players (Gether 24. 12. 2026): these run as the test player
test.describe('tools', () => {
  test.skip(!SESSION, 'needs SESSION (run.sh --player)');

  test('a shared address of a tool shows its own choice, colours too @journey @player', async ({ page }) => {
    // the prerendered page has the default choice; hydration once left its classes on the new one
    await open(page, '/tools/heads?n=5111&t=5511');
    await expect(page.locator('.result__number')).toContainText('140 hláv');
    await expect(page.locator('.steps li').first()).toHaveAttribute('data-state', 'done');
    await expect(page.locator('.steps li').first()).toHaveCSS('border-top-color', 'rgba(0, 0, 0, 0)'); // done: no border

    await open(page, '/tools/skins?a=d8&b=ch20&m=alp-hermann.arthur-ivan');
    const colour = (n: number) => page.locator('.march__gain strong').nth(n).evaluate((el) => getComputedStyle(el).color);
    await expect(page.locator('.march__gain strong').first()).toContainText('−');
    // polled: the colour of the default choice may still be fading into the new one
    await expect.poll(async () => (await colour(0)) !== (await colour(1))).toBe(true);
    const bar = () => page.locator('.march__gain .bar').first().evaluate((el) => getComputedStyle(el).color);
    await expect.poll(async () => (await colour(0)) === (await bar())).toBe(true);
  });

  test('materials: the bag typed in counts at once and survives a reload @journey @player', async ({ page }) => {
    await open(page, '/tools/materials');
    await page.locator('#mat-leather-3').fill('40');
    await page.locator('#mat-chest-4').fill('2');
    await page.locator('#mat-chest-4').blur();
    await expect(page.locator('.result__number')).toContainText('12');
    await page.locator('#mat-item').selectOption('mountain-crushers');
    await page.locator('.pick button').click();
    await expect(page.locator('.verdict')).toBeVisible();
    await expect(page).toHaveURL(/l=\.\.\.40&c=\.\.\.\.2&g=mountain-crushers/);
    await page.reload();
    await expect(page.locator('#mat-leather-3')).toHaveValue('40');
    await expect(page.locator('.picked li')).toHaveCount(1);
    // the tap that ends the typing counts: Chrome lost it under the view transition of the saved address
    await page.locator('#mat-iron-3').pressSequentially('8');
    await page.locator('.panel__head .pill-btn').first().click();
    await expect(page.locator('#mat-leather-3')).toHaveValue('');
    await expect(page.locator('#mat-iron-3')).toHaveValue('');
  });

  test('switching the language right after typing keeps the number @journey @player', async ({ page }) => {
    // a signed-in player's switch saves the language of the profile – of the one test player every test shares.
    // Answered here instead, so the other tests keep their Slovak pages.
    await page.route('**/api/auth/me/', async (route) => {
      if (route.request().method() !== 'PATCH') return route.fallback();
      const me = await (await page.request.get('/api/auth/me/')).json();
      await route.fulfill({ json: { ...me, user: { ...me.user, ...route.request().postDataJSON() } } });
    });
    // opened by a link: the router learns the address only after the page is there
    await open(page, '/tools');
    await page.locator('a.tool[href$="/action-points"]').click();
    await page.locator('#ap-now').fill('800');
    await page.locator('#ap-days').click();
    await expect(page).toHaveURL(/\/tools\/action-points\?n=800/);
    await page.locator('#ap-now').fill('900');
    await page.locator('.lang a[lang=cs]').first().click();
    await expect(page).toHaveURL(/\/cz\/tools\/action-points\?n=900/);
    await expect(page.locator('#ap-now')).toHaveValue('900');
    // away at once: the other page keeps its own address
    await page.locator('#ap-now').fill('700');
    await page.locator('.masthead__crumbs a[href$="/tools"]').click();
    await expect(page.locator('a.tool').first()).toBeVisible();
    await page.waitForTimeout(800);
    expect(new URL(page.url()).search).toBe('');
  });

  test('a number survives a tap on a link right from its field, and a reload with the cursor in it @journey @player', async ({ page }) => {
    await open(page, '/tools/action-points?n=1000');
    await page.locator('#ap-p3').fill('12');
    await page.locator('.notes a[href*="/guides/"]').first().click();
    await expect(page).toHaveURL(/\/guides\//);
    await page.goBack();
    await expect(page.locator('#ap-p3')).toHaveValue('12');
    await page.locator('#ap-days').fill('2');
    await expect(page).toHaveURL(/d=2/);
    await expect(page.locator('#ap-days')).toBeFocused();
    await page.reload();
    await expect(page.locator('#ap-days')).toHaveValue('2');
    await expect(page.locator('#ap-p3')).toHaveValue('12');
  });

  // as a visitor: a signed-in player is moved to the language of the profile (app.ts), the test player's is SK
  test('the finder: an old shared address keeps its language @journey', async ({ page }) => {
    await open(page, '/cz/guides?commander=attila');
    await expect(page).toHaveURL(/\/cz\/tools\/pair-finder\?commander=attila$/);
    await expect(page.locator('app-tool-gate .gate')).toBeVisible();
  });

  test('the finder: an old shared address opens it, a choice stays in the address @journey @player', async ({ page }) => {
    await open(page, '/guides?commander=attila');
    await expect(page).toHaveURL(/\/tools\/pair-finder\?commander=attila$/);
    await expect(page.locator('#finder-input')).toHaveValue('Attila');
    await expect(page.locator('.cards .card').first()).toBeVisible();
    await page.locator('#finder-input').fill('ivan');
    await page.locator('#finder-options [role=option]').first().click();
    await expect(page).toHaveURL(/commander=ivan/);
    // where the tool used to be: a button
    await open(page, '/guides');
    await page.locator('#what-can-i-build').click();
    await expect(page).toHaveURL(/\/tools\/what-can-i-build$/);
    await page.locator('.tile').first().click();
    await expect(page.locator('.tile').first()).toHaveAttribute('aria-pressed', 'true');
  });

  test('migration: the button on the about page opens the calculator @journey', async ({ page }) => {
    await open(page, '/about');
    await page.locator('#migration a[href="/tools/migration"]').click();
    await page.locator('#passports-power').fill('42,5');
    await expect(page.locator('.result__number')).toContainText('15 pasov');
  });

  test('heads: the tap on a quick target right after typing is not lost @journey @player', async ({ page }) => {
    await open(page, '/tools/heads');
    await page.locator('#heads-own').pressSequentially('300', { delay: 40 });
    await page.getByRole('button', { name: '5551' }).click();
    await expect(page).toHaveURL(/n=1110&t=5550&h=300/);
    await page.getByRole('button', { name: '14+' }).click();
    await expect(page.locator('.when__result')).toContainText('84');
    await expect(page).toHaveURL(/v=3/);
  });

  test('on a phone the result below the form is said in a bar, a tap goes to it @journey @player', async ({ page }) => {
    await open(page, '/tools/gems?g=50000&d=1400');
    await expect(page.locator('#gems-now')).toHaveValue('50000');
    const bar = page.locator('.result-bar');
    if (page.viewportSize()!.width > 960) return expect(bar).toBeHidden();
    await expect(bar).toContainText(/Treasure.*≈ \d/s);
    const before = await bar.innerText();
    await page.getByRole('button', { name: /^2.100$/ }).click();
    await expect(bar).not.toHaveText(before);
    await bar.click();
    await expect(page.locator('#gems-result')).toBeInViewport();
    // not under the fixed header
    await expect
      .poll(() => page.evaluate(() => document.getElementById('gems-result')!.getBoundingClientRect().top - document.querySelector('app-header .bar')!.getBoundingClientRect().bottom))
      .toBeGreaterThanOrEqual(0);
    await expect(bar).toHaveCount(0);
  });

  test('gems: a plan for the gems, the address keeps it @journey @player', async ({ page }) => {
    await open(page, '/tools/gems');
    await page.locator('#gems-now').fill('5000');
    // straight from the field to the button: the tap must not get lost
    await page.getByRole('button', { name: '300', exact: true }).click();
    await expect(page.locator('.result__number')).toContainText('21');
    await expect(page.locator('.plan')).toContainText('Holy Knight’s Treasure');
    await expect(page).toHaveURL(/g=5000&d=300/);
    await page.reload();
    await expect(page.locator('#gems-day')).toHaveValue('300');
    await expect(page.locator('.plan')).toContainText('Holy Knight’s Treasure');
  });

  test('ap: action points turned into forts, the address keeps them @journey @player', async ({ page }) => {
    await open(page, '/tools/action-points');
    await page.locator('#ap-now').fill('1000');
    await page.locator('#ap-p3').fill('2');
    await page.locator('#ap-days').fill('5');
    // straight from the field to the button: the tap must not get lost
    await page.getByRole('button', { name: 'Level 11+: 300' }).click();
    await expect(page.locator('.result__number')).toContainText('42');
    await expect(page).toHaveURL(/n=1000&p=\.\.\.2&d=5&f=300/);
    await page.reload();
    await expect(page.locator('.result__number')).toContainText('42');
    await expect(page.locator('#ap-fort')).toHaveValue('300');
  });

  test('healing: the batch the helps finish, the address keeps it @journey @player', async ({ page }) => {
    await open(page, '/tools/healing');
    await expect(page.locator('.result__number')).toContainText(/1\s350/);
    await page.locator('#heal-speed').fill('100');
    await page.locator('#heal-speed').blur();
    await expect(page.locator('.result__number')).toContainText(/2\s700/);
    await page.locator('[aria-labelledby=heal-tier] button', { hasText: 'T4' }).click();
    await expect(page).toHaveURL(/t=4&s=100$/);
    await page.reload();
    await expect(page.locator('.result__number')).toContainText(/3\s600/);
  });

  test('commander level: the XP, how far the tomes go, the address keeps it @journey @player', async ({ page }) => {
    await open(page, '/tools/commander-level');
    await expect(page.locator('.result__number')).toContainText(/17\s040\s000/);
    await page.locator('#lvl-tome-50000').fill('20');
    await page.locator('#lvl-tome-50000').blur();
    await expect(page.locator('.facts')).toContainText('41');
    await expect(page).toHaveURL(/b=\.{6}20$/);
    await page.reload();
    await expect(page.locator('.facts')).toContainText('41');
  });

  test('armaments: two armaments compared for a pair, the address keeps it @journey @player', async ({ page }) => {
    await open(page, '/tools/armaments');
    await page.locator('#arm-pair').selectOption('achilles-gang-gamchan');
    await page.locator('#arm-a-attack').fill('3,5');
    await page.locator('#arm-b-damage').fill('1.5');
    await expect(page.locator('.result__number')).toContainText('B');
    await page.locator('#arm-b-damage').blur();
    await expect(page).toHaveURL(/p=achilles-gang-gamchan&a=3\.5&b=___1\.5/);
    await page.reload();
    await expect(page.locator('#arm-a-attack')).toHaveValue('3,5');
    await expect(page.locator('.result__number')).toContainText('B');
  });
});

test.describe('tools without a player', () => {
  test('a visitor gets the sign-in link instead of a tool and comes back to it @journey', async ({ page }) => {
    await open(page, '/tools/heads?n=5111&t=5511');
    await expect(page.locator('app-tool-gate .gate')).toBeVisible();
    await expect(page.locator('.result__number')).toHaveCount(0);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    // neither the menu nor the home page leads a visitor to the tools
    await expect(page.locator('app-header a[href$="/tools"]')).toHaveCount(0);
    await page.locator('app-tool-gate .gate a').click();
    // the sign-in leads back to the shared address, numbers included
    await expect(page).toHaveURL(/\/account\?next=%2Ftools%2Fheads%3Fn%3D5111%26t%3D5511$/);

    await open(page, '/cz/tools');
    await expect(page.locator('app-tool-gate .gate')).toBeVisible();
    await expect(page.locator('a.tool')).toHaveCount(0);
  });
});

// the addresses were Slovak until 24. 12. 2026: old links (Discord, search engines, the guides' own texts) still lead on
test.describe('old addresses', () => {
  const MOVED = [
    ['/o-nas', '/about'],
    ['/cz/kalendar?event=5&on=2026-10-14', '/cz/calendar?event=5&on=2026-10-14'],
    ['/navody', '/guides'],
    ['/navody/vybava/', '/guides/equipment'],
    ['/cz/navody/commanderi/pary-pre-jazdu', '/cz/guides/commanders/pary-pre-jazdu'],
    ['/cz/guides/commanders/pary-pre-jazdu', '/cz/guides/commanders/cavalry-pairs'],
    ['/navody/tipy/crystal-tech', '/guides/tips/crystal-tech'],
    ['/nastroje', '/tools'],
    ['/nastroje/akcne-body?n=800', '/tools/action-points?n=800'],
    ['/cz/nastroje/skiny', '/cz/tools/skins'],
    ['/ochrana-udajov', '/privacy'],
    ['/podmienky', '/terms'],
    ['/ucet', '/account'],
    ['/pripomienky?tab=kanal', '/reminders?tab=kanal'],
    ['/slovnik', '/glossary'],
    ['/novinky', '/news'],
    ['/marche', '/marches'],
    ['/vyhodnocovanie', '/evaluation'],
    ['/hraci', '/players'],
    ['/priestupky', '/violations'],
    ['/dizajn', '/design'],
    ['/cz/sien-slavy', '/cz/hall-of-fame'],
  ];

  test('the server answers every old address with a 301 to the new one @journey', async ({ request }) => {
    test.skip(!PROD, 'nginx does it; the dev server leaves it to the app');
    for (const [from, to] of MOVED) {
      const response = await request.get(from, { maxRedirects: 0 });
      expect(response.status(), from).toBe(301);
      expect(response.headers()['location'], from).toBe(to);
    }
    // nothing but a slug is carried into Location: a line break in the address would become a header of the answer
    for (const path of ['/navody/commanderi/x%0d%0aSet-Cookie:%20a=b', '/navody/x%0dy', '/cz/nastroje/x%0d%0aX-A:%20b']) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(404);
      expect(response.headers()['set-cookie'], path).toBeUndefined();
    }
    // nothing else moves
    expect((await request.get('/navody-x', { maxRedirects: 0 })).status()).toBe(404);
    expect((await request.get('/guides', { maxRedirects: 0 })).status()).toBe(200);
  });

  test('an old link opened in the browser ends on the new page @journey', async ({ page }) => {
    await open(page, '/navody/vybava');
    await expect(page).toHaveURL(/\/guides\/equipment$/);
    await expect(page.locator('h1:visible')).toHaveCount(1);
    await expect(page.locator('app-not-found-links')).toHaveCount(0);

    // the guide's own part of the address too, on the dev server through the app
    await open(page, '/navody/tipy/reset-commandera');
    await expect(page).toHaveURL(/\/guides\/tips\/commander-reset$/);
    await expect(page.locator('h1:visible')).toContainText('Reset commandera');

    // a section renamed since, opened straight from a message, on a page that does not grow afterwards
    await page.route('**/api/links/', (route) => route.fulfill({ json: [] }));
    await open(page, '/about#migracia');
    await expect(page).toHaveURL(/\/about#migration$/);
    await expect(page.locator('#migration h2')).toBeInViewport();

    // an old link in a guide's own text: a plain link, so the server (or, on the dev server, the app) moves it
    await page.evaluate(() => {
      const a = document.createElement('a');
      a.href = '/cz/o-nas#migracia';
      a.textContent = 'old';
      a.id = 'old-link';
      document.querySelector('main')!.prepend(a);
    });
    await page.locator('#old-link').evaluate((a: HTMLElement) => a.click()); // under the sticky header
    await expect(page).toHaveURL(/\/cz\/about#migration$/);
    await expect(page.locator('#migration')).toBeVisible();
  });
});
