import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { AdminShell } from "./AdminShell";

export default async function AdminLayout({
  children
}: {
  children: React.ReactNode;
}) {
  await requireStaff();
  const supabase = await createClient();

  const [userRes, settingsRes] = await Promise.all([
    supabase.auth.getUser(),
    supabase.from("system_settings").select("*").limit(1)
  ]);

  const settingsRow =
    (settingsRes.data?.[0] as Record<string, unknown> | undefined) ?? {};
  const ministryName = String(
    settingsRow.ministry_name ??
      settingsRow.church_name ??
      "Ministério de Louvor"
  );

  const userEmail = userRes.data.user?.email ?? "";

  return (
    <AdminShell ministryName={ministryName} userEmail={userEmail}>
      {children}
    </AdminShell>
  );
}