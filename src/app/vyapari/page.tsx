import { listDealerNames } from "@/server/vyapariQueries";
import StockPurchaseForm from "@/components/vyapari/StockPurchaseForm";

export const dynamic = "force-dynamic";

export default async function VyapariPurchasePage() {
  const dealerNames = await listDealerNames();
  return <StockPurchaseForm dealerNames={dealerNames} />;
}
