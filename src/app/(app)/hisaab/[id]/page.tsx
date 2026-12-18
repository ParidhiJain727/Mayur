import { notFound } from "next/navigation";
import { getHisaab } from "@/server/hisaabQueries";
import HisaabView from "@/components/hisaab/HisaabView";

export const dynamic = "force-dynamic";

export default async function HisaabPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const hisaab = await getHisaab(id);
  if (!hisaab) notFound();
  return <HisaabView hisaab={hisaab} />;
}
