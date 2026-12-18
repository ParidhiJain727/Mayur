import { notFound } from "next/navigation";
import { getCollateralDetail } from "@/server/queries";
import CollateralView from "@/components/collateral/CollateralView";

export const dynamic = "force-dynamic";

export default async function CollateralPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getCollateralDetail(id);
  if (!detail) notFound();
  return <CollateralView detail={detail} />;
}
