import { listDealerNames } from "@/server/vyapariQueries";
import VyapariPaymentForm from "@/components/vyapari/VyapariPaymentForm";

export const dynamic = "force-dynamic";

export default async function VyapariPaymentPage() {
  const dealerNames = await listDealerNames();
  return <VyapariPaymentForm dealerNames={dealerNames} />;
}
