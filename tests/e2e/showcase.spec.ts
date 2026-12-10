import { test, expect } from '@playwright/test';
import { featuredPortfolio } from '../../src/shared/config/showcase';

test('expanded films use inline native controls and pause on collapse', async ({ page }) => {
  await page.addInitScript(() => {
    const state = window as unknown as { videoPauses: number };
    state.videoPauses = 0;
    const pause = HTMLMediaElement.prototype.pause;
    HTMLMediaElement.prototype.pause = function () {
      state.videoPauses++;
      return pause.call(this);
    };
  });
  await page.route('**/api/portfolio', (route) =>
    route.fulfill({
      json: [
        {
          ...featuredPortfolio[0],
          kind: 'video',
          src: '/test-film.mp4',
          poster: featuredPortfolio[0].src,
        },
      ],
    }),
  );
  // Lifecycle verification: decoding a real uploaded film is covered by the browser's native player.
  await page.route('**/test-film.mp4', (route) => route.abort());
  await page.goto('/en/#work');
  await page.getByRole('switch', { name: 'Screen power', exact: true }).click();
  await expect(page.locator('.gallery-slide')).toHaveCount(1);
  await page.locator('.gallery-trigger').click();
  await expect(page.locator('.gallery-slide video')).toBeFocused();
  await expect(page.locator('.gallery-slide video')).toHaveAttribute('controls', '');
  await expect(page.locator('dialog.gallery-lightbox')).toHaveCount(0);
  const pauses = await page.evaluate(
    () => (window as unknown as { videoPauses: number }).videoPauses,
  );
  await page.locator('.gallery-slide video').focus();
  await page.keyboard.press('Escape');
  await expect(page.locator('.work-gallery')).toHaveAttribute('data-expanded', 'false');
  await expect(page.locator('.gallery-slide video')).toHaveCount(0);
  await expect(page.locator('.gallery-trigger')).toBeFocused();
  expect(
    await page.evaluate(() => (window as unknown as { videoPauses: number }).videoPauses),
  ).toBeGreaterThan(pauses);
});

test('admin provisions a client account and a private progress report; the client can sign in and sign out', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/admin/');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('button', { name: 'Client projects', exact: true }).click();
  await page.getByLabel('New client name').fill('Client browser check');
  await page.getByRole('button', { name: 'Create account & access key' }).click();
  const key = await page.getByLabel('Client private key').inputValue();
  expect(key).toHaveLength(83);
  await page.getByLabel('Project title', { exact: true }).fill('Private tower report');
  await page.getByLabel('Location (optional)').fill('Tehran');
  await page
    .getByLabel('Latest update or project summary')
    .fill('Scope recorded for coordination.');
  await page.getByLabel('Stage title 1').fill('Planning');
  await page.getByLabel('Status 1', { exact: true }).selectOption('done');
  await page.getByRole('button', { name: 'Add stage' }).click();
  await page.getByLabel('Stage title 2').fill('Installation');
  await page.getByLabel('Status 2', { exact: true }).selectOption('active');
  await page.getByLabel('Stage note 2').fill('Current installation coordination.');
  await page.getByRole('button', { name: 'Save project report' }).click();
  await expect(page.locator('.client-admin').getByRole('status')).toContainText('assigned client');
  await page.goto('/client/?lang=en');
  await page.getByLabel('Private access key').fill(key);
  await page.getByRole('button', { name: 'Connect to my project' }).click();
  await expect(page.getByRole('heading', { name: 'Private tower report' })).toBeVisible();
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuemax', '2');
  await expect(page.getByText('Current installation coordination.')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('dir', 'ltr');
  await page.setViewportSize({ width: 320, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/client-progress-mobile.png', fullPage: true });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Private tower report' })).toBeVisible();
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByLabel('Private access key')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Private access key')).toBeVisible();
  expect(errors).toEqual([]);
});

