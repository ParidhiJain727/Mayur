import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE,
  STOCK_COOKIE,
  VYAPARI_COOKIE,
  GOLD_COOKIE,
  STAFF_COOKIE,
  verifySession,
} from "@/lib/auth";

/**
 * Reports which of the area sessions are currently active for this
 * browser (by reading each cookie), so the login page can offer quick links
 * into areas you're already signed into and let you add another.
 */
export async function GET() {
  const store = await cookies();
  const read = async (name: string) => {
    const s = await verifySession(store.get(name)?.value);
    return s ? s.name || s.username : null;
  };
  const [admin, stock, vyapari, gold, staff] = await Promise.all([
    read(SESSION_COOKIE),
    read(STOCK_COOKIE),
    read(VYAPARI_COOKIE),
    read(GOLD_COOKIE),
    read(STAFF_COOKIE),
  ]);
  return NextResponse.json({ admin, stock, vyapari, gold, staff });
}
