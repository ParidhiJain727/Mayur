import { notFound } from "next/navigation";
import { getCustomerProfile } from "@/server/queries";
import ProfileView from "@/components/customers/ProfileView";

export const dynamic = "force-dynamic";

export default async function CustomerProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const profile = await getCustomerProfile(id);
  if (!profile) notFound();
  return <ProfileView profile={profile} />;
}
