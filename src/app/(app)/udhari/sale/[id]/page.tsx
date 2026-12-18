import { notFound } from "next/navigation";
import { getUdhariSaleDetail } from "@/server/queries";
import UdhariSaleView from "@/components/udhari/UdhariSaleView";

export const dynamic = "force-dynamic";

export default async function UdhariSalePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getUdhariSaleDetail(id);
  if (!detail) notFound();
  return <UdhariSaleView detail={detail} />;
}
