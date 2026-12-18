import { nextOldGoldSrNo } from "@/server/inventoryQueries";
import OldGoldFormView from "@/components/gold/OldGoldFormView";

export const dynamic = "force-dynamic";

export default async function OldGoldPage() {
  return <OldGoldFormView suggestedSrNo={await nextOldGoldSrNo()} />;
}
