import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { toIsoDateUTC } from "@/lib/calendar/recurrence";
import {
  CalendarClient,
  type RecurrenceRuleRow,
  type CalendarExceptionRow,
  type ServiceCalendarRow
} from "./CalendarClient";

export default async function AdminCalendarPage() {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const [rulesRes, exceptionsRes, servicesRes, groupsRes, settingRes] =
    await Promise.all([
      supabase
        .from("service_recurrence_rules")
        .select(
          "id, title, day_of_week, nth_weekday, starts_at, default_group_id, default_hymn_count, active, valid_from, valid_until, notes, worship_groups(name)"
        )
        .order("day_of_week", { ascending: true })
        .order("starts_at", { ascending: true }),
      supabase
        .from("calendar_exceptions")
        .select(
          "id, recurrence_rule_id, exception_date, starts_at, exception_type, title, reason, notes, service_recurrence_rules(title)"
        )
        .order("exception_date", { ascending: false }),
      supabase
        .from("services")
        .select(
          "id, service_date, starts_at, title, group_id, status, default_hymn_count, notes, worship_groups(name)"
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

  const rules: RecurrenceRuleRow[] = (rulesRes.data ?? []).map((r) => {
    const groupObj = Array.isArray(r.worship_groups)
      ? r.worship_groups[0]
      : r.worship_groups;

    return {
      id: r.id,
      title: r.title,
      dayOfWeek: r.day_of_week,
      nthWeekday: r.nth_weekday,
      startsAt: r.starts_at,
      defaultGroupId: r.default_group_id,
      defaultGroupName: groupObj?.name ?? null,
      defaultHymnCount: r.default_hymn_count,
      active: r.active,
      validFrom: r.valid_from,
      validUntil: r.valid_until,
      notes: r.notes
    };
  });

  const exceptions: CalendarExceptionRow[] = (exceptionsRes.data ?? []).map((ex) => {
    const ruleObj = Array.isArray(ex.service_recurrence_rules)
      ? ex.service_recurrence_rules[0]
      : ex.service_recurrence_rules;

    return {
      id: ex.id,
      recurrenceRuleId: ex.recurrence_rule_id,
      recurrenceRuleTitle: ruleObj?.title ?? null,
      exceptionDate: ex.exception_date,
      startsAt: ex.starts_at,
      exceptionType: ex.exception_type as "skip" | "special_service" | "reschedule",
      title: ex.title,
      reason: ex.reason,
      notes: ex.notes
    };
  });

  const services: ServiceCalendarRow[] = (servicesRes.data ?? []).map((s) => {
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
      notes: s.notes
    };
  });

  const now = new Date();
  const todayIso = toIsoDateUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );
  const endOfMonthIso = toIsoDateUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 0))
  );

  return (
    <CalendarClient
      rules={rules}
      exceptions={exceptions}
      services={services}
      groups={groupsRes.data ?? []}
      defaultHymnCount={defaultHymnCount}
      todayIso={todayIso}
      defaultRangeStart={todayIso}
      defaultRangeEnd={endOfMonthIso}
    />
  );
}