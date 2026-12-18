import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import StockNav from "@/components/stock/StockNav";

export default async function StockLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession("stock");
  if (!session) redirect("/login");
  // Only the stock manager and the admin may reach the stock area.
  if (session.role !== "stock" && session.role !== "admin") redirect("/login");

  return (
    <div className="min-h-screen">
      <StockNav
        userName={session.name || session.username}
        isAdmin={session.role === "admin"}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
