import { test, expect } from '@playwright/test';
test('past events are separate from upcoming events and can be browsed by event year', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-02-01T00:00:00Z') });
  await page.goto('/');
  await expect(page.locator('#overview-events .schedule-row').first()).toBeVisible();
  await expect(page.locator('#overview-events .past')).toHaveCount(0);
  await expect(page.locator('#archive-year-label')).toBeHidden();
  await page.locator('[data-period="archive"]').click();
  await expect(page.locator('#archive-year')).toHaveValue('2027');
  const dates = () => page.locator('#overview-events .schedule-date>strong').allTextContents();
  expect((await dates()).length).toBeGreaterThan(0);
  expect((await dates()).every(d => d.startsWith('2027'))).toBe(true);
  await expect(page.locator('#overview-events .schedule-row:not(.past)')).toHaveCount(0);
  await page.selectOption('#archive-year', '2026');
  expect((await dates()).length).toBeGreaterThan(0);
  expect((await dates()).every(d => d.startsWith('2026'))).toBe(true);
  await page.locator('[data-lang="en"]').click();
  await expect(page.locator('[data-period="archive"]')).toHaveText('Past dates');
  await expect(page.locator('#archive-year')).toHaveValue('2026');
  await page.locator('[data-period="upcoming"]').click();
  await expect(page.locator('#overview-events .past')).toHaveCount(0);
  await expect(page.locator('#archive-year-label')).toBeHidden();
});
test('mobile app preview saves venues, survives reload, navigates workshops and changes language', async ({ page }) => {
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#research-title')).toHaveText('관심 학회');
  await page.locator('[data-open-venues]').click();
  await page.locator('#venue-picker-search').fill('ICLR');
  const star = page.locator('[data-personal-star]').first();
  const id = await star.getAttribute('data-personal-star');
  await star.click();
  await page.locator('[data-close-venues]').last().click();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('paper-season-stars')))).toContain(id);
  await page.reload();
  await expect(page.locator('#research-title')).toBeVisible();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('paper-season-stars')))).toContain(id);
  await page.locator('#app-settings summary').click();
  await expect(page.locator('[data-reminder-toggle]')).toBeDisabled();
  await expect(page.locator('.mobile-status')).toContainText('웹 미리보기');
  await page.screenshot({ path: '.mobile-test/settings.png' });
  await page.locator('[data-lang="en"]').click();
  await expect(page.locator('#research-title')).toHaveText('Saved conferences');
  await expect(page.locator('#app-settings summary')).toHaveText('App settings · Reminders');
  await page.goto('/workshops.html');
  await expect(page.locator('#research-title')).toHaveText('Saved workshops');
  expect(errors).toEqual([]);
});
test('bundled app starts without any external network and fits phone widths', async ({ page }) => {
  const external = [];
  await page.route('**/*', route => {
    if (new URL(route.request().url()).hostname !== '127.0.0.1') { external.push(route.request().url()); return route.abort(); }
    return route.continue();
  });
  for (const width of [360,390,768]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/');
    await expect(page.locator('#overview-events > *').first()).toBeVisible();
    await expect(page.locator('#app-settings')).toBeAttached();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  }
  expect(external).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('#overview-events > *').first()).toBeVisible();
  await page.screenshot({ path: '.mobile-test/home.png' });
});