test('admin can upload media, save a draft, publish, edit, and unpublish an indexable article', async ({
  page,
  request,
}) => {
  const slug = `browser-check-${Date.now()}`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/admin/');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByText('LOCAL MODE', { exact: false })).toBeVisible();
  await page.getByLabel('Article title', { exact: true }).fill('Electrical project planning');
  await page.getByLabel('Article language').selectOption('en');
  await page.getByLabel('Article URL', { exact: false }).fill(slug);
  await page
    .getByLabel('Summary and search description')
    .fill('A clear brief brings the whole installation together.');
  await page
    .getByLabel('Article content', { exact: false })
    .fill('## A coordinated installation\n\nConnect the building systems from the beginning.');
  await page.getByRole('button', { name: 'Save article' }).click();
  await expect(page.getByRole('status')).toContainText('Draft saved');
  expect((await request.get(`/en/journal/${slug}/`)).status()).toBe(404);
  await page.getByRole('button', { name: 'Media library', exact: false }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'test-cover.png',
    mimeType: 'image/png',
    buffer: Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jKioAAAAASUVORK5CYII=',
      'base64',
    ),
  });
  await expect(page.getByRole('status')).toContainText('Media uploaded');
  await page.getByRole('button', { name: 'Use as cover' }).first().click();
  await page.getByLabel('Cover image description').fill('A sample project image');
  await page.getByLabel('Publication status').selectOption('published');
  await page.getByRole('button', { name: 'Save article' }).click();
  await expect(page.getByRole('status')).toContainText('Published');
  const response = await request.get(`/en/journal/${slug}/`);
  expect(response.status()).toBe(200);
  const html = await response.text();
  expect(html).toContain('<h2>A coordinated installation</h2>');
  expect(html).toContain('application/ld+json');
  expect(html).toContain('alt="A sample project image"');
  await page.getByRole('button', { name: 'Preview', exact: true }).click();
  await expect(
    page.frameLocator('iframe').getByRole('heading', { name: 'A coordinated installation' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel('Article title', { exact: true }).fill('Updated electrical planning');
  await page.getByRole('button', { name: 'Save article' }).click();
  await expect(page.getByRole('status')).toContainText('Published');
  await page.reload();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('button', { name: /Updated electrical planning/ }).click();
  await expect(page.getByLabel('Article title', { exact: true })).toHaveValue(
    'Updated electrical planning',
  );
  await page.getByLabel('Publication status').selectOption('draft');
  await page.getByRole('button', { name: 'Save article' }).click();
  await expect(page.getByRole('status')).toContainText('Draft saved');
  expect((await request.get(`/en/journal/${slug}/`)).status()).toBe(404);
  page.on('dialog', (dialog) => dialog.accept());
  await page.getByRole('button', { name: 'Delete article' }).click();
  await expect(page.getByRole('status')).toContainText('Article deleted');
  expect(errors).toEqual([]);
});

test('four professional selections and optional notes reach the admin inbox', async ({ page }) => {
  await page.goto('/en/#project');
  await page.getByRole('button', { name: 'Let’s plan your project', exact: false }).click();
  for (let index = 0; index < 4; index++) {
    await expect(page.locator('.guided-brief')).toHaveAttribute('data-step', String(index));
    await page.locator('.brief-choice').first().click();
    await page
      .getByRole('button', {
        name: index === 3 ? 'Make the connection' : 'Next question',
        exact: true,
      })
      .click();
  }
  await page.getByLabel('Your name').fill('Browser test developer');
  await page.getByLabel('Phone or email').fill('developer@example.test');
  await page.getByRole('button', { name: 'Start the project conversation' }).click();
  await expect(page.locator('.brief-success')).toContainText('received');
  await page.goto('/admin/');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('button', { name: 'Project enquiries', exact: false }).click();
  await expect(page.getByRole('heading', { name: 'Browser test developer' }).first()).toBeVisible();
  await expect(
    page.locator('.inquiry').filter({ hasText: 'Browser test developer' }).first(),
  ).toContainText('planning / installation / drawings');
  await page.getByRole('button', { name: 'Focused scopes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Browser test developer' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Developments', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Browser test developer' }).first()).toBeVisible();
});

