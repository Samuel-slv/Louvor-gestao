import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { toIsoDateUTC } from "@/lib/calendar/recurrence";
import {
  SchedulesListClient,
  type ScheduleSummaryRow
} from "./SchedulesListClient";

export default async function AdminSchedulesPage() {
  const auth = await requireStaff("manage_schedules");
  const supabase = await createClient();

  const [servicesRes, groupsRes, settingRes] = await Promise.all([
    supabase
      .from("services")
      .select(
        "id, service_date, starts_at, title, group_id, status, default_hymn_count, notes, worship_groups(name), service_assignments(id), service_hymns(id)"
      )
      .order("service_date", { ascending: true })
      .order("starts_at", { ascending: true }),
    supabase
      .from("worship_groups")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("system_settings")
      .select("value")
      .eq("key", "default_hymn_count")
      .maybeSingle()
  ]);

  const rawDefault = settingRes.data?.value;
  const defaultHymnCount =
    typeof rawDefault === "number" && Number.isFinite(rawDefault)
      ? rawDefault
      : Number(rawDefault ?? 2) || 2;

  const schedules: ScheduleSummaryRow[] = (servicesRes.data ?? []).map((s) => {
    const groupObj = Array.isArray(s.worship_groups)
      ? s.worship_groups[0]
      : s.worship_groups;

    return {
      id: s.id,
      serviceDate: s.service_date,
      startsAt: s.starts_at,
      title: s.title,
      groupId: s.group_id,
      groupName: groupObj?.name ?? null,
      status: s.status as "draft" | "published" | "cancelled",
      defaultHymnCount: s.default_hymn_count,
      assignmentsCount: Array.isArray(s.service_assignments)
        ? s.service_assignments.length
        : 0,
      hymnsCount: Array.isArray(s.service_hymns) ? s.service_hymns.length : 0,
      notes: s.notes
    };
  });

  const now = new Date();
  const todayIso = toIsoDateUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );

  return (
    <SchedulesListClient
      schedules={schedules}
      groups={groupsRes.data ?? []}
      defaultHymnCount={defaultHymnCount}
      canPublish={auth.can("publish_schedules")}
      todayIso={todayIso}
    />
  );
}