import { test, expect } from '@playwright/test';

test('native bridge requests permission on opt-in, schedules and clears reminders, shares calendar', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-20T00:00:00Z') });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const values = { 'paper-season-stars': '["acl27"]', 'paper-season-language': 'ko' };
    const state = window.nativeMock = { permission: 'denied', pending: [], calls: [] };
    const methods = {
      Preferences: ['get','set'], App: ['minimizeApp'], Browser: ['open'],
      LocalNotifications: ['getPending','cancel','schedule','requestPermissions','checkPermissions'],
      Filesystem: ['writeFile'], Share: ['share']
    };
    window.androidBridge = {};
    window.Capacitor = {
      PluginHeaders: Object.entries(methods).map(([name, list]) => ({ name, methods: [
        ...list.map(name => ({ name, rtype: 'promise' })), { name: 'addListener', rtype: 'callback' }, { name: 'removeListener', rtype: 'promise' }
      ] })),
      nativeCallback: () => 'listener-id',
      nativePromise: async (plugin, method, options) => {
        state.calls.push({ plugin, method, options });
        if (plugin === 'Preferences') {
          if (method === 'get') return { value: values[options.key] ?? null };
          values[options.key] = options.value; return {};
        }
        if (plugin === 'LocalNotifications') {
          if (method.endsWith('Permissions')) return { display: state.permission };
          if (method === 'getPending') return { notifications: state.pending };
          if (method === 'cancel') { state.pending = state.pending.filter(n => !options.notifications.some(o => o.id === n.id)); return {}; }
          if (method === 'schedule') { state.pending.push(...options.notifications); return {}; }
        }
        if (plugin === 'Filesystem') return { uri: 'file:///cache/event.ics' };
        return {};
      }
    };
  });
  await page.goto('/');
  await expect(page.locator('#app-settings')).toBeAttached();
  expect(await page.evaluate(() => nativeMock.calls.filter(c => c.method === 'requestPermissions').length)).toBe(0);
  await page.locator('#app-settings summary').click();
  await page.locator('[data-reminder-toggle]').click();
  await expect(page.locator('.mobile-status')).toContainText('알림 권한이 필요');
  expect(await page.evaluate(() => nativeMock.pending.length)).toBe(0);
  await page.evaluate(() => { nativeMock.permission = 'granted'; });
  await page.locator('[data-reminder-toggle]').click();
  await expect(page.locator('[data-reminder-toggle]')).toHaveText('알림 끄기');
  await expect.poll(() => page.evaluate(() => nativeMock.pending.length)).toBeGreaterThan(0);
  await page.selectOption('#reminder-days', '7');
  await expect.poll(() => page.evaluate(() => nativeMock.pending.every(n => n.body.includes('7일 전')))).toBe(true);
  await page.locator('#export-calendar').click();
  await expect.poll(() => page.evaluate(() => nativeMock.calls.filter(c => c.plugin === 'Share').length)).toBe(1);
  expect(await page.evaluate(() => nativeMock.calls.find(c => c.plugin === 'Filesystem').options.data)).toContain('BEGIN:VCALENDAR');
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('paper-season:star', { detail: 'acl27' })));
  await expect.poll(() => page.evaluate(() => nativeMock.pending.length)).toBe(0);
  await page.locator('[data-reminder-toggle]').click();
  await expect(page.locator('[data-reminder-toggle]')).toHaveText('마감 알림 켜기');
  expect(errors).toEqual([]);
});
