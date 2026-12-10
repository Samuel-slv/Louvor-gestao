"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";
import { formatDateBR, normalizeTimeHHMM } from "@/lib/calendar/recurrence";

export type ActionResult = {
  ok: boolean;
  message: string;
  createdId?: string;
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;

export async function createManualScheduleAction(
  formData: FormData
): Promise<ActionResult> {
  const auth = await requireStaff("manage_schedules");

  const title = String(formData.get("title") ?? "").trim() || "Culto";
  const serviceDate = String(formData.get("service_date") ?? "").trim();
  const startsAt = String(formData.get("starts_at") ?? "19:30").trim();
  const groupId = String(formData.get("group_id") ?? "").trim() || null;
  const defaultHymnCount = Number(formData.get("default_hymn_count") ?? 2);
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const autoFillTeam = formData.get("auto_fill_team") === "true";

  if (!ISO_DATE_RE.test(serviceDate) || !TIME_RE.test(startsAt)) {
    return { ok: false, message: "Informe uma data e horário válidos." };
  }

  const supabase = await createClient();
  const { data: created, error } = await supabase
    .from("services")
    .insert({
      title,
      service_date: serviceDate,
      starts_at: startsAt,
      group_id: groupId,
      default_hymn_count: Number.isFinite(defaultHymnCount) ? defaultHymnCount : 2,
      status: "draft",
      rotation_mode: "manual",
      notes,
      created_by: auth.userId
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, message: `Erro ao criar escala: ${error?.message}` };
  }

  if (autoFillTeam && groupId) {
    await fillGroupTeamInternal(supabase, created.id, groupId, serviceDate);
  }

  await logActivity({
    action: "create_manual_schedule",
    entityType: "service",
    entityId: created.id,
    summary: `Criou a escala individual "${title}" para ${formatDateBR(serviceDate)} às ${startsAt.slice(0, 5)}.`,
    details: { title, serviceDate, startsAt, groupId }
  });

  revalidatePath("/admin/escalas");
  revalidatePath("/admin/calendario");
  revalidatePath("/admin");

  return {
    ok: true,
    createdId: created.id,
    message: `Escala "${title}" criada. Abrindo editor individual...`
  };
}

export async function toggleSchedulePublishAction(
  serviceId: string,
  nextStatus: "published" | "draft"
): Promise<ActionResult> {
  const auth = await requireStaff("publish_schedules");
  const supabase = await createClient();

  const { data: svc } = await supabase
    .from("services")
    .select("id, title, service_date, status")
    .eq("id", serviceId)
    .maybeSingle();

  if (!svc) {
    return { ok: false, message: "Escala não encontrada." };
  }

  if (svc.status === "cancelled") {
    return {
      ok: false,
      message: "Esta escala está cancelada. Restaure o culto antes de publicar."
    };
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("services")
    .update({
      status: nextStatus,
      published_by: nextStatus === "published" ? auth.userId : null,
      published_at: nextStatus === "published" ? nowIso : null,
      updated_at: nowIso
    })
    .eq("id", serviceId);

  if (error) {
    return { ok: false, message: `Erro ao alterar status da escala: ${error.message}` };
  }

  await logActivity({
    action: nextStatus === "published" ? "publish_schedule" : "unpublish_schedule",
    entityType: "service",
    entityId: serviceId,
    summary: `${nextStatus === "published" ? "Publicou" : "Despublicou (voltou para rascunho)"} a escala "${svc.title}" de ${formatDateBR(svc.service_date)}.`
  });

  revalidatePath("/admin/escalas");
  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/calendario");
  revalidatePath("/admin");
  revalidatePath("/escalas");

  return {
    ok: true,
    message:
      nextStatus === "published"
        ? `Escala de ${formatDateBR(svc.service_date)} publicada para consulta!`
        : `Escala de ${formatDateBR(svc.service_date)} movida para rascunho.`
  };
}

export async function duplicateScheduleAction(
  sourceServiceId: string,
  targetDate: string,
  targetTime: string
): Promise<ActionResult> {
  const auth = await requireStaff("manage_schedules");

  if (!ISO_DATE_RE.test(targetDate) || !TIME_RE.test(targetTime)) {
    return { ok: false, message: "Informe uma data e horário válidos para duplicar." };
  }

  const supabase = await createClient();
  const [svcRes, assignRes, hymnsRes] = await Promise.all([
    supabase.from("services").select("*").eq("id", sourceServiceId).maybeSingle(),
    supabase
      .from("service_assignments")
      .select("member_id, function_id, source_group_id, assignment_label, notes")
      .eq("service_id", sourceServiceId),
    supabase
      .from("service_hymns")
      .select("hymn_id, position, title_snapshot, hymnal_number_snapshot, key_snapshot, notes")
      .eq("service_id", sourceServiceId)
      .order("position", { ascending: true })
  ]);

  if (!svcRes.data) {
    return { ok: false, message: "Escala de origem não encontrada." };
  }

  const src = svcRes.data;
  const { data: copySvc, error: copyErr } = await supabase
    .from("services")
    .insert({
      title: src.title,
      service_date: targetDate,
      starts_at: targetTime,
      group_id: src.group_id,
      status: "draft",
      default_hymn_count: src.default_hymn_count,
      rotation_mode: "manual",
      notes: src.notes,
      created_by: auth.userId
    })
    .select("id")
    .single();

  if (copyErr || !copySvc) {
    return { ok: false, message: `Erro ao duplicar escala: ${copyErr?.message}` };
  }

  if ((assignRes.data ?? []).length > 0) {
    await supabase.from("service_assignments").insert(
      assignRes.data!.map((a) => ({
        service_id: copySvc.id,
        member_id: a.member_id,
        function_id: a.function_id,
        source_group_id: a.source_group_id,
        assignment_label: a.assignment_label,
        status: "confirmed",
        notes: a.notes
      }))
    );
  }

  if ((hymnsRes.data ?? []).length > 0) {
    await supabase.from("service_hymns").insert(
      hymnsRes.data!.map((h) => ({
        service_id: copySvc.id,
        hymn_id: h.hymn_id,
        position: h.position,
        title_snapshot: h.title_snapshot,
        hymnal_number_snapshot: h.hymnal_number_snapshot,
        key_snapshot: h.key_snapshot,
        notes: h.notes
      }))
    );
  }

  await logActivity({
    action: "duplicate_schedule",
    entityType: "service",
    entityId: copySvc.id,
    summary: `Duplicou a escala "${src.title}" (${formatDateBR(src.service_date)}) para ${formatDateBR(targetDate)}.`
  });

  revalidatePath("/admin/escalas");
  revalidatePath("/admin/calendario");
  revalidatePath("/admin");

  return {
    ok: true,
    createdId: copySvc.id,
    message: `Escala duplicada para ${formatDateBR(targetDate)} como rascunho.`
  };
}

export async function deleteDraftScheduleAction(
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
    return { ok: false, message: "Escala não encontrada." };
  }

  if (svc.status !== "draft") {
    return {
      ok: false,
      message: "Apenas escalas em rascunho podem ser excluídas diretamente. Escalas publicadas devem ser despublicadas ou canceladas."
    };
  }

  const { error } = await supabase.from("services").delete().eq("id", serviceId);
  if (error) {
    return { ok: false, message: `Erro ao excluir rascunho: ${error.message}` };
  }

  await logActivity({
    action: "delete_draft_schedule",
    entityType: "service",
    entityId: serviceId,
    summary: `Excluiu o rascunho de escala "${svc.title}" (${formatDateBR(svc.service_date)}).`
  });

  revalidatePath("/admin/escalas");
  revalidatePath("/admin/calendario");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Rascunho de ${formatDateBR(svc.service_date)} excluído.`
  };
}

export async function updateScheduleHeaderAction(
  formData: FormData
): Promise<ActionResult> {
  await requireStaff("manage_schedules");

  const serviceId = String(formData.get("service_id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim() || "Culto";
  const serviceDate = String(formData.get("service_date") ?? "").trim();
  const startsAt = String(formData.get("starts_at") ?? "19:30").trim();
  const groupId = String(formData.get("group_id") ?? "").trim() || null;
  const defaultHymnCount = Number(formData.get("default_hymn_count") ?? 2);
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!serviceId || !ISO_DATE_RE.test(serviceDate) || !TIME_RE.test(startsAt)) {
    return { ok: false, message: "Dados inválidos para atualizar a escala." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("services")
    .update({
      title,
      service_date: serviceDate,
      starts_at: startsAt,
      group_id: groupId,
      default_hymn_count: Number.isFinite(defaultHymnCount) ? defaultHymnCount : 2,
      notes,
      updated_at: new Date().toISOString()
    })
    .eq("id", serviceId);

  if (error) {
    return { ok: false, message: `Erro ao salvar dados da escala: ${error.message}` };
  }

  await logActivity({
    action: "update_schedule_header",
    entityType: "service",
    entityId: serviceId,
    summary: `Atualizou dados gerais da escala "${title}" (${formatDateBR(serviceDate)}).`
  });

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/admin/calendario");
  revalidatePath("/escalas");

  return {
    ok: true,
    message: "Dados gerais desta escala atualizados com sucesso."
  };
}

export async function addScheduleAssignmentAction(
  formData: FormData
): Promise<ActionResult> {
  await requireStaff("manage_schedules");

  const serviceId = String(formData.get("service_id") ?? "").trim();
  const memberId = String(formData.get("member_id") ?? "").trim() || null;
  const functionId = String(formData.get("function_id") ?? "").trim() || null;
  const sourceGroupId = String(formData.get("source_group_id") ?? "").trim() || null;
  const assignmentLabel = String(formData.get("assignment_label") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!serviceId) {
    return { ok: false, message: "Escala não identificada." };
  }

  if (!memberId && !assignmentLabel) {
    return {
      ok: false,
      message: "Selecione um integrante ou informe um rótulo para vaga aberta."
    };
  }

  const supabase = await createClient();

  const { data: svc } = await supabase
    .from("services")
    .select("group_id, service_date, starts_at")
    .eq("id", serviceId)
    .maybeSingle();

  const isLoan = Boolean(
    svc?.group_id && sourceGroupId && svc.group_id !== sourceGroupId
  );

  const { error } = await supabase.from("service_assignments").insert({
    service_id: serviceId,
    member_id: memberId,
    function_id: functionId,
    source_group_id: sourceGroupId,
    assignment_label: assignmentLabel,
    is_substitute: isLoan,
    status: "confirmed",
    notes
  });

  if (error) {
    return { ok: false, message: `Erro ao adicionar participante: ${error.message}` };
  }

  await logActivity({
    action: "add_schedule_assignment",
    entityType: "service",
    entityId: serviceId,
    summary: `Adicionou participante na escala de ${svc?.service_date ? formatDateBR(svc.service_date) : serviceId}.`
  });

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/escalas");

  return { ok: true, message: "Participante adicionado a esta escala." };
}

export async function updateScheduleAssignmentAction(
  formData: FormData
): Promise<ActionResult> {
  await requireStaff("manage_schedules");

  const assignmentId = String(formData.get("assignment_id") ?? "").trim();
  const serviceId = String(formData.get("service_id") ?? "").trim();
  const memberId = String(formData.get("member_id") ?? "").trim() || null;
  const functionId = String(formData.get("function_id") ?? "").trim() || null;
  const sourceGroupId = String(formData.get("source_group_id") ?? "").trim() || null;
  const status = String(formData.get("status") ?? "confirmed").trim();
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!assignmentId || !serviceId) {
    return { ok: false, message: "Registro inválido." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("service_assignments")
    .update({
      member_id: memberId,
      function_id: functionId,
      source_group_id: sourceGroupId,
      status,
      notes
    })
    .eq("id", assignmentId);

  if (error) {
    return { ok: false, message: `Erro ao atualizar participante: ${error.message}` };
  }

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/escalas");

  return { ok: true, message: "Participante atualizado nesta escala." };
}

export async function removeScheduleAssignmentAction(
  assignmentId: string,
  serviceId: string
): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { error } = await supabase
    .from("service_assignments")
    .delete()
    .eq("id", assignmentId);

  if (error) {
    return { ok: false, message: `Erro ao remover participante: ${error.message}` };
  }

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/escalas");

  return { ok: true, message: "Participante removido desta escala." };
}

async function fillGroupTeamInternal(
  supabase: Awaited<ReturnType<typeof createClient>>,
  serviceId: string,
  groupId: string,
  serviceDate: string
): Promise<number> {
  const [gmRes, membersRes, mfRes, unavailRes, currentAssignRes] = await Promise.all([
    supabase
      .from("group_members")
      .select("member_id")
      .eq("group_id", groupId)
      .eq("active", true),
    supabase
      .from("members")
      .select("id, full_name, status, active")
      .eq("active", true)
      .eq("status", "active"),
    supabase
      .from("member_functions")
      .select("member_id, function_id, is_primary"),
    supabase
      .from("member_unavailabilities")
      .select("member_id")
      .lte("start_date", serviceDate)
      .gte("end_date", serviceDate),
    supabase
      .from("service_assignments")
      .select("member_id")
      .eq("service_id", serviceId)
      .not("member_id", "is", null)
  ]);

  const groupMemberSet = new Set((gmRes.data ?? []).map((x) => x.member_id));
  const blockedSet = new Set((unavailRes.data ?? []).map((x) => x.member_id));
  const alreadyScaledSet = new Set(
    (currentAssignRes.data ?? []).map((x) => x.member_id as string)
  );

  const fnByMember = new Map<string, string>();
  for (const mf of mfRes.data ?? []) {
    if (mf.is_primary || !fnByMember.has(mf.member_id)) {
      fnByMember.set(mf.member_id, mf.function_id);
    }
  }

  const toInsert = (membersRes.data ?? [])
    .filter(
      (m) =>
        groupMemberSet.has(m.id) &&
        !blockedSet.has(m.id) &&
        !alreadyScaledSet.has(m.id)
    )
    .map((m) => ({
      service_id: serviceId,
      member_id: m.id,
      function_id: fnByMember.get(m.id) ?? null,
      source_group_id: groupId,
      is_substitute: false,
      status: "confirmed"
    }));

  if (toInsert.length > 0) {
    await supabase.from("service_assignments").insert(toInsert);
  }

  return toInsert.length;
}

export async function fillGroupTeamAction(serviceId: string): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { data: svc } = await supabase
    .from("services")
    .select("group_id, service_date")
    .eq("id", serviceId)
    .maybeSingle();

  if (!svc?.group_id) {
    return {
      ok: false,
      message: "Selecione e salve um grupo responsável antes de preencher a equipe padrão."
    };
  }

  const added = await fillGroupTeamInternal(
    supabase,
    serviceId,
    svc.group_id,
    svc.service_date
  );

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");

  if (added === 0) {
    return {
      ok: true,
      message:
        "Nenhum novo integrante disponível para adicionar (todos do grupo já estão escalados ou indisponíveis nesta data)."
    };
  }

  return {
    ok: true,
    message: `${added} integrante(s) disponível(is) do grupo adicionado(s) à escala.`
  };
}

export async function addScheduleHymnAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_schedules");

  const serviceId = String(formData.get("service_id") ?? "").trim();
  const hymnId = String(formData.get("hymn_id") ?? "").trim() || null;
  const customTitle = String(formData.get("custom_title") ?? "").trim();
  const customNumber = String(formData.get("custom_number") ?? "").trim() || null;
  const customKey = String(formData.get("custom_key") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!serviceId) {
    return { ok: false, message: "Escala não identificada." };
  }

  const supabase = await createClient();

  let titleSnapshot = customTitle;
  let numberSnapshot = customNumber;
  let keySnapshot = customKey;

  if (hymnId) {
    const { data: hymn } = await supabase
      .from("hymns")
      .select("title, hymnal_number, musical_key")
      .eq("id", hymnId)
      .maybeSingle();

    if (hymn) {
      titleSnapshot = hymn.title;
      numberSnapshot = customNumber ?? hymn.hymnal_number;
      keySnapshot = customKey ?? hymn.musical_key;
    }
  }

  if (!titleSnapshot) {
    return {
      ok: false,
      message: "Selecione um hino do catálogo ou digite o nome do hino."
    };
  }

  const { data: existingHymns } = await supabase
    .from("service_hymns")
    .select("position")
    .eq("service_id", serviceId)
    .order("position", { ascending: false })
    .limit(1);

  const nextPos = ((existingHymns?.[0]?.position as number | undefined) ?? 0) + 1;

  const { error } = await supabase.from("service_hymns").insert({
    service_id: serviceId,
    hymn_id: hymnId,
    position: nextPos,
    title_snapshot: titleSnapshot,
    hymnal_number_snapshot: numberSnapshot,
    key_snapshot: keySnapshot,
    notes
  });

  if (error) {
    return { ok: false, message: `Erro ao adicionar hino: ${error.message}` };
  }

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/escalas");

  return {
    ok: true,
    message: `Hino "${titleSnapshot}" adicionado na posição ${nextPos}.`
  };
}

export async function removeScheduleHymnAction(
  serviceHymnId: string,
  serviceId: string
): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { error } = await supabase
    .from("service_hymns")
    .delete()
    .eq("id", serviceHymnId);

  if (error) {
    return { ok: false, message: `Erro ao remover hino: ${error.message}` };
  }

  // Reorganiza posições sequenciais (1, 2, 3...)
  const { data: remaining } = await supabase
    .from("service_hymns")
    .select("id")
    .eq("service_id", serviceId)
    .order("position", { ascending: true });

  if (remaining) {
    for (let i = 0; i < remaining.length; i++) {
      await supabase
        .from("service_hymns")
        .update({ position: i + 1 })
        .eq("id", remaining[i].id);
    }
  }

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/escalas");

  return { ok: true, message: "Hino removido do repertório desta escala." };
}

export async function moveScheduleHymnAction(
  serviceId: string,
  serviceHymnId: string,
  direction: "up" | "down"
): Promise<ActionResult> {
  await requireStaff("manage_schedules");
  const supabase = await createClient();

  const { data: list } = await supabase
    .from("service_hymns")
    .select("id, position")
    .eq("service_id", serviceId)
    .order("position", { ascending: true });

  if (!list || list.length < 2) {
    return { ok: true, message: "Ordem mantida." };
  }

  const idx = list.findIndex((item) => item.id === serviceHymnId);
  const swapIdx = direction === "up" ? idx - 1 : idx + 1;
  if (idx < 0 || swapIdx < 0 || swapIdx >= list.length) {
    return { ok: true, message: "Ordem mantida." };
  }

  const reordered = [...list];
  [reordered[idx], reordered[swapIdx]] = [reordered[swapIdx], reordered[idx]];

  // Usa posições temporárias negativas para evitar conflito com unique(service_id, position)
  for (let i = 0; i < reordered.length; i++) {
    await supabase
      .from("service_hymns")
      .update({ position: -(i + 1) })
      .eq("id", reordered[i].id);
  }
  for (let i = 0; i < reordered.length; i++) {
    await supabase
      .from("service_hymns")
      .update({ position: i + 1 })
      .eq("id", reordered[i].id);
  }

  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/escalas");

  return { ok: true, message: "Ordem dos hinos atualizada." };
}