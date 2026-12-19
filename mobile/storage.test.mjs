import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorage } from './storage.mjs';
const local = values => ({ getItem: k => values[k] ?? null, setItem: (k,v) => { values[k] = v; } });
test('native saved venues win over stale web storage after a WebView reset', async () => {
  const values = { stars: '["native"]' };
  const prefs = { get: async ({key}) => ({ value: values[key] ?? null }), set: async ({key,value}) => { values[key] = value; } };
  const store = await createStorage(prefs, local({ stars: '["stale"]' }), ['stars']);
  assert.equal(store.getItem('stars'), '["native"]');
  store.set('stars', '[]'); store.set('stars', '["new"]'); await store.flush();
  const reopened = await createStorage(prefs, local({}), ['stars']);
  assert.equal(reopened.get('stars'), '["new"]');
});
test('first native launch migrates existing selections without overwriting them', async () => {
  const values = {};
  const prefs = { get: async ({key}) => ({ value: values[key] ?? null }), set: async ({key,value}) => { values[key] = value; } };
  const store = await createStorage(prefs, local({ stars: '["a"]' }), ['stars']);
  assert.equal(store.getItem('stars'), '["a"]');
  assert.equal(values.stars, '["a"]');
});
test('failed hydration fails visibly instead of silently replacing durable selections', async () => {
  await assert.rejects(createStorage({ get: async () => { throw Error('unavailable'); } }, local({}), ['stars']), /unavailable/);
});
test('failed writes are reported and do not block a later retry', async () => {
  let fail = true;
  const prefs = { get: async () => ({ value: null }), set: async () => { if (fail) throw Error('full'); } };
  const store = await createStorage(prefs, local({}), ['stars']);
  store.set('stars', '[]'); await assert.rejects(store.flush(), /full/);
  fail = false; store.set('stars', '["a"]'); await store.flush();
});
