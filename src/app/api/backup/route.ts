import { getSession } from "@/lib/auth";
import { getBackupData } from "@/server/queries";
import { buildReport } from "@/server/backupReport";
import { formatDateIN } from "@/lib/format";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return new Response("Unauthorized", { status: 401 });
  }

  const data = await getBackupData();
  const html = buildReport(data);
  const stamp = formatDateIN(data.generatedAt).replace(/-/g, "-");

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": `attachment; filename="crm-mayur-backup-${stamp}.html"`,
      "Cache-Control": "no-store",
    },
  });
}
