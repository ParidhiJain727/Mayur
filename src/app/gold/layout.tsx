import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import GoldNav from "@/components/gold/GoldNav";

export default async function GoldLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession("gold");
  if (!session) redirect("/login");
  // Only the gold inventory manager and the admin may reach this area.
  if (session.role !== "gold" && session.role !== "admin") redirect("/login");

  return (
    <div className="min-h-screen">
      <GoldNav userName={session.name || session.username} isAdmin={session.role === "admin"} />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
