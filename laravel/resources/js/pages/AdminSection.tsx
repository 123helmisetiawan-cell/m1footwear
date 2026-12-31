import { Head } from "@inertiajs/react";
import { AdminWorkspace } from "@/components/admin/admin-workspace";
import { ApplicationShell } from "../components/application-shell";

export default function AdminSection({ section }: { section: string }) {
  return (
    <ApplicationShell>
      <Head title="Admin M1 Footwear" />
      <AdminWorkspace section={section} />
    </ApplicationShell>
  );
}
