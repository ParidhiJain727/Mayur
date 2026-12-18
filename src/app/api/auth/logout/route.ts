import { NextResponse } from "next/server";
import { clearSessionCookie, type SessionScope } from "@/lib/auth";

export async function POST(req: Request) {
  // Clear only the calling area's cookie, so logging out of one manager leaves
  // the others signed in on their own tabs.
  let scope: SessionScope | undefined;
  try {
    const body = await req.json();
    if (["stock", "vyapari", "gold", "admin", "staff"].includes(body?.scope)) {
      scope = body.scope;
    }
  } catch {
    // no body — clears the admin (default) cookie
  }
  await clearSessionCookie(scope);
  return NextResponse.json({ ok: true });
}
