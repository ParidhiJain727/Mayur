import { getFinancierPage } from "@/server/financierQueries";
import FinancierView from "@/components/financier/FinancierView";

export const dynamic = "force-dynamic";

export default async function FinancierPage() {
  return <FinancierView data={await getFinancierPage()} />;
}
