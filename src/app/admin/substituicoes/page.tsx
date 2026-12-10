import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { toIsoDateUTC } from "@/lib/calendar/recurrence";
import {
  SubstitutionsClient,
  type UpcomingServiceOption,
  type TeamMemberOption,
  type UnavailabilityRow,
  type SubstitutionHistoryRow
} from "./SubstitutionsClient";

export default async function SubstitutionsPage({
  searchParams
}: {
  searchParams: Promise<{ serviceId?: string; assignmentId?: string }>;
}) {
  const auth = await requireStaff("manage_substitutions");
  const params = await searchParams;
  const supabase = await createClient();

  const now = new Date();
  const todayIso = toIsoDateUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );

  const [servicesRes, membersRes, memberFuncsRes, functionsRes, unavailRes, historyRes] =
    await Promise.all([
      supabase
        .from("services")
        .select(
          "id, service_date, starts_at, title, status, service_assignments(id, member_id, function_id, is_substitute, status, assignment_label, members!service_assignments_member_id_fkey(full_name), functions(name))"
        )
        .neq("status", "cancelled")
        .gte("service_date", todayIso)
        .order("service_date", { ascending: true })
        .order("starts_at", { ascending: true }),
      supabase
        .from("members")
        .select("id, full_name")
        .eq("active", true)
        .order("full_name", { ascending: true }),
      supabase
        .from("member_functions")
        .select("member_id, function_id, functions(name)"),
      supabase
        .from("functions")
        .select("id, name")
        .eq("active", true)
        .order("name", { ascending: true }),
      supabase
        .from("member_unavailabilities")
        .select(
          "id, member_id, unavailability_type, start_date, end_date, reason, members(full_name)"
        )
        .gte("end_date", todayIso)
        .order("start_date", { ascending: true }),
      supabase
        .from("substitutions")
        .select(
          "id, service_id, reason, created_at, services(service_date, starts_at, title), absent:members!substitutions_absent_member_id_fkey(full_name), substitute:members!substitutions_substitute_member_id_fkey(full_name), functions(name)"
        )
        .order("created_at", { ascending: false })
        .limit(50)
    ]);

  const services: UpcomingServiceOption[] = (servicesRes.data ?? []).map((s) => {
    const rawAssignments = Array.isArray(s.service_assignments)
      ? s.service_assignments
      : [];

    const confirmedSlots = rawAssignments
      .filter((a) => a.status === "confirmed" && a.member_id)
      .map((a) => {
        const mObj = Array.isArray(a.members) ? a.members[0] : a.members;
        const fObj = Array.isArray(a.functions) ? a.functions[0] : a.functions;
        return {
          assignmentId: a.id,
          memberId: a.member_id,
          memberName: mObj?.full_name ?? a.assignment_label ?? "Integrante",
          functionId: a.function_id,
          functionName: fObj?.name ?? null,
          isSubstitute: Boolean(a.is_substitute)
        };
      });

    return {
      id: s.id,
      serviceDate: s.service_date,
      startsAt: s.starts_at,
      title: s.title,
      status: s.status as "draft" | "published" | "cancelled",
      assignments: confirmedSlots
    };
  });

  const funcsByMember = new Map<string, { ids: string[]; names: string[] }>();
  for (const mf of memberFuncsRes.data ?? []) {
    const fObj = Array.isArray(mf.functions) ? mf.functions[0] : mf.functions;
    const entry = funcsByMember.get(mf.member_id) ?? { ids: [], names: [] };
    entry.ids.push(mf.function_id);
    if (fObj?.name) entry.names.push(fObj.name);
    funcsByMember.set(mf.member_id, entry);
  }

  const members: TeamMemberOption[] = (membersRes.data ?? []).map((m) => {
    const f = funcsByMember.get(m.id) ?? { ids: [], names: [] };
    return {
      id: m.id,
      fullName: m.full_name,
      functionIds: f.ids,
      functionNames: f.names
    };
  });

  const unavailabilities: UnavailabilityRow[] = (unavailRes.data ?? []).map((u) => {
    const mObj = Array.isArray(u.members) ? u.members[0] : u.members;
    return {
      id: u.id,
      memberId: u.member_id,
      memberName: mObj?.full_name ?? "Integrante",
      type: u.unavailability_type as "unavailable" | "vacation" | "absence",
      startDate: u.start_date,
      endDate: u.end_date,
      reason: u.reason
    };
  });

  const history: SubstitutionHistoryRow[] = (historyRes.data ?? []).map((h) => {
    const svcObj = Array.isArray(h.services) ? h.services[0] : h.services;
    const absObj = Array.isArray(h.absent) ? h.absent[0] : h.absent;
    const subObj = Array.isArray(h.substitute) ? h.substitute[0] : h.substitute;
    const fnObj = Array.isArray(h.functions) ? h.functions[0] : h.functions;

    return {
      id: h.id,
      serviceId: h.service_id,
      serviceDate: svcObj?.service_date ?? todayIso,
      startsAt: svcObj?.starts_at ?? null,
      serviceTitle: svcObj?.title ?? "Culto",
      absentName: absObj?.full_name ?? "Integrante original",
      substituteName: subObj?.full_name ?? "Substituto",
      functionName: fnObj?.name ?? null,
      reason: h.reason,
      createdAt: h.created_at
    };
  });

  return (
    <SubstitutionsClient
      services={services}
      members={members}
      functions={functionsRes.data ?? []}
      unavailabilities={unavailabilities}
      history={history}
      canManageUnavailabilities={auth.can("manage_members")}
      todayIso={todayIso}
      initialServiceId={params.serviceId}
      initialAssignmentId={params.assignmentId}
    />
  );
}