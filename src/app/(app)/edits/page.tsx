import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import EditLogList from "@/components/edit/EditLogList";

export const dynamic = "force-dynamic";

/** Owner-only: every correction made to recorded data, newest first. */
export default async function EditLogPage() {
  // getSession() reads only the owner's cookie, so an employee can never load this.
  const session = await getSession();
  if (!session || session.role !== "admin") redirect("/");

  const rows = await prisma.editLog.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
  return (
    <EditLogList
      rows={rows.map((r) => ({
        id: r.id,
        entity: r.entity,
        label: r.label,
        changes: (Array.isArray(r.changes) ? r.changes : []) as { field: string; from: string; to: string }[],
        editedBy: r.editedBy,
        createdAt: r.createdAt.toISOString(),
      }))}
    />
  );
}
