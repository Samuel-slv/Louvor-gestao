"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";
import { formatDateBR, normalizeTimeHHMM } from "@/lib/calendar/recurrence";
import {
  buildSchedulePreview,
  type RotationMode,
  type PreviewServiceDraft
} from "@/lib/schedule/generator";

export type GeneratePreviewResponse = {
  ok: boolean;
  message: string;
  previews: PreviewServiceDraft[];
};

export type SaveBatchResponse = {
  ok: boolean;
  message: string;
  createdCount?: number;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function generateSchedulePreviewAction(params: {
  startDate: string;
  endDate: string;
  selectedDaysOfWeek: number[];
  rotationMode: RotationMode;
  participatingGroupIds: string[];
  allowCrossGroupLoan: boolean;
  preventTimeConflicts: boolean;
  suggestHymns: boolean;
}): Promise<GeneratePreviewResponse> {
  await requireStaff("manage_schedules");

  const {
    startDate,
    endDate,
    selectedDaysOfWeek,
    rotationMode,
    participatingGroupIds,
    allowCrossGroupLoan,
    preventTimeConflicts,
    suggestHymns
  } = params;

  if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate) || endDate < startDate) {
    return {
      ok: false,
      message: "Informe um período inicial e final válido.",
      previews: []
    };
  }

  const supabase = await createClient();

  const [
    rulesRes,
    exceptionsRes,
    groupsRes,
    reqsRes,
    membersRes,
    groupMembersRes,
    memberFunctionsRes,
    unavailRes,
    existingServicesRes,
    existingAssignRes,
    hymnsRes
  ] = await Promise.all([
    supabase
      .from("service_recurrence_rules")
      .select(
        "id, title, day_of_week, nth_weekday, starts_at, default_group_id, default_hymn_count, active, valid_from, valid_until, notes"
      )
      .eq("active", true),
    supabase
      .from("calendar_exceptions")
      .select(
        "id, recurrence_rule_id, exception_date, starts_at, exception_type, title, reason, notes"
      )
      .gte("exception_date", startDate)
      .lte("exception_date", endDate),
    supabase
      .from("worship_groups")
      .select("id, name, active")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("group_function_requirements")
      .select("group_id, function_id, required_count, optional, functions(name)"),
    supabase
      .from("members")
      .select("id, full_name, status, active")
      .eq("active", true)
      .order("full_name", { ascending: true }),
    supabase
      .from("group_members")
      .select("group_id, member_id")
      .eq("active", true),
    supabase
      .from("member_functions")
      .select("member_id, function_id, is_primary, functions(name)"),
    supabase
      .from("member_unavailabilities")
      .select("member_id, start_date, end_date, reason")
      .lte("start_date", endDate)
      .gte("end_date", startDate),
    supabase
      .from("services")
      .select("id, service_date, starts_at, title")
      .gte("service_date", startDate)
      .lte("service_date", endDate),
    supabase
      .from("service_assignments")
      .select("member_id, services!inner(service_date, starts_at, status)")
      .neq("services.status", "cancelled")
      .not("member_id", "is", null),
    supabase
      .from("hymns")
      .select("id, title, hymnal_number, musical_key, category")
      .eq("active", true)
      .order("title", { ascending: true })
  ]);

  const rules = (rulesRes.data ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    dayOfWeek: r.day_of_week,
    nthWeekday: r.nth_weekday,
    startsAt: r.starts_at,
    defaultGroupId: r.default_group_id,
    defaultHymnCount: r.default_hymn_count,
    active: r.active,
    validFrom: r.valid_from,
    validUntil: r.valid_until,
    notes: r.notes
  }));

  if (rules.length === 0) {
    return {
      ok: false,
      message:
        "Nenhuma regra de culto recorrente está cadastrada. Configure os dias em Calendário > Regras de Recorrência primeiro.",
      previews: []
    };
  }

  const reqsByGroup = new Map<
    string,
    { functionId: string; functionName: string; requiredCount: number; optional: boolean }[]
  >();
  for (const r of reqsRes.data ?? []) {
    const fnObj = Array.isArray(r.functions) ? r.functions[0] : r.functions;
    const list = reqsByGroup.get(r.group_id) ?? [];
    list.push({
      functionId: r.function_id,
      functionName: fnObj?.name ?? "Função",
      requiredCount: r.required_count,
      optional: r.optional
    });
    reqsByGroup.set(r.group_id, list);
  }

  const groups = (groupsRes.data ?? []).map((g) => ({
    id: g.id,
    name: g.name,
    active: g.active,
    requirements: reqsByGroup.get(g.id) ?? []
  }));

  const groupsByMember = new Map<string, string[]>();
  for (const gm of groupMembersRes.data ?? []) {
    const arr = groupsByMember.get(gm.member_id) ?? [];
    arr.push(gm.group_id);
    groupsByMember.set(gm.member_id, arr);
  }

  const funcsByMember = new Map<
    string,
    { functionId: string; functionName: string; isPrimary: boolean }[]
  >();
  for (const mf of memberFunctionsRes.data ?? []) {
    const fnObj = Array.isArray(mf.functions) ? mf.functions[0] : mf.functions;
    const arr = funcsByMember.get(mf.member_id) ?? [];
    arr.push({
      functionId: mf.function_id,
      functionName: fnObj?.name ?? "Função",
      isPrimary: mf.is_primary
    });
    funcsByMember.set(mf.member_id, arr);
  }

  const members = (membersRes.data ?? []).map((m) => ({
    id: m.id,
    fullName: m.full_name,
    status: m.status as "active" | "inactive" | "unavailable",
    active: m.active,
    groupIds: groupsByMember.get(m.id) ?? [],
    functions: funcsByMember.get(m.id) ?? []
  }));

  const existingServicesKeys = new Set(
    (existingServicesRes.data ?? []).map(
      (s) =>
        `${s.service_date}|${normalizeTimeHHMM(s.starts_at)}|${s.title.toLowerCase()}`
    )
  );

  const recentMemberCounts: Record<string, number> = {};
  const existingAssignments: {
    serviceDate: string;
    startsAt: string | null;
    memberId: string;
  }[] = [];

  for (const ea of existingAssignRes.data ?? []) {
    if (!ea.member_id) continue;
    recentMemberCounts[ea.member_id] = (recentMemberCounts[ea.member_id] ?? 0) + 1;
    const svcObj = Array.isArray(ea.services) ? ea.services[0] : ea.services;
    if (svcObj?.service_date) {
      existingAssignments.push({
        serviceDate: svcObj.service_date,
        startsAt: svcObj.starts_at ?? null,
        memberId: ea.member_id
      });
    }
  }

  const previews = buildSchedulePreview({
    startDate,
    endDate,
    selectedDaysOfWeek,
    rotationMode,
    participatingGroupIds,
    allowCrossGroupLoan,
    preventTimeConflicts,
    suggestHymns,
    rules,
    exceptions: (exceptionsRes.data ?? []).map((ex) => ({
      id: ex.id,
      recurrenceRuleId: ex.recurrence_rule_id,
      exceptionDate: ex.exception_date,
      startsAt: ex.starts_at,
      exceptionType: ex.exception_type as "skip" | "special_service" | "reschedule",
      title: ex.title,
      reason: ex.reason,
      notes: ex.notes
    })),
    groups,
    members,
    unavailabilities: (unavailRes.data ?? []).map((u) => ({
      memberId: u.member_id,
      startDate: u.start_date,
      endDate: u.end_date,
      reason: u.reason
    })),
    existingServicesKeys,
    existingAssignments,
    recentMemberCounts,
    hymnsCatalog: (hymnsRes.data ?? []).map((h) => ({
      id: h.id,
      title: h.title,
      hymnalNumber: h.hymnal_number,
      musicalKey: h.musical_key,
      category: h.category
    }))
  });

  if (previews.length === 0) {
    return {
      ok: false,
      message:
        "Nenhum culto previsto para o período e dias selecionados. Verifique suas regras de recorrência.",
      previews: []
    };
  }

  return {
    ok: true,
    message: `Prévia gerada com ${previews.length} culto(s). Revise abaixo antes de confirmar.`,
    previews
  };
}

