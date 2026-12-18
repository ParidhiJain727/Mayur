import { notFound } from "next/navigation";
import { getGoldCategory } from "@/lib/inventory";
import { getGoldCategoryItems } from "@/server/inventoryQueries";
import ItemTableView from "@/components/gold/ItemTableView";

export const dynamic = "force-dynamic";

export default async function GoldCategoryPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const cat = getGoldCategory(category);
  if (!cat) notFound();
  const items = await getGoldCategoryItems(cat.key);
  return <ItemTableView category={cat} items={items} />;
}
