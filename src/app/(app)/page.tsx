import { getDashboardData } from "@/server/queries";
import { getCrmSession } from "@/lib/auth";
import { isStaff } from "@/lib/staffScope";
import { getLastAutoBackupTime } from "@/server/autoBackup";
import DashboardView from "@/components/dashboard/DashboardView";
import StaffLookup from "@/components/dashboard/StaffLookup";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getCrmSession();

  // Employees never load the business dashboard: their home is just the
  // customer search that opens a read-only hisaab.
  if (isStaff(session)) return <StaffLookup />;

  const [data, lastAutoBackupAt] = await Promise.all([
    getDashboardData(),
    getLastAutoBackupTime(),
  ]);
  return (
    <DashboardView
      data={data}
      userName={session?.name || session?.username || ""}
      lastAutoBackupAt={lastAutoBackupAt?.toISOString() ?? null}
    />
  );
}
