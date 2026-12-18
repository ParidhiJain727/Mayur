/**
 * Brute-force protection for the sign-in form.
 *
 * Failed attempts are counted per network address and per username inside a
 * sliding window. Past the limit the sign-in is refused for the rest of the
 * lock time, even when the right password is typed. A successful sign-in
 * clears that address's and username's counters.
 *
 * The counters live in memory: they reset when the app restarts, which is
 * fine for one shop server. The address limit is the tight one; the username
 * limit is loose on purpose so a stranger cannot lock the owner out.
 */

const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_PER_IP = 8;
const MAX_PER_USER = 25;

type Entry = { fails: number[]; lockedUntil: number };

const byIp = new Map<string, Entry>();
const byUser = new Map<string, Entry>();

function entry(map: Map<string, Entry>, key: string): Entry {
  let e = map.get(key);
  if (!e) {
    e = { fails: [], lockedUntil: 0 };
    map.set(key, e);
  }
  return e;
}

/** Seconds left on a lock for this address or username, or 0 if sign-in is allowed. */
export function lockedForSeconds(ip: string, username: string): number {
  const now = Date.now();
  const until = Math.max(
    byIp.get(ip)?.lockedUntil ?? 0,
    byUser.get(username.toLowerCase())?.lockedUntil ?? 0
  );
  return until > now ? Math.ceil((until - now) / 1000) : 0;
}

function record(map: Map<string, Entry>, key: string, max: number) {
  const now = Date.now();
  const e = entry(map, key);
  e.fails = e.fails.filter((t) => now - t < WINDOW_MS);
  e.fails.push(now);
  if (e.fails.length >= max) {
    e.lockedUntil = now + LOCK_MS;
    e.fails = [];
  }
}

export function recordFailure(ip: string, username: string) {
  record(byIp, ip, MAX_PER_IP);
  record(byUser, username.toLowerCase(), MAX_PER_USER);
  // Keep memory bounded if someone sprays many addresses or names.
  if (byIp.size > 5000) byIp.clear();
  if (byUser.size > 5000) byUser.clear();
}

export function recordSuccess(ip: string, username: string) {
  byIp.delete(ip);
  byUser.delete(username.toLowerCase());
}

/** Best-effort client address. Behind the Cloudflare tunnel this is the real visitor. */
export function clientIp(req: Request): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "local"
  );
}
