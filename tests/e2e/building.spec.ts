import { test, expect, type Page } from '@playwright/test';
import { roomIds } from '../../src/shared/config/house';
import { photoPointToPixels, projectPenAnchor } from '../../src/shared/config/scene-plates';
async function controls(page: Page) {
  const d = page.locator('details.room-utilities');
  if (!(await d.evaluate((el) => (el as HTMLDetailsElement).open)))
    await d.locator('summary').click();
}
test('dark villa activation and five-section history preserve lighting', async ({ page }) => {
  await page.goto('/en/');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-ready', 'true');
  await page.locator('.arrival-invitation').click();
  await expect(page.locator('.house-tour')).toHaveAttribute('data-arrived', 'true');
  await controls(page);
  await page.getByRole('switch', { name: 'Landscape', exact: true }).click();
  await page.getByRole('button', { name: 'Next room', exact: true }).click();
  await page.goBack();
  await controls(page);
  await expect(page.getByRole('switch', { name: 'Landscape', exact: true })).toHaveAttribute(
    'aria-checked',
    'false',
  );
  await page.goForward();
  await expect(page.locator('.house-tour')).toHaveAttribute('data-room', 'work');
  await expect(page.locator('.house-position')).toContainText('2 / 5');
});
test('TV standby and inline carousel work independently of room lights', async ({ page }) => {
  await page.goto('/en/#work');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-photo-room', 'work');
  await expect(page.locator('.television-screen')).toBeHidden();
  await page.getByRole('switch', { name: 'Screen power', exact: true }).click();
  await expect(page.locator('.tv-gallery')).toBeVisible();
  await controls(page);
  await page
    .locator('.gallery-remote')
    .getByRole('button', { name: 'Next work', exact: true })
    .click();
  await expect(page.locator('.tv-gallery')).toHaveAttribute('data-selected', '1');
  await page.locator('.gallery-slide[data-active=true] .gallery-trigger').click();
  await expect(page.locator('.tv-gallery')).toHaveAttribute('data-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('.tv-gallery')).toHaveAttribute('data-expanded', 'false');
  await page.getByRole('switch', { name: 'Television', exact: true }).click();
  await expect(page.locator('.television-screen')).toBeHidden();
});
test('tablet opens the full-screen project dialog and retains brief choices', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/#project');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-photo-room', 'project');
  const p = photoPointToPixels(projectPenAnchor, 1440, 960);
  await page.mouse.click(p.x, p.y);
  const dialog = page.locator('.house-dialog');
  await expect(dialog).toBeVisible();
  const b = await dialog.boundingBox();
  expect(b?.x).toBe(0);
  expect(b?.width).toBe(1440);
  await page.locator('.brief-choice').first().click();
  await page.getByRole('button', { name: 'Back to the room', exact: true }).click();
  await expect(dialog).toBeHidden();
  await page.locator('.study-actions button').click();
  await expect(page.locator('.brief-choice input').first()).toBeChecked();
});
test('the kitchen journal scene opens its reading panel', async ({ page }) => {
  await page.goto('/en/#journal');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-room', 'journal');
  await page.getByRole('button', { name: 'Open the journal', exact: false }).click();
  await expect(page.locator('.house-dialog')).toBeVisible();
  await expect(page.locator('.house-dialog .house-journal-link')).toHaveAttribute(
    'href',
    '/en/journal/',
  );
});
test('all five rooms remain usable on narrow bilingual layouts', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const locale of ['fa', 'en'])
    for (const width of [320, 390, 768]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`/${locale}/`);
      await page.locator('.arrival-invitation').click();
      for (const room of roomIds) {
        await expect(page.locator('.house-tour')).toHaveAttribute('data-room', room);
        await controls(page);
        for (const button of await page.locator('.room-light-grid button').all())
          await expect(button).toBeInViewport();
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth <= innerWidth + 1 &&
              document.documentElement.scrollHeight <= innerHeight + 1,
          ),
        ).toBe(true);
        if (room !== roomIds[roomIds.length - 1])
          await page.locator('.house-navigation>button').last().click();
      }
      await page.locator('.study-actions button').click();
      await expect(page.locator('.house-dialog')).toBeVisible();
    }
});
test('reduced motion stops rendering and WebGL loss preserves gallery access', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { draws: number };
    w.draws = 0;
    const draw = WebGL2RenderingContext.prototype.drawElements;
    WebGL2RenderingContext.prototype.drawElements = function (...args) {
      w.draws++;
      return draw.apply(this, args);
    };
  });
  await page.goto('/en/');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-ready', 'true');
  const draws = () => page.evaluate(() => (window as unknown as { draws: number }).draws);
  const initial = await draws();
  await expect.poll(draws).toBeGreaterThan(initial);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(400);
  const stopped = await draws();
  await page.waitForTimeout(250);
  expect(await draws()).toBe(stopped);
  await page
    .locator('canvas')
    .evaluate((el) =>
      (el as HTMLCanvasElement)
        .getContext('webgl2')
        ?.getExtension('WEBGL_lose_context')
        ?.loseContext(),
    );
  await expect(page.locator('.house-tour')).toHaveAttribute('data-fallback', 'true');
  await page.getByRole('button', { name: 'Next room', exact: true }).click();
  await controls(page);
  await page.getByRole('button', { name: 'View gallery', exact: false }).click();
  await expect(page.locator('.house-dialog .work-gallery')).toBeVisible();
});
test('no-JavaScript content links remain available', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  for (const locale of ['fa', 'en']) {
    await page.goto(`${baseURL}/${locale}/`);
    await expect(page.locator('.house-no-script a')).toHaveCount(3);
  }
  await context.close();
});
test('room changes retire old photo textures', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { textures: Set<WebGLTexture> };
    w.textures = new Set();
    const create = WebGL2RenderingContext.prototype.createTexture,
      remove = WebGL2RenderingContext.prototype.deleteTexture;
    WebGL2RenderingContext.prototype.createTexture = function () {
      const t = create.call(this);
      if (t) w.textures.add(t);
      return t;
    };
    WebGL2RenderingContext.prototype.deleteTexture = function (t) {
      if (t) w.textures.delete(t);
      return remove.call(this, t);
    };
  });
  await page.goto('/en/');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-ready', 'true');
  const count = () =>
    page.evaluate(() => (window as unknown as { textures: Set<WebGLTexture> }).textures.size);
  await expect.poll(count).toBeGreaterThan(0);
  const baseline = await count();
  for (const room of ['work', 'wellness', 'journal', 'project', 'entrance']) {
    await page.locator(`.house-direct-nav a[href="#${room}"]`).click();
    await expect(page.locator('.house-tour')).toHaveAttribute('data-photo-room', room);
  }
  await page.waitForTimeout(1300);
  expect(await count()).toBeLessThanOrEqual(baseline + 1);
});
