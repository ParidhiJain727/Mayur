import { notFound } from "next/navigation";
import { getGoldCategory } from "@/lib/inventory";
import { getGoldTally } from "@/server/inventoryQueries";
import TallyTableView from "@/components/gold/TallyTableView";

export const dynamic = "force-dynamic";

export default async function GoldTallyPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const cat = getGoldCategory(category);
  if (!cat) notFound();
  const tally = await getGoldTally(cat.key);
  if (!tally) notFound();
  return <TallyTableView category={cat} tally={tally} />;
}
