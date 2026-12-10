"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";

export type ActionResult = {
  ok: boolean;
  message: string;
};

const VALID_STATUSES = new Set(["active", "inactive", "unavailable"]);

export async function saveMemberAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_members");

  const id = String(formData.get("id") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const photoUrl = String(formData.get("photo_url") ?? "").trim() || null;
  const phone = String(formData.get("phone") ?? "").trim() || null;
  const email = String(formData.get("email") ?? "").trim() || null;
  const status = String(formData.get("status") ?? "active").trim();
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const primaryFunctionId = String(formData.get("primary_function_id") ?? "").trim();

  const groupIds = formData
    .getAll("group_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);

  const functionIds = formData
    .getAll("function_ids")
    .map((v) => String(v).trim())
    .filter(Boolean);

  if (fullName.length < 2) {
    return { ok: false, message: "Informe o nome completo do integrante." };
  }

  if (!VALID_STATUSES.has(status)) {
    return { ok: false, message: "Situação inválida selecionada." };
  }

  if (photoUrl && !/^https?:\/\//i.test(photoUrl)) {
    return { ok: false, message: "A URL da foto deve começar com http:// ou https://." };
  }

  const supabase = await createClient();
  let memberId = id;

  if (!memberId) {
    const { data, error } = await supabase
      .from("members")
      .insert({
        full_name: fullName,
        photo_url: photoUrl,
        phone,
        email,
        status,
        notes,
        active: true
      })
      .select("id")
      .single();

    if (error || !data) {
      return { ok: false, message: `Erro ao cadastrar integrante: ${error?.message}` };
    }
    memberId = data.id;
  } else {
    const { error } = await supabase
      .from("members")
      .update({
        full_name: fullName,
        photo_url: photoUrl,
        phone,
        email,
        status,
        notes,
        updated_at: new Date().toISOString()
      })
      .eq("id", memberId);

    if (error) {
      return { ok: false, message: `Erro ao atualizar integrante: ${error.message}` };
    }
  }

  // Sincronizar grupos
  const { data: existingGroups } = await supabase
    .from("group_members")
    .select("group_id")
    .eq("member_id", memberId);

  const existingGroupSet = new Set((existingGroups ?? []).map((g) => g.group_id));
  const targetGroupSet = new Set(groupIds);

  const groupsToRemove = [...existingGroupSet].filter((gid) => !targetGroupSet.has(gid));
  if (groupsToRemove.length > 0) {
    await supabase
      .from("group_members")
      .delete()
      .eq("member_id", memberId)
      .in("group_id", groupsToRemove);
  }

  if (groupIds.length > 0) {
    await supabase.from("group_members").upsert(
      groupIds.map((gid) => ({
        group_id: gid,
        member_id: memberId,
        active: true
      })),
      { onConflict: "group_id,member_id" }
    );
  }

  // Sincronizar funções musicais
  await supabase.from("member_functions").delete().eq("member_id", memberId);

  if (functionIds.length > 0) {
    const chosenPrimary = functionIds.includes(primaryFunctionId)
      ? primaryFunctionId
      : functionIds[0];

    await supabase.from("member_functions").insert(
      functionIds.map((fid) => ({
        member_id: memberId,
        function_id: fid,
        is_primary: fid === chosenPrimary
      }))
    );
  }

  await logActivity({
    action: id ? "update_member" : "create_member",
    entityType: "member",
    entityId: memberId,
    summary: `${id ? "Atualizou" : "Cadastrou"} o integrante "${fullName}".`,
    details: { fullName, status, groupCount: groupIds.length, functionCount: functionIds.length }
  });

  revalidatePath("/admin/integrantes");
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/funcoes");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Integrante "${fullName}" ${id ? "atualizado" : "cadastrado"} com sucesso.`
  };
}

export async function updateMemberStatusAction(
  memberId: string,
  fullName: string,
  status: "active" | "inactive" | "unavailable"
): Promise<ActionResult> {
  await requireStaff("manage_members");
  const supabase = await createClient();

  const { error } = await supabase
    .from("members")
    .update({ status, updated_at: new Date().toISOString() })
    .eq("id", memberId);

  if (error) {
    return { ok: false, message: `Erro ao atualizar situação: ${error.message}` };
  }

  const label =
    status === "active"
      ? "Ativo"
      : status === "unavailable"
      ? "Indisponível"
      : "Inativo";

  await logActivity({
    action: "update_member_status",
    entityType: "member",
    entityId: memberId,
    summary: `Alterou a situação de "${fullName}" para ${label}.`
  });

  revalidatePath("/admin/integrantes");
  revalidatePath("/admin/grupos");
  return { ok: true, message: `Situação de "${fullName}" alterada para ${label}.` };
}

export async function archiveMemberAction(
  memberId: string,
  fullName: string
): Promise<ActionResult> {
  await requireStaff("manage_members");
  const supabase = await createClient();
  const now = new Date().toISOString();

  const { error } = await supabase
    .from("members")
    .update({
      active: false,
      status: "inactive",
      archived_at: now,
      updated_at: now
    })
    .eq("id", memberId);

  if (error) {
    return { ok: false, message: `Erro ao arquivar integrante: ${error.message}` };
  }

  await supabase
    .from("group_members")
    .update({ active: false })
    .eq("member_id", memberId);

  await logActivity({
    action: "archive_member",
    entityType: "member",
    entityId: memberId,
    summary: `Arquivou logicamente o integrante "${fullName}" (histórico preservado).`
  });

  revalidatePath("/admin/integrantes");
  revalidatePath("/admin/grupos");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Integrante "${fullName}" arquivado. Todo o histórico de escalas foi preservado.`
  };
}

export async function restoreMemberAction(
  memberId: string,
  fullName: string
): Promise<ActionResult> {
  await requireStaff("manage_members");
  const supabase = await createClient();

  const { error } = await supabase
    .from("members")
    .update({
      active: true,
      status: "active",
      archived_at: null,
      updated_at: new Date().toISOString()
    })
    .eq("id", memberId);

  if (error) {
    return { ok: false, message: `Erro ao restaurar integrante: ${error.message}` };
  }

  await supabase
    .from("group_members")
    .update({ active: true })
    .eq("member_id", memberId);

  await logActivity({
    action: "restore_member",
    entityType: "member",
    entityId: memberId,
    summary: `Restaurou o integrante "${fullName}" para o cadastro ativo.`
  });

  revalidatePath("/admin/integrantes");
  revalidatePath("/admin/grupos");
  revalidatePath("/admin");

  return { ok: true, message: `Integrante "${fullName}" restaurado com sucesso.` };
}