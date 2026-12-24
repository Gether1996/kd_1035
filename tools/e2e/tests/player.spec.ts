// Signed in as the temporary test player (SESSION from `manage.py test_session --marches`; run.sh --player makes and
// deletes it): the player pages open, show the player and lay out on every phone. Read-only – nothing is saved.
import { SESSION, expect, open, scrollThrough, test } from './fixtures';
import { measure } from './layout';
import { TOOLS } from './pages';

test.skip(!SESSION, 'needs SESSION (run.sh --player)');

const PLAYER_PAGES = ['/account', '/reminders', '/marches', '/marches?tab=players', '/kvk', '/cz/account', '/cz/marches', ...TOOLS, '/cz/tools'];

for (const path of PLAYER_PAGES) {
  test(`${path} for a signed-in player @player`, async ({ page }) => {
    await open(page, path);
    await scrollThrough(page);
    // the header shows the player instead of the sign-in button
    await expect(page.locator('app-header .account__avatar, #mobile-menu .drawer__user').first()).toBeAttached();
    await expect(page.getByRole('link', { name: /Prihlásiť cez Discord|Přihlásit přes Discord/ })).toHaveCount(0);

    const report = await measure(page);
    expect.soft(report.sideways, `page scrolls sideways; sticking out: ${report.sticking.join(' | ')}`).toBeLessThanOrEqual(0);
    expect.soft(report.misaligned, 'parts of a row off its centre line').toEqual([]);
    expect.soft(report.clipped, 'cut-off text').toEqual([]);
    expect.soft(report.stretched, 'stretched images').toEqual([]);
    expect.soft(report.invisible, 'never shown').toEqual([]);
  });
}

test('the account shows the player and the in-game name field @player', async ({ page }) => {
  await open(page, '/account');
  await expect(page.locator('#account-name')).not.toBeEmpty();
  await expect(page.locator('#ingame-name')).toBeVisible();
  await expect(page.locator('#ingame-name')).toBeEditable();
});

test('the march overview lists the sample marches @player', async ({ page }) => {
  await open(page, '/marches');
  await expect(page.locator('.segmented.tabs button[aria-pressed="true"]')).toBeVisible();
  await expect(page.getByText('Arthur Pendragon').first()).toBeVisible();
});

// the query and the #sections were Slovak until 24. 12. 2026 (core/english-urls.ts)
test('older links with a Slovak tab or section open the right place @player @journey', async ({ page }) => {
  await open(page, '/marches?tab=ucet');
  await expect(page).toHaveURL(/\/marches\?tab=account$/);
  await expect(page.locator('.ov-head__share')).toBeVisible();
  await open(page, '/reminders#budiky');
  await expect(page).toHaveURL(/\/reminders#alarms$/);
  await expect(page.locator('#alarms')).toBeInViewport();
});

// "Obrázok na pochválenie" (Gether 22. 12. 2026): drawn on a canvas, so only a real browser proves it
test('the account overview makes a picture of the account @player @journey', async ({ page }) => {
  // the avatar comes from Discord's CDN, which refuses the test header X-Forwarded-For (fixtures.ts)
  const avatar = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  await page.route('https://cdn.discordapp.com/**', (route) =>
    route.fulfill({ body: avatar, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } }),
  );
  await open(page, '/marches?tab=account');
  await page.locator('.ov-head__share').click();
  const dialog = page.locator('dialog.modal[open]');
  const picture = dialog.locator('img.picture');
  await expect(picture).toBeVisible({ timeout: 20_000 });
  expect(await picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(1000);
  await expect(dialog.locator('a[download$=".png"]')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

// Unsaved equipment is not thrown away without asking (Esc, a second Esc, the tab closing). Nothing is saved.
for (const path of ['/marches', '/kvk']) {
  test(`${path}: the build editor asks before dropping unsaved changes @player @journey`, async ({ page }) => {
    await open(page, path);
    const opener = page.locator('.march__build').first();
    await opener.click();
    const dialog = page.locator('dialog.be[open]');
    const question = dialog.locator('.be__discard [role="alert"]');
    await expect(dialog.locator('.be__item').first()).toBeVisible();
    // untouched: Esc closes at once
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);

    await opener.click();
    const item = dialog.locator('.be__item[aria-pressed="false"]').first();
    const name = (await item.textContent())?.trim() ?? '';
    await item.click();
    const picked = dialog.locator('.be__item[aria-pressed="true"]', { hasText: name });
    await expect(picked).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(question).toBeVisible();
    // a second Esc without a click between (Chrome may close without a cancel): still open, still asking
    await page.keyboard.press('Escape');
    await expect(question).toBeVisible();
    await expect(picked).toBeVisible();

    await dialog.getByRole('button', { name: 'Pokračovať v úprave' }).click();
    await expect(question).toHaveCount(0);
    await expect(picked).toBeVisible();
    // the tab asks before it closes
    const leave = page.waitForEvent('dialog');
    await page.close({ runBeforeUnload: true });
    const prompt = await leave;
    expect(prompt.type()).toBe('beforeunload');
    await prompt.dismiss();

    await dialog.locator('.be__actions > .pill-btn--quiet').click();
    await dialog.getByRole('button', { name: 'Zahodiť zmeny' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(opener).toBeFocused();
  });
}

// Back refused because of unsaved equipment: the page, its address and its place in the history stay.
test('back with unsaved equipment asks and does not skip a page afterwards @player @journey', async ({ page }) => {
  await open(page, '/guides');
  const go = async (path: string) => {
    // the link itself: on a phone it is in the closed menu
    await page.locator(`app-header a[href="${path}"]`).first().evaluate((a: HTMLElement) => a.click());
    await expect(page).toHaveURL(new RegExp(`${path}$`));
  };
  await go('/about');
  await go('/marches');
  await page.locator('.march__build').first().click();
  const dialog = page.locator('dialog.be[open]');
  await dialog.locator('.be__item[aria-pressed="false"]').first().click();

  page.once('dialog', (d) => void d.dismiss());
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/\/marches$/);
  await expect(dialog).toBeVisible();

  // wait for the router to be back on its place before the second try
  await page.waitForTimeout(500);
  page.once('dialog', (d) => void d.accept());
  await page.evaluate(() => history.back());
  await expect(page).toHaveURL(/\/about$/);
});