export async function saveGeneratedSchedulesAction(params: {
  items: PreviewServiceDraft[];
  publishImmediately: boolean;
}): Promise<SaveBatchResponse> {
  const auth = await requireStaff("manage_schedules");

  const selectedItems = params.items.filter((item) => item.selected);
  if (selectedItems.length === 0) {
    return {
      ok: false,
      message: "Selecione pelo menos um culto na prévia para salvar."
    };
  }

  if (params.publishImmediately && !auth.can("publish_schedules")) {
    return {
      ok: false,
      message: "Seu perfil não possui permissão para publicar escalas diretamente. Salve como rascunho."
    };
  }

  const supabase = await createClient();
  const nowIso = new Date().toISOString();
  let createdCount = 0;

  for (const item of selectedItems) {
    const { data: createdSvc, error: svcErr } = await supabase
      .from("services")
      .insert({
        recurrence_rule_id: item.recurrenceRuleId,
        service_date: item.date,
        starts_at: item.startsAt,
        title: item.title,
        group_id: item.groupId,
        status: params.publishImmediately ? "published" : "draft",
        default_hymn_count: item.defaultHymnCount,
        rotation_mode: item.rotationMode,
        notes: item.notes,
        published_by: params.publishImmediately ? auth.userId : null,
        published_at: params.publishImmediately ? nowIso : null,
        created_by: auth.userId
      })
      .select("id")
      .single();

    if (svcErr || !createdSvc) {
      return {
        ok: false,
        message: `Erro ao gravar o culto de ${formatDateBR(item.date)}: ${svcErr?.message}`
      };
    }

    if (item.assignments.length > 0) {
      const { error: assignErr } = await supabase
        .from("service_assignments")
        .insert(
          item.assignments.map((a) => ({
            service_id: createdSvc.id,
            member_id: a.memberId,
            function_id: a.functionId,
            source_group_id: a.sourceGroupId,
            is_substitute: a.isLoan,
            status: "confirmed",
            notes: a.isLoan ? "Empréstimo automático entre grupos na geração" : null
          }))
        );

      if (assignErr) {
        return {
          ok: false,
          message: `Erro ao salvar escalados de ${formatDateBR(item.date)}: ${assignErr.message}`
        };
      }
    }

    if (item.hymns.length > 0) {
      const { error: hymnErr } = await supabase.from("service_hymns").insert(
        item.hymns.map((h) => ({
          service_id: createdSvc.id,
          hymn_id: h.hymnId,
          position: h.position,
          title_snapshot: h.title,
          hymnal_number_snapshot: h.hymnalNumber,
          key_snapshot: h.musicalKey
        }))
      );

      if (hymnErr) {
        return {
          ok: false,
          message: `Erro ao salvar hinos de ${formatDateBR(item.date)}: ${hymnErr.message}`
        };
      }
    }

    createdCount += 1;
  }

  const firstDate = selectedItems[0].date;
  const lastDate = selectedItems[selectedItems.length - 1].date;

  await logActivity({
    action: "generate_schedules_batch",
    entityType: "service",
    summary: `Gerou ${createdCount} escala(s) (${
      params.publishImmediately ? "Publicadas" : "Rascunhos"
    }) de ${formatDateBR(firstDate)} a ${formatDateBR(lastDate)}.`,
    details: {
      createdCount,
      publishImmediately: params.publishImmediately,
      firstDate,
      lastDate
    }
  });

  revalidatePath("/admin/escalas");
  revalidatePath("/admin/calendario");
  revalidatePath("/admin");
  revalidatePath("/escalas");

  return {
    ok: true,
    createdCount,
    message: `${createdCount} escala(s) gravada(s) com sucesso como ${
      params.publishImmediately ? "Publicadas" : "Rascunho"
    }!`
  };
}