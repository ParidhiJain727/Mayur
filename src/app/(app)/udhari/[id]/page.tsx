import { notFound } from "next/navigation";
import { getUdhariProfile } from "@/server/queries";
import UdhariProfileView from "@/components/customers/UdhariProfileView";

export const dynamic = "force-dynamic";

export default async function UdhariProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getUdhariProfile(id);
  if (!profile) notFound();
  return <UdhariProfileView profile={profile} />;
}
