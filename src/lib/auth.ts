import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";

// Each manager keeps its OWN session cookie so the logins are independent
// across browser tabs: signing in (or out) as one role never touches the others.
export const SESSION_COOKIE = "mayur_session"; // admin / CRM
export const STOCK_COOKIE = "mayur_stock"; // stock manager
export const VYAPARI_COOKIE = "mayur_vyapari"; // vyapari manager
export const GOLD_COOKIE = "mayur_gold"; // gold inventory manager
export const STAFF_COOKIE = "mayur_staff"; // shop employee (today-only CRM access)
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type SessionScope = "admin" | "stock" | "vyapari" | "gold" | "staff";

/** Manager areas: each has its own cookie and falls back to the admin session. */
const MANAGER_COOKIES: Record<Exclude<SessionScope, "admin">, string> = {
  stock: STOCK_COOKIE,
  vyapari: VYAPARI_COOKIE,
  gold: GOLD_COOKIE,
  staff: STAFF_COOKIE,
};

export interface SessionPayload {
  sub: string; // user id
  username: string;
  name: string;
  role: string;
}

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET is missing or too short (set it in .env)");
  }
  return new TextEncoder().encode(secret);
}

/** The cookie a given role's session is stored in. */
export function cookieNameForRole(role: string): string {
  return MANAGER_COOKIES[role as keyof typeof MANAGER_COOKIES] ?? SESSION_COOKIE;
}

function cookieNameForScope(scope?: SessionScope): string {
  return scope ? cookieNameForRole(scope) : SESSION_COOKIE;
}

export async function signSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(getSecret());
}

export async function verifySession(
  token: string | undefined
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return {
      sub: String(payload.sub),
      username: String(payload.username),
      name: String(payload.name ?? ""),
      role: String(payload.role ?? "admin"),
    };
  } catch {
    return null;
  }
}

/**
 * Read the session for a given area (server components / actions). A manager
 * area (stock, vyapari, gold) falls back to the admin session, so an admin can browse into
 * those areas without a separate login. The CRM (admin) area reads only its own
 * cookie, so a stock/vyapari-only login can never reach it.
 */
export async function getSession(
  scope?: SessionScope
): Promise<SessionPayload | null> {
  const store = await cookies();
  if (scope && scope !== "admin") {
    const name = MANAGER_COOKIES[scope];
    const scoped = await verifySession(store.get(name)?.value);
    if (scoped) return scoped;
    // Admin fallback (admins may work inside a manager area).
    return verifySession(store.get(SESSION_COOKIE)?.value);
  }
  return verifySession(store.get(cookieNameForScope(scope))?.value);
}

/**
 * The CRM session for screens and actions that employees may also use: the
 * owner's (admin) session first, otherwise a staff session. Everything that
 * still calls plain `getSession()` stays owner-only, because staff sign in
 * with their own cookie. So a new screen or action is closed to staff unless
 * it opts in by calling this.
 */
export async function getCrmSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const admin = await verifySession(store.get(SESSION_COOKIE)?.value);
  if (admin && admin.role === "admin") return admin;
  const staff = await verifySession(store.get(STAFF_COOKIE)?.value);
  return staff && staff.role === "staff" ? staff : null;
}

/** First valid session among all the cookies — for shared read-only APIs. */
export async function getAnySession(): Promise<SessionPayload | null> {
  const store = await cookies();
  for (const name of [SESSION_COOKIE, ...Object.values(MANAGER_COOKIES)]) {
    const s = await verifySession(store.get(name)?.value);
    if (s) return s;
  }
  return null;
}

/** Set the session cookie for the user's role (login route handler). */
export async function setSessionCookie(
  token: string,
  role: string
): Promise<void> {
  const store = await cookies();
  store.set(cookieNameForRole(role), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

/** Clear only the calling area's session cookie (logout route handler). */
export async function clearSessionCookie(scope?: SessionScope): Promise<void> {
  const store = await cookies();
  store.delete(cookieNameForScope(scope));
}
