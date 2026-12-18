import { notFound } from "next/navigation";
import { getDealerDiary } from "@/server/vyapariQueries";
import DealerDiaryView from "@/components/vyapari/DealerDiaryView";

export const dynamic = "force-dynamic";

export default async function DealerDiaryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const dealer = await getDealerDiary(id);
  if (!dealer) notFound();
  return <DealerDiaryView dealer={dealer} />;
}
