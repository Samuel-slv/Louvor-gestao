import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { GenerateSchedulesClient } from "./GenerateSchedulesClient";

// Gerar 6 meses grava muitos cultos de uma vez: dá mais tempo ao servidor da Vercel.
export const maxDuration = 60;

export default async function GenerateSchedulesPage() {
  const auth = await requireStaff("manage_schedules");
  const supabase = await createClient();

  const [groupsRes, rulesCountRes, settingsRes] = await Promise.all([
    supabase
      .from("worship_groups")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("service_recurrence_rules")
      .select("*", { count: "exact", head: true })
      .eq("active", true),
    supabase
      .from("system_settings")
      .select("key, value")
      .in("key", ["allow_cross_group_loan", "prevent_time_conflicts"])
  ]);

  const settingsMap = new Map<string, unknown>();
  for (const row of settingsRes.data ?? []) {
    settingsMap.set(row.key, row.value);
  }

  const defaultAllowLoan = settingsMap.get("allow_cross_group_loan") !== false;
  const defaultPreventConflicts = settingsMap.get("prevent_time_conflicts") !== false;

  const now = new Date();
  const initialMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    "0"
  )}`;

  return (
    <GenerateSchedulesClient
      groups={groupsRes.data ?? []}
      rulesCount={rulesCountRes.count ?? 0}
      defaultAllowLoan={defaultAllowLoan}
      defaultPreventConflicts={defaultPreventConflicts}
      canPublish={auth.can("publish_schedules")}
      initialMonth={initialMonth}
    />
  );
}