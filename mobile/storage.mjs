export async function createStorage(preferences, local, keys) {
  const cache = new Map();
  for (const key of keys) {
    const { value } = await preferences.get({ key });
    const fallback = local.getItem(key);
    if (value !== null) cache.set(key, value);
    else if (fallback !== null) {
      await preferences.set({ key, value: fallback });
      cache.set(key, fallback);
    }
  }
  let pending = Promise.resolve();
  let failure;
  return {
    get(key, fallback) { return cache.get(key) ?? fallback; },
    getItem(key) { return cache.get(key) ?? null; },
    set(key, value) {
      cache.set(key, String(value));
      try { local.setItem(key, String(value)); } catch { /* Preferences remains the durable source. */ }
      pending = pending.then(() => preferences.set({ key, value: String(value) }))
        .catch(error => { failure = error; });
    },
    async flush() { await pending; if (failure) { const error = failure; failure = undefined; throw error; } }
  };
}
