import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signSession, setSessionCookie, clearSessionCookie } from "@/lib/auth";
import { clientIp, lockedForSeconds, recordFailure, recordSuccess } from "@/lib/loginThrottle";

// A real hash to compare against when the username does not exist (keeps timing even).
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export async function POST(req: Request) {
  let body: { username?: string; password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const username = (body.username ?? "").trim();
  const password = body.password ?? "";
  if (!username || !password) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const ip = clientIp(req);
  const wait = lockedForSeconds(ip, username);
  if (wait > 0) {
    return NextResponse.json(
      { ok: false, locked: true, retryAfter: wait },
      { status: 429, headers: { "Retry-After": String(wait) } }
    );
  }

  const user = await prisma.user.findUnique({ where: { username } });
  // Compare against a throwaway hash for unknown usernames so timing does not reveal which exist.
  const valid = await bcrypt.compare(
    password,
    user?.password ?? DUMMY_HASH
  );
  if (!user || !valid) {
    recordFailure(ip, username);
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  recordSuccess(ip, username);

  const token = await signSession({
    sub: user.id,
    username: user.username,
    name: user.name ?? user.username,
    role: user.role,
  });
  // Stored in the cookie for this user's role, so signing in here never
  // disturbs a different role signed in on another tab.
  await setSessionCookie(token, user.role);
  // Owner and employee are the same CRM, so only one may be signed in per browser.
  // Otherwise a leftover owner cookie would keep showing the owner view to an employee.
  if (user.role === "staff") await clearSessionCookie("admin");
  if (user.role === "admin") await clearSessionCookie("staff");

  return NextResponse.json({ ok: true, role: user.role });
}
