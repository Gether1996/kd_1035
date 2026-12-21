// Screenshots of the running site at several viewport sizes (responsive QA).
// Run it through tools/screenshots/shoot.sh (dev server must be up), which passes these variables to the container:
//   PAGES=/,/cz/o-nas           paths, comma separated
//   SIZES=360x780,1280x800      viewports (default 360, 768, 1280, 1920, 2560)
//   FULL=0                      only the viewport instead of the full page
//   SELECTOR=.footer            screenshot only the first element matching this CSS selector
//   MEASURE=.brand,.nav,.account  print each element's box (x, width, right) and whether its content overflows
//   SHOT=0                      no images, only MEASURE and the overflow check (fast)
//   SESSION=<sessionid>         signed in as that user (shoot.sh --player / --superuser makes a test player)
//   CLICK=.alarms__head .pill-btn  click these elements (comma separated, in order) before the shot – open a form
//   HOVER=.account__menu         move the pointer over this element before the shot (a hover menu)
//   FILL='#passports-power=42,5'  type a value into a field before the shot (selector=value, several separated by |)
//   BROWSER=webkit              the Safari engine instead of Chromium (iPhone)
//   DESIGN=jade                 another design of the website (docs/dizajny.md)
//   STORAGE='{"key":"value"}'    localStorage entries set before the page loads (e.g. kd1035.commanders)
// Every page also reports OVERFLOW when it scrolls sideways.
// Output: tools/screenshots/out/<page>[-<selector>]-<width>x<height>.png  (git-ignored)
import { mkdirSync } from 'node:fs';
import { chromium, webkit } from 'playwright';

const BASE = process.env.BASE_URL ?? 'http://host.docker.internal:4200';
const PAGES = (process.env.PAGES ?? '/,/cz/o-nas').split(',');
const SIZES = (process.env.SIZES ?? '360x780,768x1024,1280x800,1920x1080,2560x1080')
  .split(',')
  .map((s) => s.split('x').map(Number));
const FULL = process.env.FULL !== '0';
const SHOT = process.env.SHOT !== '0';
const SELECTOR = process.env.SELECTOR;
const MEASURE = process.env.MEASURE ? process.env.MEASURE.split(',') : [];
const SESSION = process.env.SESSION;
const CLICK = process.env.CLICK ? process.env.CLICK.split(',') : [];
const HOVER = process.env.HOVER;
const FILL = process.env.FILL ? process.env.FILL.split('|').map((pair) => pair.split(/=(.*)/s)) : [];
const STORAGE = process.env.STORAGE ? JSON.parse(process.env.STORAGE) : null;

mkdirSync('out', { recursive: true });
// BROWSER=webkit: Safari engine – iPhone bugs (Chrome on iOS renders with WebKit too)
const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();

for (const path of PAGES) {
  for (const [width, height] of SIZES) {
    const context = await browser.newContext({ viewport: { width, height } });
    if (process.env.DESIGN) await context.addInitScript((id) => localStorage.setItem('kd1035.design', id), process.env.DESIGN);
    if (SESSION) await context.addCookies([{ name: 'sessionid', value: SESSION, url: BASE }]);
    if (STORAGE)
      await context.addInitScript((entries) => {
        for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
      }, STORAGE);
    const page = await context.newPage();
    page.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
    page.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()));
    await page.goto(BASE + path, { waitUntil: 'networkidle' });
    if (SHOT) {
      // scroll through once so reveal animations and count-ups run, then back to top
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += innerHeight / 2) {
          scrollTo({ top: y, behavior: 'instant' });
          await new Promise((r) => setTimeout(r, 120));
        }
        scrollTo({ top: 0, behavior: 'instant' });
        await new Promise((r) => setTimeout(r, 2200));
      });
    }

    for (const selector of CLICK) {
      await page.locator(selector).first().click({ timeout: 5000 });
      await page.waitForTimeout(400);
    }

    for (const [selector, value] of FILL) {
      await page.locator(selector).first().fill(value, { timeout: 5000 });
      await page.waitForTimeout(300);
    }

    if (HOVER) {
      await page.locator(HOVER).first().hover({ timeout: 5000 });
      await page.waitForTimeout(400);
    }

    const where = `${path} ${width}x${height}`;
    const wider = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (wider > 0) console.log(`OVERFLOW ${where}: the page is ${wider}px wider than the viewport`);
    const boxes = await page.evaluate(
      (selectors) =>
        selectors.map((selector) => {
          const el = document.querySelector(selector);
          if (!el) return `${selector} missing`;
          const r = el.getBoundingClientRect();
          if (!r.width && !r.height) return `${selector} hidden`;
          const cut = el.scrollWidth - el.clientWidth > 1 ? ` OVERFLOWS by ${el.scrollWidth - el.clientWidth}px` : '';
          return `${selector} x=${Math.round(r.left)} w=${Math.round(r.width)} right=${Math.round(r.right)}${cut}`;
        }),
      MEASURE,
    );
    for (const box of boxes) console.log(`${where}  ${box}`);

    if (SHOT) {
      const part = SELECTOR ? `-${SELECTOR.replace(/[^\w-]+/g, '')}` : '';
      const name = `out/${path.replace(/\//g, '_') || '_'}${part}-${width}x${height}.png`;
      if (SELECTOR) await page.locator(SELECTOR).first().screenshot({ path: name, timeout: 5000 });
      else await page.screenshot({ path: name, fullPage: FULL });
      console.log(name);
    }
    await context.close();
  }
}
await browser.close();