test('the assistant handles unavailable configuration and preserves input after failure', async ({
  page,
}) => {
  await page.goto('/en/');
  await page.locator('.assistant-launcher').click();
  await expect(page.locator('.assistant-offline')).toContainText('not connected yet');
  await page.keyboard.press('Escape');
  await page.route('**/api/assistant/config', (route) =>
    route.fulfill({ json: { available: true } }),
  );
  await page.route('**/api/chat', (route) =>
    route.fulfill({ status: 503, json: { error: 'Unavailable' } }),
  );
  await page.reload();
  await page.locator('.assistant-launcher').click();
  await page.getByLabel('Your message', { exact: true }).fill('How do we begin?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.locator('.assistant-dialog').getByRole('alert')).toContainText('preserved');
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue('How do we begin?');
  await page.route('**/api/chat', (route) =>
    route.fulfill({ json: { reply: 'Please share your project brief.' } }),
  );
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('log')).toContainText('Please share your project brief.');
});

test('navigation carries a smaller project into a relevant readiness question and downloadable route', async ({
  page,
}) => {
  await page.goto('/en/#project');
  await page.getByRole('button', { name: 'Let’s plan your project', exact: false }).click();
  await expect(page).toHaveURL(/#project$/);
  await page.locator('.brief-choice').nth(1).click();
  await page.getByRole('button', { name: 'Next question', exact: true }).click();
  await expect(page.locator('.guided-brief')).toHaveAttribute('data-step', '1');
  await page.locator('.brief-choice').first().click();
  await page.getByRole('button', { name: 'Next question', exact: true }).click();
  await page.locator('.brief-choice').first().click();
  await page.getByRole('button', { name: 'Next question', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'How clearly is the work defined?' }),
  ).toBeVisible();
  await page.getByText('Assess the existing installation', { exact: true }).click();
  await page.getByRole('button', { name: 'Make the connection', exact: true }).click();
  await expect(page.locator('.brief-route')).toContainText('focused installation scope');
  await expect(page.locator('.brief-summary')).toContainText('Assess the existing installation');
  await page.locator('.brief-route summary').click();
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Save your project brief', exact: false }).click();
  expect((await download).suggestedFilename()).toBe('barghara-project-brief.txt');
});

test('admin publishes gallery media and edits the assistant persona', async ({ page, request }) => {
  await page.goto('/admin/');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await page.getByRole('button', { name: 'Media library', exact: false }).click();
  await page.locator('input[type=file]').setInputFiles('public/previews/lighting.webp');
  await expect(page.getByRole('status')).toContainText('Media uploaded');
  await page.getByRole('button', { name: 'Portfolio gallery', exact: true }).click();
  await page
    .getByRole('combobox', { name: 'Image or video', exact: true })
    .selectOption({ label: 'lighting.webp' });
  await page.getByLabel('Persian title', { exact: true }).fill('پروژه آزمایشی');
  await page.getByLabel('English title', { exact: true }).fill('Gallery browser verification');
  await page.getByLabel('Persian image description', { exact: true }).fill('روشنایی');
  await page.getByLabel('English image description', { exact: true }).fill('Lighting');
  await page.getByLabel('Gallery visibility').selectOption('published');
  await page.getByRole('button', { name: 'Save gallery item' }).click();
  await expect(page.getByText('Gallery item saved.', { exact: true })).toBeVisible();
  const published = await (await request.get('/api/portfolio')).json();
  expect(published[0].titleEn).toBe('Gallery browser verification');
  await page.getByRole('button', { name: 'Assistant settings', exact: true }).click();
  await page
    .getByLabel('Assistant persona and tone')
    .fill('You are our precise professional electrical contracting assistant.');
  await page.getByRole('button', { name: 'Save assistant settings' }).click();
  await expect(page.getByText('Assistant settings saved.', { exact: true })).toBeVisible();
  await page.goto('/en/#work');
  await page.getByRole('switch', { name: 'Screen power', exact: true }).click();
  await expect(page.locator('.gallery-caption')).toContainText('Gallery browser verification');
  await expect(page.locator('.concept-chip')).toHaveCount(0);
});
