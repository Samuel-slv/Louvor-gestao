"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";
import { formatDateBR } from "@/lib/calendar/recurrence";

export type AffectedServiceAlert = {
  serviceId: string;
  serviceDate: string;
  startsAt: string | null;
  title: string;
  assignmentId: string;
  functionName: string | null;
};

export type SubstitutionActionResult = {
  ok: boolean;
  message: string;
  affectedServices?: AffectedServiceAlert[];
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_UNAVAIL_TYPES = new Set(["unavailable", "vacation", "absence"]);

export async function registerDirectSubstitutionAction(
  formData: FormData
): Promise<SubstitutionActionResult> {
  await requireStaff("manage_substitutions");

  const serviceId = String(formData.get("service_id") ?? "").trim();
  const assignmentId = String(formData.get("assignment_id") ?? "").trim();
  const substituteMemberId = String(formData.get("substitute_member_id") ?? "").trim();
  const functionIdInput = String(formData.get("function_id") ?? "").trim() || null;
  const reason = String(formData.get("reason") ?? "").trim() || null;

  if (!serviceId || !assignmentId || !substituteMemberId) {
    return {
      ok: false,
      message: "Selecione o culto, o integrante que vai sair e quem vai cobrir."
    };
  }

  const supabase = await createClient();

  const [svcRes, assignRes, subMemberRes] = await Promise.all([
    supabase
      .from("services")
      .select("id, title, service_date, starts_at, group_id, status")
      .eq("id", serviceId)
      .maybeSingle(),
    supabase
      .from("service_assignments")
      .select(
        "id, member_id, function_id, source_group_id, status, members!service_assignments_member_id_fkey(full_name)"
      )
      .eq("id", assignmentId)
      .eq("service_id", serviceId)
      .maybeSingle(),
    supabase
      .from("members")
      .select("id, full_name, active")
      .eq("id", substituteMemberId)
      .maybeSingle()
  ]);

  if (!svcRes.data) {
    return { ok: false, message: "Escala não encontrada." };
  }

  if (svcRes.data.status === "cancelled") {
    return {
      ok: false,
      message: "Este culto está cancelado. Não é possível registrar substituição."
    };
  }

  if (!assignRes.data) {
    return { ok: false, message: "Participante escalado não encontrado nesta data." };
  }

  if (!subMemberRes.data || !subMemberRes.data.active) {
    return { ok: false, message: "Integrante substituto inválido ou inativo." };
  }

  const absentMemberId = assignRes.data.member_id;
  if (absentMemberId && absentMemberId === substituteMemberId) {
    return {
      ok: false,
      message: "O substituto deve ser diferente do integrante que está saindo."
    };
  }

  const absentMemberObj = Array.isArray(assignRes.data.members)
    ? assignRes.data.members[0]
    : assignRes.data.members;
  const absentName = absentMemberObj?.full_name ?? "Integrante";
  const substituteName = subMemberRes.data.full_name;
  const effectiveFunctionId = functionIdInput ?? assignRes.data.function_id ?? null;

  // 1. Marca o registro original como 'substituted' para manter o histórico intacto
  const { error: updateOrigErr } = await supabase
    .from("service_assignments")
    .update({
      status: "substituted",
      notes: reason
        ? `Substituído por ${substituteName} (${reason})`
        : `Substituído por ${substituteName}`
    })
    .eq("id", assignmentId);

  if (updateOrigErr) {
    return {
      ok: false,
      message: `Erro ao atualizar escala original: ${updateOrigErr.message}`
    };
  }

  // 2. Insere o substituto apenas nesta escala específica
  const { error: insertNewErr } = await supabase
    .from("service_assignments")
    .insert({
      service_id: serviceId,
      member_id: substituteMemberId,
      function_id: effectiveFunctionId,
      source_group_id: assignRes.data.source_group_id ?? svcRes.data.group_id,
      is_substitute: true,
      substituted_member_id: absentMemberId,
      status: "confirmed",
      notes: reason
        ? `Substituindo ${absentName} — ${reason}`
        : `Substituindo ${absentName}`
    });

  if (insertNewErr) {
    return {
      ok: false,
      message: `Erro ao escalar substituto: ${insertNewErr.message}`
    };
  }

  // 3. Registra no histórico de substituições
  const { error: subLogErr } = await supabase.from("substitutions").insert({
    service_id: serviceId,
    assignment_id: assignmentId,
    substitution_type: "direct",
    absent_member_id: absentMemberId,
    substitute_member_id: substituteMemberId,
    function_id: effectiveFunctionId,
    reason
  });

  if (subLogErr) {
    return {
      ok: false,
      message: `Substituição aplicada na escala, mas houve erro ao gravar histórico: ${subLogErr.message}`
    };
  }

  await logActivity({
    action: "register_substitution",
    entityType: "service",
    entityId: serviceId,
    summary: `Substituição em ${formatDateBR(svcRes.data.service_date)}: ${substituteName} entrou no lugar de ${absentName}.`,
    details: {
      serviceId,
      absentMemberId,
      substituteMemberId,
      functionId: effectiveFunctionId,
      reason
    }
  });

  revalidatePath("/admin/substituicoes");
  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/admin");
  revalidatePath("/escalas");

  return {
    ok: true,
    message: `Substituição confirmada: ${substituteName} cobrirá ${absentName} em ${formatDateBR(svcRes.data.service_date)}.`
  };
}

export async function undoSubstitutionAction(
  substitutionId: string
): Promise<SubstitutionActionResult> {
  await requireStaff("manage_substitutions");
  const supabase = await createClient();

  const { data: sub } = await supabase
    .from("substitutions")
    .select(
      "id, service_id, assignment_id, absent_member_id, substitute_member_id"
    )
    .eq("id", substitutionId)
    .maybeSingle();

  if (!sub) {
    return { ok: false, message: "Registro de substituição não encontrado." };
  }

  // Restaura o escalado original para confirmado
  if (sub.assignment_id) {
    await supabase
      .from("service_assignments")
      .update({ status: "confirmed", notes: null })
      .eq("id", sub.assignment_id);
  }

  // Remove a linha temporária do substituto nesta escala
  let deleteQuery = supabase
    .from("service_assignments")
    .delete()
    .eq("service_id", sub.service_id)
    .eq("member_id", sub.substitute_member_id)
    .eq("is_substitute", true);

  if (sub.absent_member_id) {
    deleteQuery = deleteQuery.eq("substituted_member_id", sub.absent_member_id);
  }

  await deleteQuery;

  const { error } = await supabase
    .from("substitutions")
    .delete()
    .eq("id", substitutionId);

  if (error) {
    return { ok: false, message: `Erro ao desfazer substituição: ${error.message}` };
  }

  await logActivity({
    action: "undo_substitution",
    entityType: "service",
    entityId: sub.service_id,
    summary: "Desfez uma substituição e restaurou o integrante original na escala."
  });

  revalidatePath("/admin/substituicoes");
  revalidatePath(`/admin/escalas/${sub.service_id}`);
  revalidatePath("/admin/escalas");
  revalidatePath("/escalas");

  return {
    ok: true,
    message: "Substituição desfeita e integrante original restaurado na escala."
  };
}

export async function createUnavailabilityAction(
  formData: FormData
): Promise<SubstitutionActionResult> {
  const auth = await requireStaff("manage_members");

  const memberId = String(formData.get("member_id") ?? "").trim();
  const unavailabilityType = String(
    formData.get("unavailability_type") ?? "unavailable"
  ).trim();
  const startDate = String(formData.get("start_date") ?? "").trim();
  const rawEndDate = String(formData.get("end_date") ?? "").trim();
  const endDate = rawEndDate || startDate;
  const reason = String(formData.get("reason") ?? "").trim() || null;

  if (!memberId || !ISO_DATE_RE.test(startDate) || !ISO_DATE_RE.test(endDate)) {
    return {
      ok: false,
      message: "Selecione o integrante e informe uma data válida."
    };
  }

  if (endDate < startDate) {
    return {
      ok: false,
      message: "A data final não pode ser anterior à data inicial."
    };
  }

  if (!VALID_UNAVAIL_TYPES.has(unavailabilityType)) {
    return { ok: false, message: "Tipo de registro inválido." };
  }

  const supabase = await createClient();

  const { data: member } = await supabase
    .from("members")
    .select("full_name")
    .eq("id", memberId)
    .maybeSingle();

  const { error } = await supabase.from("member_unavailabilities").insert({
    member_id: memberId,
    unavailability_type: unavailabilityType,
    start_date: startDate,
    end_date: endDate,
    reason,
    registered_by: auth.userId
  });

  if (error) {
    return {
      ok: false,
      message: `Erro ao registrar indisponibilidade: ${error.message}`
    };
  }

  // Verifica se o integrante já está escalado nesse período para avisar na hora
  const { data: conflicts } = await supabase
    .from("service_assignments")
    .select(
      "id, functions(name), services!inner(id, service_date, starts_at, title, status)"
    )
    .eq("member_id", memberId)
    .eq("status", "confirmed")
    .neq("services.status", "cancelled")
    .gte("services.service_date", startDate)
    .lte("services.service_date", endDate);

  const affectedServices: AffectedServiceAlert[] = (conflicts ?? []).map((c) => {
    const svcObj = Array.isArray(c.services) ? c.services[0] : c.services;
    const fnObj = Array.isArray(c.functions) ? c.functions[0] : c.functions;
    return {
      serviceId: svcObj.id,
      serviceDate: svcObj.service_date,
      startsAt: svcObj.starts_at,
      title: svcObj.title,
      assignmentId: c.id,
      functionName: fnObj?.name ?? null
    };
  });

  const memberName = member?.full_name ?? "Integrante";
  const periodLabel =
    startDate === endDate
      ? formatDateBR(startDate)
      : `${formatDateBR(startDate)} a ${formatDateBR(endDate)}`;

  await logActivity({
    action: "create_unavailability",
    entityType: "member",
    entityId: memberId,
    summary: `Registrou indisponibilidade de ${memberName} (${periodLabel}).`,
    details: { memberId, unavailabilityType, startDate, endDate, reason }
  });

  revalidatePath("/admin/substituicoes");
  revalidatePath("/admin/escalas");
  revalidatePath("/admin/gerar-escalas");

  return {
    ok: true,
    affectedServices,
    message:
      affectedServices.length > 0
        ? `Indisponibilidade registrada para ${memberName} (${periodLabel}). Atenção: ele(a) já estava escalado(a) em ${affectedServices.length} culto(s) nesse período!`
        : `Indisponibilidade registrada para ${memberName} (${periodLabel}).`
  };
}

export async function deleteUnavailabilityAction(
  id: string
): Promise<SubstitutionActionResult> {
  await requireStaff("manage_members");
  const supabase = await createClient();

  const { error } = await supabase
    .from("member_unavailabilities")
    .delete()
    .eq("id", id);

  if (error) {
    return {
      ok: false,
      message: `Erro ao remover indisponibilidade: ${error.message}`
    };
  }

  await logActivity({
    action: "delete_unavailability",
    entityType: "member_unavailability",
    entityId: id,
    summary: "Removeu um registro de indisponibilidade/férias."
  });

  revalidatePath("/admin/substituicoes");
  revalidatePath("/admin/escalas");

  return { ok: true, message: "Registro de indisponibilidade removido." };
}