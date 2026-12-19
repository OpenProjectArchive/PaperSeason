import test from 'node:test';
import assert from 'node:assert/strict';
import { planReminders, replaceReminders } from './reminders.mjs';
const now = Date.parse('2027-01-01T00:00:00Z');
const venue = { id: 'a', name: 'Conference', year: 2027, reminderEvents: [
  { id: 'paper', label: 'Paper', at: '2027-01-10T23:59:00-12:00' },
  { id: 'date', on: '2027-01-08' }, { id: 'month', month: '2027-01' },
  { id: 'invalid', at: 'invalid' }, { id: 'no-zone', at: '2027-01-10T12:00:00' },
  { id: 'past', at: '2026-12-01T00:00:00Z' }
] };
test('AoE instant is preserved, date-only and unpublished clocks are excluded', () => {
  const result = planReminders([venue], ['a'], { now, days: 1 });
  assert.equal(result.length, 1);
  assert.equal(result[0].isExactNotification, false);
  assert.equal(result[0].schedule.at.toISOString(), '2027-01-10T11:59:00.000Z');
  assert.equal(planReminders([venue], [], { now }).length, 0);
});
test('nearest 60 reminders respect iOS queue capacity and retain stable unique IDs', () => {
  const events = Array.from({ length: 80 }, (_,i) => ({ id: String(i), at: new Date(now + (i+2)*86400000).toISOString() }));
  const data = [{ ...venue, reminderEvents: events }];
  const first = planReminders(data, ['a'], { now });
  assert.equal(first.length, 60);
  assert.equal(new Set(first.map(n => n.id)).size, 60);
  assert.deepEqual(planReminders([{ ...data[0], reminderEvents: [...events].reverse() }], ['a'], { now }), first);
  assert.ok(first.every(n => n.id > 0 && n.id <= 2147483646));
});
test('rescheduling cancels only owned notifications; removing all venues clears the queue', async () => {
  const calls = [];
  const plugin = { getPending: async () => ({ notifications: [{ id: 1, extra: { owner: 'paperseason' } }, { id: 2 }] }),
    cancel: async n => calls.push(['cancel', n]), schedule: async n => calls.push(['schedule', n]) };
  await replaceReminders(plugin, []);
  assert.deepEqual(calls, [['cancel', { notifications: [{ id: 1 }] }]]);
});
test('schedule errors propagate so the UI cannot report a successful reservation', async () => {
  const plugin = { getPending: async () => ({ notifications: [] }), schedule: async () => { throw Error('denied'); } };
  await assert.rejects(replaceReminders(plugin, planReminders([venue], ['a'], { now })), /denied/);
});
