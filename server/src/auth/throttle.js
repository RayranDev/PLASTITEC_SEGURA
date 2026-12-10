// In-memory login throttle with temporary lockout. Counters reset when the service restarts.
const WINDOW_MS = 15 * 60_000;
const LOCK_MS = 15 * 60_000;
const LIMITS = { pair: 5, user: 20, ip: 30 };
const MAX_ENTRIES = 10_000;
const PRUNE_TO = 9_000;

export function createLoginThrottle({ now }) {
  const entries = new Map();

  const keysFor = (ip, username) => [
    [`ip:${ip}`, LIMITS.ip],
    [`pair:${ip}|${username}`, LIMITS.pair],
    [`user:${username}`, LIMITS.user],
  ];
  const expired = (entry, at) => at - entry.first > WINDOW_MS && at >= entry.lockedUntil;

  function entryFor(key, at) {
    let entry = entries.get(key);
    if (!entry || expired(entry, at)) {
      entry = { count: 0, first: at, lockedUntil: 0, reported: 0 };
      // Re-inserted at the end, so the map stays ordered from oldest to newest window.
      entries.delete(key);
      entries.set(key, entry);
    }
    return entry;
  }

  /** Drops expired entries and then the oldest unlocked ones. Active locks are never evicted. */
  function prune(at) {
    if (entries.size <= MAX_ENTRIES) return;
    for (const [key, entry] of entries) if (expired(entry, at)) entries.delete(key);
    for (const [key, entry] of entries) {
      if (entries.size <= PRUNE_TO) break;
      if (entry.lockedUntil <= at) entries.delete(key);
    }
  }

  /** `announce` is true only for the first request rejected by a given lock, to keep the activity log small. */
  function rejection(entry, at) {
    const announce = entry.reported !== entry.lockedUntil;
    entry.reported = entry.lockedUntil;
    return { allowed: false, announce, retryAfterSeconds: Math.ceil((entry.lockedUntil - at) / 1000) };
  }

  return {
    /** Counts the attempt before the password is checked, so parallel requests cannot slip past the limit. */
    attempt(ip, username) {
      const at = now();
      const keys = keysFor(ip, username);
      // Existing locks are checked first (the address one leads), so a rejected request creates nothing.
      for (const [key] of keys) {
        const entry = entries.get(key);
        if (entry && entry.lockedUntil > at) return rejection(entry, at);
      }

      prune(at);
      let locked = null;
      for (const [key, limit] of keys) {
        const entry = entryFor(key, at);
        entry.count += 1;
        if (entry.count > limit) {
          entry.lockedUntil = at + LOCK_MS;
          locked ??= entry;
        }
      }
      return locked ? rejection(locked, at) : { allowed: true };
    },

    success(ip, username) {
      const [address, pair, user] = keysFor(ip, username).map(([key]) => key);
      entries.delete(pair);
      entries.delete(user);
      const entry = entries.get(address);
      if (entry) entry.count -= 1;
    },

    reset(username) {
      for (const key of entries.keys()) {
        if (key === `user:${username}` || (key.startsWith('pair:') && key.endsWith(`|${username}`))) entries.delete(key);
      }
    },
  };
}
