import { listDealers } from "@/server/vyapariQueries";
import DiaryView from "@/components/vyapari/DiaryView";

export const dynamic = "force-dynamic";

export default async function VyapariDiaryPage() {
  const dealers = await listDealers();
  return <DiaryView dealers={dealers} />;
}
