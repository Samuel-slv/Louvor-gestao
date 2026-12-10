"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";
import {
  WEEKDAY_NAMES,
  NTH_WEEKDAY_LABELS,
  formatDateBR,
  expandCalendarOccurrences,
  normalizeTimeHHMM
} from "@/lib/calendar/recurrence";

export type ActionResult = {
  ok: boolean;
  message: string;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

export async function createRecurrenceRuleAction(
  formData: FormData
): Promise<ActionResult> {
  const auth = await requireStaff("manage_schedules");

  const title = String(formData.get("title") ?? "").trim() || "Culto";
  const dayOfWeek = Number(formData.get("day_of_week"));
  const nthRaw = String(formData.get("nth_weekday") ?? "").trim();
  const nthWeekday = nthRaw === "" ? null : Number(nthRaw);
  const startsAt = String(formData.get("starts_at") ?? "19:30").trim();
  const defaultGroupId = String(formData.get("default_group_id") ?? "").trim() || null;
  const defaultHymnCount = Number(formData.get("default_hymn_count") ?? 2);
  const validFrom = String(formData.get("valid_from") ?? "").trim() || null;
  const validUntil = String(formData.get("valid_until") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return { ok: false, message: "Selecione um dia da semana válido." };
  }

  if (nthWeekday !== null && (!Number.isInteger(nthWeekday) || nthWeekday < 1 || nthWeekday > 5)) {
    return { ok: false, message: "Ocorrência mensal inválida (use todas ou 1º ao 5º)." };
  }

  if (!TIME_RE.test(startsAt)) {
    return { ok: false, message: "Informe um horário válido (HH:MM)." };
  }

  if (!Number.isInteger(defaultHymnCount) || defaultHymnCount < 0 || defaultHymnCount > 30) {
    return { ok: false, message: "Quantidade de hinos deve estar entre 0 e 30." };
  }

  if (validFrom && !ISO_DATE_RE.test(validFrom)) {
    return { ok: false, message: "Data inicial inválida." };
  }

  if (validUntil && !ISO_DATE_RE.test(validUntil)) {
    return { ok: false, message: "Data final inválida." };
  }

  if (validFrom && validUntil && validUntil < validFrom) {
    return { ok: false, message: "A data final deve ser igual ou posterior à inicial." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("service_recurrence_rules")
    .insert({
      title,
      day_of_week: dayOfWeek,
      nth_weekday: nthWeekday,
      starts_at: startsAt,
      default_group_id: defaultGroupId,
      default_hymn_count: defaultHymnCount,
      valid_from: validFrom,
      valid_until: validUntil,
      notes,
      active: true,
      created_by: auth.userId
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: `Erro ao criar regra de culto: ${error?.message}` };
  }

  const freqLabel = nthWeekday ? NTH_WEEKDAY_LABELS[nthWeekday] : "Toda semana";
  await logActivity({
    action: "create_recurrence_rule",
    entityType: "service_recurrence_rule",
    entityId: data.id,
    summary: `Criou regra de culto "${title}" (${WEEKDAY_NAMES[dayOfWeek]} - ${freqLabel} às ${startsAt.slice(0, 5)}).`,
    details: { title, dayOfWeek, nthWeekday, startsAt, defaultHymnCount }
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/gerar-escalas");

  return {
    ok: true,
    message: `Regra "${title}" (${WEEKDAY_NAMES[dayOfWeek]} às ${startsAt.slice(0, 5)}) criada com sucesso.`
  };
}

export async function updateRecurrenceRuleAction(
  formData: FormData
): Promise<ActionResult> {
  await requireStaff("manage_schedules");

  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim() || "Culto";
  const dayOfWeek = Number(formData.get("day_of_week"));
  const nthRaw = String(formData.get("nth_weekday") ?? "").trim();
  const nthWeekday = nthRaw === "" ? null : Number(nthRaw);
  const startsAt = String(formData.get("starts_at") ?? "19:30").trim();
  const defaultGroupId = String(formData.get("default_group_id") ?? "").trim() || null;
  const defaultHymnCount = Number(formData.get("default_hymn_count") ?? 2);
  const validFrom = String(formData.get("valid_from") ?? "").trim() || null;
  const validUntil = String(formData.get("valid_until") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!id || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
    return { ok: false, message: "Dados inválidos para atualizar a regra." };
  }

  if (!TIME_RE.test(startsAt)) {
    return { ok: false, message: "Horário inválido." };
  }

  if (validFrom && validUntil && validUntil < validFrom) {
    return { ok: false, message: "A data final deve ser igual ou posterior à inicial." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("service_recurrence_rules")
    .update({
      title,
      day_of_week: dayOfWeek,
      nth_weekday: nthWeekday,
      starts_at: startsAt,
      default_group_id: defaultGroupId,
      default_hymn_count: defaultHymnCount,
      valid_from: validFrom,
      valid_until: validUntil,
      notes,
      updated_at: new Date().toISOString()
    })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao atualizar regra: ${error.message}` };
  }

  await logActivity({
    action: "update_recurrence_rule",
    entityType: "service_recurrence_rule",
    entityId: id,
    summary: `Editou regra de recorrência "${title}" (válido apenas para gerações futuras).`
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/gerar-escalas");

  return {
    ok: true,
    message: `Regra "${title}" atualizada. Escalas já criadas anteriormente não foram alteradas.`
  };
}

export async function toggleRecurrenceRuleAction(
  id: string,
  title: string,
  nextActive: boolean
): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { error } = await supabase
    .from("service_recurrence_rules")
    .update({ active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao alterar status da regra: ${error.message}` };
  }

  await logActivity({
    action: nextActive ? "activate_recurrence_rule" : "deactivate_recurrence_rule",
    entityType: "service_recurrence_rule",
    entityId: id,
    summary: `${nextActive ? "Ativou" : "Desativou"} a regra de recorrência "${title}".`
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/gerar-escalas");

  return {
    ok: true,
    message: `Regra "${title}" ${nextActive ? "ativada" : "desativada"}.`
  };
}

export async function deleteRecurrenceRuleAction(
  id: string,
  title: string
): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { error } = await supabase
    .from("service_recurrence_rules")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao excluir regra: ${error.message}` };
  }

  await logActivity({
    action: "delete_recurrence_rule",
    entityType: "service_recurrence_rule",
    entityId: id,
    summary: `Excluiu a regra de recorrência "${title}" (escalas já criadas foram preservadas).`
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/gerar-escalas");

  return {
    ok: true,
    message: `Regra "${title}" excluída. Cultos e escalas já existentes permanecem intactos.`
  };
}

export async function applySuggestedRulesAction(
  defaultHymnCount: number
): Promise<ActionResult> {
  const auth = await requireStaff("manage_schedules");
  const supabase = await createClient();

  const suggestions = [
    {
      title: "Culto de Domingo",
      day_of_week: 0,
      nth_weekday: null,
      starts_at: "19:00",
      default_hymn_count: defaultHymnCount,
      active: true,
      created_by: auth.userId
    },
    {
      title: "Culto de Quarta-feira",
      day_of_week: 3,
      nth_weekday: null,
      starts_at: "19:30",
      default_hymn_count: defaultHymnCount,
      active: true,
      created_by: auth.userId
    },
    {
      title: "Culto de Sábado",
      day_of_week: 6,
      nth_weekday: null,
      starts_at: "19:30",
      default_hymn_count: defaultHymnCount,
      active: true,
      created_by: auth.userId
    }
  ];

  const { error } = await supabase
    .from("service_recurrence_rules")
    .insert(suggestions);

  if (error) {
    return { ok: false, message: `Erro ao criar sugestão inicial: ${error.message}` };
  }

  await logActivity({
    action: "apply_suggested_rules",
    entityType: "service_recurrence_rule",
    summary: "Aplicou sugestão inicial de regras editáveis (Domingo, Quarta e Sábado)."
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/gerar-escalas");

  return {
    ok: true,
    message: "Sugestão inicial (Domingo, Quarta e Sábado) adicionada. Você pode editar ou excluir qualquer dia livremente."
  };
}

export async function createSingleServiceAction(
  formData: FormData
): Promise<ActionResult> {
  const auth = await requireStaff("manage_schedules");

  const title = String(formData.get("title") ?? "").trim() || "Culto";
  const serviceDate = String(formData.get("service_date") ?? "").trim();
  const startsAt = String(formData.get("starts_at") ?? "19:30").trim();
  const groupId = String(formData.get("group_id") ?? "").trim() || null;
  const defaultHymnCount = Number(formData.get("default_hymn_count") ?? 2);
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!ISO_DATE_RE.test(serviceDate)) {
    return { ok: false, message: "Informe uma data válida para o culto." };
  }

  if (!TIME_RE.test(startsAt)) {
    return { ok: false, message: "Informe um horário válido." };
  }

  if (!Number.isInteger(defaultHymnCount) || defaultHymnCount < 0 || defaultHymnCount > 30) {
    return { ok: false, message: "Quantidade de hinos deve estar entre 0 e 30." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("services")
    .insert({
      title,
      service_date: serviceDate,
      starts_at: startsAt,
      group_id: groupId,
      default_hymn_count: defaultHymnCount,
      status: "draft",
      notes,
      created_by: auth.userId
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: `Erro ao programar culto: ${error?.message}` };
  }

  await logActivity({
    action: "create_single_service",
    entityType: "service",
    entityId: data.id,
    summary: `Programou o culto individual "${title}" para ${formatDateBR(serviceDate)} às ${startsAt.slice(0, 5)}.`,
    details: { title, serviceDate, startsAt, groupId, defaultHymnCount }
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/escalas");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Culto "${title}" agendado para ${formatDateBR(serviceDate)} às ${startsAt.slice(0, 5)}.`
  };
}

export async function updateSingleServiceAction(
  formData: FormData
): Promise<ActionResult> {
  await requireStaff("manage_schedules");

  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim() || "Culto";
  const serviceDate = String(formData.get("service_date") ?? "").trim();
  const startsAt = String(formData.get("starts_at") ?? "19:30").trim();
  const groupId = String(formData.get("group_id") ?? "").trim() || null;
  const defaultHymnCount = Number(formData.get("default_hymn_count") ?? 2);
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!id || !ISO_DATE_RE.test(serviceDate) || !TIME_RE.test(startsAt)) {
    return { ok: false, message: "Dados inválidos para editar esta ocorrência." };
  }

  if (!Number.isInteger(defaultHymnCount) || defaultHymnCount < 0 || defaultHymnCount > 30) {
    return { ok: false, message: "Quantidade de hinos deve estar entre 0 e 30." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("services")
    .update({
      title,
      service_date: serviceDate,
      starts_at: startsAt,
      group_id: groupId,
      default_hymn_count: defaultHymnCount,
      notes,
      updated_at: new Date().toISOString()
    })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao editar culto: ${error.message}` };
  }

  await logActivity({
    action: "update_single_service",
    entityType: "service",
    entityId: id,
    summary: `Editou individualmente o culto "${title}" (${formatDateBR(serviceDate)} às ${startsAt.slice(0, 5)}).`,
    details: { title, serviceDate, startsAt, groupId, defaultHymnCount }
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/escalas");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Ocorrência de ${formatDateBR(serviceDate)} atualizada individualmente sem alterar outras datas.`
  };
}

export async function deleteFutureServiceAction(
  serviceId: string
): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { data: svc } = await supabase
    .from("services")
    .select("id, title, service_date, status")
    .eq("id", serviceId)
    .maybeSingle();

  if (!svc) {
    return { ok: false, message: "Culto não encontrado." };
  }

  if (svc.status === "published") {
    return {
      ok: false,
      message: "Esta escala já está publicada. Despublique-a ou utilize o módulo de Cancelamentos para preservar o registro."
    };
  }

  const { error } = await supabase.from("services").delete().eq("id", serviceId);

  if (error) {
    return { ok: false, message: `Erro ao excluir ocorrência: ${error.message}` };
  }

  await logActivity({
    action: "delete_future_service",
    entityType: "service",
    entityId: serviceId,
    summary: `Excluiu a ocorrência futura "${svc.title}" de ${formatDateBR(svc.service_date)}.`
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/escalas");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Ocorrência de ${formatDateBR(svc.service_date)} removida.`
  };
}

export async function materializeCalendarRangeAction(
  formData: FormData
): Promise<ActionResult> {
  const auth = await requireStaff("manage_schedules");

  const startDate = String(formData.get("start_date") ?? "").trim();
  const endDate = String(formData.get("end_date") ?? "").trim();

  if (!ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate) || endDate < startDate) {
    return { ok: false, message: "Informe um período de datas válido." };
  }

  const supabase = await createClient();

  const [rulesRes, exceptionsRes, existingRes] = await Promise.all([
    supabase
      .from("service_recurrence_rules")
      .select("id, title, day_of_week, nth_weekday, starts_at, default_group_id, default_hymn_count, active, valid_from, valid_until, notes")
      .eq("active", true),
    supabase
      .from("calendar_exceptions")
      .select("id, recurrence_rule_id, exception_date, starts_at, exception_type, title, reason, notes")
      .gte("exception_date", startDate)
      .lte("exception_date", endDate),
    supabase
      .from("services")
      .select("service_date, starts_at, title")
      .gte("service_date", startDate)
      .lte("service_date", endDate)
  ]);

  const projected = expandCalendarOccurrences({
    startDate,
    endDate,
    rules: (rulesRes.data ?? []).map((r) => ({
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
    })),
    exceptions: (exceptionsRes.data ?? []).map((ex) => ({
      id: ex.id,
      recurrenceRuleId: ex.recurrence_rule_id,
      exceptionDate: ex.exception_date,
      startsAt: ex.starts_at,
      exceptionType: ex.exception_type as "skip" | "special_service" | "reschedule",
      title: ex.title,
      reason: ex.reason,
      notes: ex.notes
    }))
  });

  if (projected.length === 0) {
    return {
      ok: false,
      message: "Nenhuma data recorrente ou especial encontrada nesse período. Cadastre uma regra de recorrência primeiro."
    };
  }

  const existingKeys = new Set(
    (existingRes.data ?? []).map(
      (s) => `${s.service_date}|${normalizeTimeHHMM(s.starts_at)}|${s.title.toLowerCase()}`
    )
  );

  const toInsert = projected
    .filter(
      (p) =>
        !existingKeys.has(
          `${p.date}|${normalizeTimeHHMM(p.startsAt)}|${p.title.toLowerCase()}`
        )
    )
    .map((p) => ({
      recurrence_rule_id: p.recurrenceRuleId,
      service_date: p.date,
      starts_at: p.startsAt,
      title: p.title,
      group_id: p.defaultGroupId,
      default_hymn_count: p.defaultHymnCount,
      status: "draft" as const,
      notes: p.notes,
      created_by: auth.userId
    }));

  if (toInsert.length === 0) {
    return {
      ok: true,
      message: "Todos os cultos previstos para esse período já estavam criados no calendário."
    };
  }

  const { error } = await supabase.from("services").insert(toInsert);

  if (error) {
    return { ok: false, message: `Erro ao criar datas no calendário: ${error.message}` };
  }

  await logActivity({
    action: "materialize_calendar_services",
    entityType: "service",
    summary: `Criou ${toInsert.length} culto(s) no calendário para o período de ${formatDateBR(startDate)} a ${formatDateBR(endDate)}.`,
    details: { startDate, endDate, createdCount: toInsert.length }
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/escalas");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `${toInsert.length} culto(s) criado(s) no calendário para ${formatDateBR(startDate)} até ${formatDateBR(endDate)}.`
  };
}

export async function createCalendarExceptionAction(
  formData: FormData
): Promise<ActionResult> {
  const auth = await requireStaff("manage_schedules");

  const exceptionDate = String(formData.get("exception_date") ?? "").trim();
  const exceptionType = String(formData.get("exception_type") ?? "skip").trim();
  const recurrenceRuleId = String(formData.get("recurrence_rule_id") ?? "").trim() || null;
  const startsAt = String(formData.get("starts_at") ?? "").trim() || null;
  const title = String(formData.get("title") ?? "").trim() || null;
  const reason = String(formData.get("reason") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!ISO_DATE_RE.test(exceptionDate)) {
    return { ok: false, message: "Informe uma data válida para a exceção." };
  }

  if (!["skip", "special_service", "reschedule"].includes(exceptionType)) {
    return { ok: false, message: "Tipo de exceção inválido." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("calendar_exceptions")
    .insert({
      exception_date: exceptionDate,
      exception_type: exceptionType,
      recurrence_rule_id: recurrenceRuleId,
      starts_at: startsAt,
      title,
      reason,
      notes,
      created_by: auth.userId
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, message: `Erro ao registrar exceção: ${error?.message}` };
  }

  const label =
    exceptionType === "skip"
      ? "Pular ocorrência"
      : exceptionType === "special_service"
      ? "Data especial"
      : "Reagendamento";

  await logActivity({
    action: "create_calendar_exception",
    entityType: "calendar_exception",
    entityId: data.id,
    summary: `Registrou exceção de calendário (${label}) em ${formatDateBR(exceptionDate)}.`,
    details: { exceptionDate, exceptionType, title, reason }
  });

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/gerar-escalas");

  return {
    ok: true,
    message: `Exceção (${label}) registrada para ${formatDateBR(exceptionDate)}.`
  };
}

export async function deleteCalendarExceptionAction(id: string): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { error } = await supabase
    .from("calendar_exceptions")
    .delete()
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao remover exceção: ${error.message}` };
  }

  revalidatePath("/admin/calendario");
  revalidatePath("/admin/gerar-escalas");

  return { ok: true, message: "Exceção removida com sucesso." };
}