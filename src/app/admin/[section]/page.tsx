import { notFound } from "next/navigation";
import { AdminWorkspace } from "@/components/admin/admin-workspace";

const SECTIONS = [
  "inventory",
  "orders",
  "vouchers",
  "customers",
  "reviews",
  "returns",
  "support",
  "cms",
  "staff",
  "settings",
  "audit",
  "reports",
] as const;

export default async function AdminSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!SECTIONS.includes(section as (typeof SECTIONS)[number])) notFound();
  return <AdminWorkspace section={section} />;
}
