import { redirect } from "next/navigation";
import { getCrmSession } from "@/lib/auth";
import { isStaff } from "@/lib/staffScope";
import NavBar from "@/components/NavBar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getCrmSession();
  if (!session) redirect("/login");

  return (
    <div className="min-h-screen">
      <NavBar
        userName={session.name || session.username}
        isStaff={isStaff(session)}
      />
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    </div>
  );
}
