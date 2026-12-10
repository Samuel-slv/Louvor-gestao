import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { toIsoDateUTC } from "@/lib/calendar/recurrence";
import {
  CancelamentosClient,
  type ServiceSummaryItem
} from "./CancelamentosClient";

export default async function CancelamentosPage() {
  const auth = await requireStaff("manage_cancellations");
  const supabase = await createClient();

  const now = new Date();
  const todayIso = toIsoDateUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );

  const [activeRes, cancelledRes] = await Promise.all([
    supabase
      .from("services")
      .select(
        "id, service_date, starts_at, title, status, cancellation_reason, worship_groups(name), service_assignments(id, status), service_hymns(id)"
      )
      .neq("status", "cancelled")
      .gte("service_date", todayIso)
      .order("service_date", { ascending: true })
      .order("starts_at", { ascending: true }),
    supabase
      .from("services")
      .select(
        "id, service_date, starts_at, title, status, cancellation_reason, worship_groups(name), service_assignments(id, status), service_hymns(id)"
      )
      .eq("status", "cancelled")
      .order("service_date", { ascending: false })
      .limit(60)
  ]);

  function mapRow(s: Record<string, unknown>): ServiceSummaryItem {
    const grpRaw = s.worship_groups;
    const grpObj = Array.isArray(grpRaw)
      ? (grpRaw[0] as { name?: string } | undefined)
      : (grpRaw as { name?: string } | null);

    const assigns = Array.isArray(s.service_assignments)
      ? (s.service_assignments as Array<{ status?: string }>)
      : [];
    const activeAssigns = assigns.filter((a) => a.status !== "substituted");

    const hymns = Array.isArray(s.service_hymns) ? s.service_hymns : [];

    return {
      id: String(s.id),
      serviceDate: String(s.service_date),
      startsAt: s.starts_at ? String(s.starts_at) : null,
      title: String(s.title),
      groupName: grpObj?.name ?? null,
      status: s.status as "draft" | "published" | "cancelled",
      cancellationReason: s.cancellation_reason
        ? String(s.cancellation_reason)
        : null,
      assignedCount: activeAssigns.length,
      hymnCount: hymns.length
    };
  }

  const activeServices = (activeRes.data ?? []).map((r) =>
    mapRow(r as Record<string, unknown>)
  );
  const cancelledServices = (cancelledRes.data ?? []).map((r) =>
    mapRow(r as Record<string, unknown>)
  );

  return (
    <CancelamentosClient
      activeServices={activeServices}
      cancelledServices={cancelledServices}
      canPublish={auth.can("publish_schedules")}
    />
  );
}