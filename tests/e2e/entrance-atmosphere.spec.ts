import { expect, test } from '@playwright/test';
import { entranceInteriorParts } from '../../src/shared/config/lighting';
import { photoPointToPixels } from '../../src/shared/config/scene-plates';

test('entrance atmosphere renders, pauses and retires with its photograph', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /shader|WebGL|THREE/.test(message.text()))
      errors.push(message.text());
  });
  await page.addInitScript(() => {
    const stats = { frames: 0, fireflies: 0, particleTime: 0, particleMotion: 0 };
    Object.assign(window, { atmosphereStats: stats });
    const prototype = WebGL2RenderingContext.prototype;
    const arrays = prototype.drawArrays;
    const elements = prototype.drawElements;
    prototype.drawArrays = function (...args) {
      stats.frames++;
      if (args[0] === this.POINTS && args[2] === 26) {
        stats.fireflies++;
        const program = this.getParameter(this.CURRENT_PROGRAM) as WebGLProgram;
        const time = this.getUniformLocation(program, 'uTime');
        const motion = this.getUniformLocation(program, 'uMotion');
        stats.particleTime = time ? this.getUniform(program, time) : -1;
        stats.particleMotion = motion ? this.getUniform(program, motion) : -1;
      }
      return arrays.apply(this, args);
    };
    prototype.drawElements = function (...args) {
      stats.frames++;
      return elements.apply(this, args);
    };
  });
  const stats = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            atmosphereStats: {
              frames: number;
              fireflies: number;
              particleTime: number;
              particleMotion: number;
            };
          }
        ).atmosphereStats,
    );
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.goto('/fa/');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-ready', 'true');
  await expect.poll(async () => (await stats()).fireflies).toBeGreaterThan(2);
  await page.screenshot({ path: 'test-results/entrance-atmosphere-dark.png' });
  await page.locator('.arrival-invitation').click();
  await expect(page.locator('.house-tour')).toHaveAttribute('data-arrived', 'true');
  await page.waitForTimeout(1800);
  const animated = await stats();
  expect(animated.particleMotion).toBe(1);
  await expect
    .poll(async () => (await stats()).particleTime)
    .toBeGreaterThan(animated.particleTime + 0.5);
  // This façade crop excludes sky, planting and UI. Only its fireflies animate.
  const crop = { x: 320, y: 310, width: 310, height: 110 };
  const firstFrame = await page.screenshot({ clip: crop });
  await page.waitForTimeout(1000);
  const secondFrame = await page.screenshot({ clip: crop });
  expect(firstFrame.equals(secondFrame)).toBe(false);
  await page.screenshot({ path: 'test-results/entrance-atmosphere-lit.png' });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(400);
  const paused = await stats();
  await page.waitForTimeout(300);
  expect(await stats()).toEqual(paused);
  expect(paused.particleMotion).toBe(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: 'test-results/entrance-atmosphere-mobile.png' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect.poll(async () => (await stats()).frames).toBeGreaterThan(paused.frames);
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.locator('.house-direct-nav a[href="#work"]').click();
  await expect(page.locator('.house-tour')).toHaveAttribute('data-photo-room', 'work');
  await page.waitForTimeout(1400);
  const retired = (await stats()).fireflies;
  await page.waitForTimeout(300);
  expect((await stats()).fireflies).toBe(retired);
  expect(errors).toEqual([]);
});

test('all three interior areas toggle the same circuit without changing other lights', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en/');
  await expect(page.locator('.house-tour')).toHaveAttribute('data-ready', 'true');
  await page.locator('.arrival-invitation').click();
  await page.locator('.room-utilities summary').click();
  const interior = page.getByRole('switch', { name: 'Interior', exact: true });
  for (const {
    bounds: [x0, y0, x1, y1],
  } of entranceInteriorParts) {
    const point = photoPointToPixels([(x0 + x1) / 2, (y0 + y1) / 2], 1600, 900);
    await page.mouse.click(point.x, point.y);
    await expect(interior).toHaveAttribute('aria-checked', 'false');
    for (const name of ['Facade', 'Landscape', 'Entrance'])
      await expect(page.getByRole('switch', { name, exact: true })).toHaveAttribute(
        'aria-checked',
        'true',
      );
    await page.mouse.click(point.x, point.y);
    await expect(interior).toHaveAttribute('aria-checked', 'true');
  }
});
