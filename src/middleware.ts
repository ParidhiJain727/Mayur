import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  SESSION_COOKIE,
  STOCK_COOKIE,
  VYAPARI_COOKIE,
  GOLD_COOKIE,
  STAFF_COOKIE,
  verifySession,
  type SessionPayload,
} from "@/lib/auth";

// The only CRM pages an employee (staff login) may open: their home (customer
// search), one customer's read-only hisaab, and the purchase-proof capture.
// Everything else in the admin area is owner-only.
const STAFF_PATHS = ["/", "/hisaab", "/proof"];
function isStaffPath(pathname: string): boolean {
  return STAFF_PATHS.some((p) =>
    p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(p + "/")
  );
}

// Which area a path belongs to — decides which session cookie applies.
type Scope = "admin" | "stock" | "vyapari" | "gold" | "any";
function scopeForPath(pathname: string): Scope {
  if (pathname === "/stock" || pathname.startsWith("/stock/")) return "stock";
  if (pathname === "/vyapari" || pathname.startsWith("/vyapari/")) return "vyapari";
  if (pathname === "/gold" || pathname.startsWith("/gold/")) return "gold";
  if (pathname.startsWith("/api/")) return "any";
  return "admin";
}

async function sessionForScope(
  req: NextRequest,
  scope: Scope
): Promise<SessionPayload | null> {
  const get = (n: string) => req.cookies.get(n)?.value;
  if (scope === "stock") {
    return (
      (await verifySession(get(STOCK_COOKIE))) ??
      (await verifySession(get(SESSION_COOKIE)))
    );
  }
  if (scope === "vyapari") {
    return (
      (await verifySession(get(VYAPARI_COOKIE))) ??
      (await verifySession(get(SESSION_COOKIE)))
    );
  }
  if (scope === "gold") {
    return (
      (await verifySession(get(GOLD_COOKIE))) ??
      (await verifySession(get(SESSION_COOKIE)))
    );
  }
  if (scope === "any") {
    for (const n of [SESSION_COOKIE, STOCK_COOKIE, VYAPARI_COOKIE, GOLD_COOKIE, STAFF_COOKIE]) {
      const s = await verifySession(get(n));
      if (s) return s;
    }
    return null;
  }
  // admin / CRM: only the admin cookie counts, so a stock/vyapari-only login
  // can never reach the CRM.
  const admin = await verifySession(get(SESSION_COOKIE));
  return admin && admin.role === "admin" ? admin : null;
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // The login page and every auth endpoint stay open: a fresh tab must be able
  // to reach /login to add another session, and any tab may hit logout to clear
  // its own cookie.
  if (pathname === "/login" || pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  const scope = scopeForPath(pathname);
  const session = await sessionForScope(req, scope);

  // An employee has no admin session: let them into the few staff pages and
  // send them back to the dashboard from anywhere else in the CRM.
  if (!session && scope === "admin") {
    const staff = await verifySession(req.cookies.get(STAFF_COOKIE)?.value);
    if (staff && staff.role === "staff") {
      if (isStaffPath(pathname)) return NextResponse.next();
      return NextResponse.redirect(new URL("/", req.url));
    }
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ ok: false }, { status: 401 });
    }
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  // Protect everything except Next internals and static assets.
  // manifest + service worker must load before sign-in, or the app cannot be installed.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
