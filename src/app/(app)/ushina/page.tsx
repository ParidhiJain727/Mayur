import { listUshina } from "@/server/queries";
import UshinaView from "@/components/ushina/UshinaView";

export const dynamic = "force-dynamic";

export default async function UshinaPage() {
  const data = await listUshina();
  return <UshinaView data={data} />;
}
