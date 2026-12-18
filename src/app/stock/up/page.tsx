import { getStockSnapshot } from "@/server/stockQueries";
import StockUpView from "@/components/stock/StockUpView";

export const dynamic = "force-dynamic";

export default async function StockUpPage() {
  const snapshot = await getStockSnapshot();
  // Map of box number -> current grams, so the silver form can show the
  // running total the new weight will add to.
  const boxWeights: Record<number, number> = {};
  for (const b of snapshot.silverBoxes) boxWeights[b.boxNumber] = b.weight;

  return <StockUpView boxWeights={boxWeights} />;
}
