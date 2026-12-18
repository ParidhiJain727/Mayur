import { getStockSnapshot } from "@/server/stockQueries";
import SalesView from "@/components/stock/SalesView";

export const dynamic = "force-dynamic";

export default async function SalesPage() {
  const snapshot = await getStockSnapshot();
  // Only in-stock items are sellable — pass the live gold types and silver boxes.
  const goldStock = snapshot.gold.map((g) => ({ type: g.type, quantity: g.quantity }));
  const silverStock = snapshot.silverBoxes.map((s) => ({
    boxNumber: s.boxNumber,
    weight: s.weight,
  }));

  return <SalesView goldStock={goldStock} silverStock={silverStock} />;
}
