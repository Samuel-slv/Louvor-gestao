import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeTimeHHMM } from "@/lib/calendar/recurrence";
import {
  ScheduleEditorClient,
  type AssignmentRow,
  type ServiceHymnRow,
  type MemberChoice
} from "./ScheduleEditorClient";

export default async function ScheduleEditorPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const auth = await requireStaff("manage_schedules");
  const { id } = await params;
  const supabase = await createClient();

  const { data: svc } = await supabase
    .from("services")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!svc) {
    notFound();
  }

  const [
    assignmentsRes,
    serviceHymnsRes,
    membersRes,
    groupMembersRes,
    memberFuncsRes,
    functionsRes,
    groupsRes,
    hymnsRes,
    unavailRes,
    sameDateServicesRes
  ] = await Promise.all([
    supabase
      .from("service_assignments")
      .select(
        "id, member_id, function_id, source_group_id, assignment_label, is_substitute, substituted_member_id, status, notes, members!service_assignments_member_id_fkey(full_name), substituted:members!service_assignments_substituted_member_id_fkey(full_name), functions(name), worship_groups(name)"
      )
      .eq("service_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("service_hymns")
      .select(
        "id, hymn_id, position, title_snapshot, hymnal_number_snapshot, key_snapshot, notes"
      )
      .eq("service_id", id)
      .order("position", { ascending: true }),
    supabase
      .from("members")
      .select("id, full_name, status")
      .eq("active", true)
      .order("full_name", { ascending: true }),
    supabase
      .from("group_members")
      .select("member_id, group_id")
      .eq("active", true),
    supabase
      .from("member_functions")
      .select("member_id, function_id, is_primary"),
    supabase
      .from("functions")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("worship_groups")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("hymns")
      .select("id, title, hymnal_number, musical_key, category, music_style")
      .eq("active", true)
      .order("title", { ascending: true }),
    supabase
      .from("member_unavailabilities")
      .select("member_id")
      .lte("start_date", svc.service_date)
      .gte("end_date", svc.service_date),
    supabase
      .from("services")
      .select("id, starts_at, service_assignments(member_id)")
      .eq("service_date", svc.service_date)
      .neq("id", id)
      .neq("status", "cancelled")
  ]);

  const unavailableSet = new Set(
    (unavailRes.data ?? []).map((u) => u.member_id)
  );

  const currentNormTime = normalizeTimeHHMM(svc.starts_at);
  const conflictSet = new Set<string>();
  for (const other of sameDateServicesRes.data ?? []) {
    if (normalizeTimeHHMM(other.starts_at) === currentNormTime) {
      for (const a of other.service_assignments ?? []) {
        if (a.member_id) conflictSet.add(a.member_id);
      }
    }
  }

  const groupsByMember = new Map<string, string[]>();
  for (const gm of groupMembersRes.data ?? []) {
    const list = groupsByMember.get(gm.member_id) ?? [];
    list.push(gm.group_id);
    groupsByMember.set(gm.member_id, list);
  }

  const primaryFnByMember = new Map<string, string>();
  for (const mf of memberFuncsRes.data ?? []) {
    if (mf.is_primary || !primaryFnByMember.has(mf.member_id)) {
      primaryFnByMember.set(mf.member_id, mf.function_id);
    }
  }

  const members: MemberChoice[] = (membersRes.data ?? []).map((m) => ({
    id: m.id,
    fullName: m.full_name,
    status: m.status as "active" | "inactive" | "unavailable",
    groupIds: groupsByMember.get(m.id) ?? [],
    primaryFunctionId: primaryFnByMember.get(m.id) ?? null,
    isUnavailableOnDate:
      m.status === "unavailable" || unavailableSet.has(m.id),
    hasConflictOnDate: conflictSet.has(m.id)
  }));

  const assignments: AssignmentRow[] = (assignmentsRes.data ?? []).map((a) => {
    const memberObj = Array.isArray(a.members) ? a.members[0] : a.members;
    const subObj = Array.isArray(a.substituted)
      ? a.substituted[0]
      : a.substituted;
    const fnObj = Array.isArray(a.functions) ? a.functions[0] : a.functions;
    const grpObj = Array.isArray(a.worship_groups)
      ? a.worship_groups[0]
      : a.worship_groups;

    return {
      id: a.id,
      memberId: a.member_id,
      memberName: memberObj?.full_name ?? null,
      functionId: a.function_id,
      functionName: fnObj?.name ?? null,
      sourceGroupId: a.source_group_id,
      sourceGroupName: grpObj?.name ?? null,
      assignmentLabel: a.assignment_label,
      isSubstitute: a.is_substitute,
      substitutedMemberName: subObj?.full_name ?? null,
      status: a.status as "confirmed" | "absent" | "substituted",
      notes: a.notes
    };
  });

  const serviceHymns: ServiceHymnRow[] = (serviceHymnsRes.data ?? []).map((h) => ({
    id: h.id,
    hymnId: h.hymn_id,
    position: h.position,
    titleSnapshot: h.title_snapshot,
    hymnalNumberSnapshot: h.hymnal_number_snapshot,
    keySnapshot: h.key_snapshot,
    notes: h.notes
  }));

  return (
    <ScheduleEditorClient
      service={{
        id: svc.id,
        serviceDate: svc.service_date,
        startsAt: svc.starts_at,
        title: svc.title,
        groupId: svc.group_id,
        status: svc.status as "draft" | "published" | "cancelled",
        defaultHymnCount: svc.default_hymn_count,
        notes: svc.notes,
        cancellationReason: svc.cancellation_reason
      }}
      assignments={assignments}
      serviceHymns={serviceHymns}
      members={members}
      functions={functionsRes.data ?? []}
      groups={groupsRes.data ?? []}
      hymnsCatalog={(hymnsRes.data ?? []).map((h) => ({
        id: h.id,
        title: h.title,
        hymnalNumber: h.hymnal_number ?? null,
        musicalKey: h.musical_key ?? null,
        category: h.category ?? null,
        musicStyle: h.music_style ?? null
      }))}
      canPublish={auth.can("publish_schedules")}
    />
  );
}