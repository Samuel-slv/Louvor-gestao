"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";
import { formatDateBR } from "@/lib/calendar/recurrence";

export type CancellationActionResult = {
  ok: boolean;
  message: string;
};

const VALID_CATEGORIES = new Set([
  "Evento especial / Congresso",
  "Culto unificado / Rede",
  "Feriado / Recesso",
  "Manutenção / Problema estrutural",
  "Clima / Força maior",
  "Outro motivo"
]);

export async function cancelServiceAction(
  formData: FormData
): Promise<CancellationActionResult> {
  await requireStaff("manage_cancellations");

  const serviceId = String(formData.get("service_id") ?? "").trim();
  const rawCategory = String(formData.get("category") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim();

  if (!serviceId) {
    return { ok: false, message: "Selecione o culto que será cancelado." };
  }

  if (!reason) {
    return {
      ok: false,
      message: "Informe o motivo do cancelamento para registro."
    };
  }

  const category = VALID_CATEGORIES.has(rawCategory)
    ? rawCategory
    : "Outro motivo";

  const supabase = await createClient();

  const { data: svc } = await supabase
    .from("services")
    .select("id, title, service_date, status")
    .eq("id", serviceId)
    .maybeSingle();

  if (!svc) {
    return { ok: false, message: "Culto não encontrado." };
  }

  if (svc.status === "cancelled") {
    return { ok: false, message: "Este culto já está cancelado." };
  }

  const formattedReason = `[${category}] ${reason}`;

  const { error } = await supabase
    .from("services")
    .update({
      status: "cancelled",
      cancellation_reason: formattedReason
    })
    .eq("id", serviceId);

  if (error) {
    return {
      ok: false,
      message: `Erro ao cancelar culto: ${error.message}`
    };
  }

  await logActivity({
    action: "cancel_service",
    entityType: "service",
    entityId: serviceId,
    summary: `Cancelou o culto "${svc.title}" de ${formatDateBR(svc.service_date)} (${category}).`,
    details: {
      serviceId,
      serviceDate: svc.service_date,
      previousStatus: svc.status,
      category,
      reason
    }
  });

  revalidatePath("/admin/cancelamentos");
  revalidatePath("/admin/escalas");
  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/substituicoes");
  revalidatePath("/admin/historico");
  revalidatePath("/admin");
  revalidatePath("/escalas");

  return {
    ok: true,
    message: `Culto "${svc.title}" (${formatDateBR(svc.service_date)}) cancelado e arquivado com sucesso.`
  };
}

export async function restoreServiceAction(
  serviceId: string,
  targetStatus: "draft" | "published" = "draft"
): Promise<CancellationActionResult> {
  const auth = await requireStaff("manage_cancellations");

  const resolvedStatus =
    targetStatus === "published" && auth.can("publish_schedules")
      ? "published"
      : "draft";

  const supabase = await createClient();

  const { data: svc } = await supabase
    .from("services")
    .select("id, title, service_date, status")
    .eq("id", serviceId)
    .maybeSingle();

  if (!svc) {
    return { ok: false, message: "Culto não encontrado." };
  }

  if (svc.status !== "cancelled") {
    return { ok: false, message: "Este culto não está cancelado." };
  }

  const { error } = await supabase
    .from("services")
    .update({
      status: resolvedStatus,
      cancellation_reason: null
    })
    .eq("id", serviceId);

  if (error) {
    return {
      ok: false,
      message: `Erro ao restaurar culto: ${error.message}`
    };
  }

  const statusLabel =
    resolvedStatus === "published" ? "Publicada" : "Rascunho";

  await logActivity({
    action: "restore_service",
    entityType: "service",
    entityId: serviceId,
    summary: `Restaurou o culto "${svc.title}" de ${formatDateBR(svc.service_date)} como ${statusLabel}.`,
    details: {
      serviceId,
      serviceDate: svc.service_date,
      restoredStatus: resolvedStatus
    }
  });

  revalidatePath("/admin/cancelamentos");
  revalidatePath("/admin/escalas");
  revalidatePath(`/admin/escalas/${serviceId}`);
  revalidatePath("/admin/substituicoes");
  revalidatePath("/admin/historico");
  revalidatePath("/admin");
  revalidatePath("/escalas");

  return {
    ok: true,
    message: `Culto "${svc.title}" (${formatDateBR(svc.service_date)}) restaurado como ${statusLabel}.`
  };
}