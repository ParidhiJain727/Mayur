import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import VyapariNav from "@/components/vyapari/VyapariNav";

export default async function VyapariLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession("vyapari");
  if (!session) redirect("/login");
  // Only the vyapari manager and the admin may reach the vyapari area.
  if (session.role !== "vyapari" && session.role !== "admin") redirect("/login");

  return (
    <div className="min-h-screen">
      <VyapariNav
        userName={session.name || session.username}
        isAdmin={session.role === "admin"}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
