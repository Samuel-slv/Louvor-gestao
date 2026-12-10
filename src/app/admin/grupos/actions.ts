"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";

export type ActionResult = {
  ok: boolean;
  message: string;
};

export async function createGroupAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_groups");

  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;

  if (name.length < 2) {
    return { ok: false, message: "Informe o nome do grupo (mínimo 2 caracteres)." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("worship_groups")
    .insert({ name, description, active: true })
    .select("id, name")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Já existe um grupo de louvor com esse nome." };
    }
    return { ok: false, message: `Erro ao criar grupo: ${error.message}` };
  }

  await logActivity({
    action: "create_group",
    entityType: "worship_group",
    entityId: data.id,
    summary: `Criou o grupo de louvor "${data.name}".`,
    details: { name: data.name, description }
  });

  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");
  revalidatePath("/admin");

  return { ok: true, message: `Grupo "${data.name}" criado com sucesso.` };
}

export async function updateGroupAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_groups");

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;

  if (!id || name.length < 2) {
    return { ok: false, message: "Dados inválidos para editar o grupo." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("worship_groups")
    .update({ name, description, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Já existe outro grupo com esse nome." };
    }
    return { ok: false, message: `Erro ao atualizar grupo: ${error.message}` };
  }

  await logActivity({
    action: "update_group",
    entityType: "worship_group",
    entityId: id,
    summary: `Alterou o grupo de louvor "${name}".`,
    details: { name, description }
  });

  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");

  return { ok: true, message: `Grupo "${name}" atualizado com sucesso.` };
}

export async function toggleGroupActiveAction(
  id: string,
  name: string,
  nextActive: boolean
): Promise<ActionResult> {
  await requireStaff("manage_groups");

  const supabase = await createClient();
  const { error } = await supabase
    .from("worship_groups")
    .update({ active: nextActive, updated_at: new Date().toISOString() })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao alterar situação do grupo: ${error.message}` };
  }

  await logActivity({
    action: nextActive ? "activate_group" : "deactivate_group",
    entityType: "worship_group",
    entityId: id,
    summary: `${nextActive ? "Ativou" : "Desativou"} o grupo "${name}".`
  });

  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Grupo "${name}" ${nextActive ? "ativado" : "desativado"} com sucesso.`
  };
}

export async function deleteGroupAction(id: string, name: string): Promise<ActionResult> {
  await requireStaff("manage_groups");
  const supabase = await createClient();

  const [servicesRes, assignRes, subSourceRes, subServedRes] = await Promise.all([
    supabase.from("services").select("*", { count: "exact", head: true }).eq("group_id", id),
    supabase.from("service_assignments").select("*", { count: "exact", head: true }).eq("source_group_id", id),
    supabase.from("substitutions").select("*", { count: "exact", head: true }).eq("source_group_id", id),
    supabase.from("substitutions").select("*", { count: "exact", head: true }).eq("served_group_id", id)
  ]);

  const totalHistory =
    (servicesRes.count ?? 0) +
    (assignRes.count ?? 0) +
    (subSourceRes.count ?? 0) +
    (subServedRes.count ?? 0);

  if (totalHistory > 0) {
    return {
      ok: false,
      message: `O grupo "${name}" possui ${totalHistory} registro(s) no histórico de cultos/substituições e não pode ser excluído. Use a opção "Desativar" para preservar o histórico.`
    };
  }

  await supabase.from("group_members").delete().eq("group_id", id);
  const { error } = await supabase.from("worship_groups").delete().eq("id", id);

  if (error) {
    return { ok: false, message: `Não foi possível excluir o grupo: ${error.message}` };
  }

  await logActivity({
    action: "delete_group",
    entityType: "worship_group",
    entityId: id,
    summary: `Excluiu o grupo sem histórico "${name}".`
  });

  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");
  revalidatePath("/admin");

  return { ok: true, message: `Grupo "${name}" excluído com sucesso.` };
}

export async function saveGroupRequirementAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_groups");

  const groupId = String(formData.get("group_id") ?? "").trim();
  const functionId = String(formData.get("function_id") ?? "").trim();
  const requiredCount = Number(formData.get("required_count") ?? 1);
  const optional = formData.get("optional") === "true";

  if (!groupId || !functionId || Number.isNaN(requiredCount) || requiredCount < 0 || requiredCount > 50) {
    return { ok: false, message: "Informe uma função válida e quantidade entre 0 e 50." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("group_function_requirements")
    .upsert(
      {
        group_id: groupId,
        function_id: functionId,
        required_count: requiredCount,
        optional
      },
      { onConflict: "group_id,function_id" }
    );

  if (error) {
    return { ok: false, message: `Erro ao salvar requisito de função: ${error.message}` };
  }

  await logActivity({
    action: "update_group_requirements",
    entityType: "worship_group",
    entityId: groupId,
    summary: `Configurou quantidade de função (${requiredCount}x) no grupo.`,
    details: { groupId, functionId, requiredCount, optional }
  });

  revalidatePath("/admin/grupos");
  return { ok: true, message: "Requisito de função salvo para o grupo." };
}

export async function removeGroupRequirementAction(reqId: string): Promise<ActionResult> {
  await requireStaff("manage_groups");
  const supabase = await createClient();

  const { error } = await supabase
    .from("group_function_requirements")
    .delete()
    .eq("id", reqId);

  if (error) {
    return { ok: false, message: `Erro ao remover requisito: ${error.message}` };
  }

  revalidatePath("/admin/grupos");
  return { ok: true, message: "Requisito removido do grupo." };
}

export async function linkMemberToGroupAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_members");

  const groupId = String(formData.get("group_id") ?? "").trim();
  const memberId = String(formData.get("member_id") ?? "").trim();

  if (!groupId || !memberId) {
    return { ok: false, message: "Selecione um integrante para vincular." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("group_members")
    .upsert(
      { group_id: groupId, member_id: memberId, active: true },
      { onConflict: "group_id,member_id" }
    );

  if (error) {
    return { ok: false, message: `Erro ao vincular integrante: ${error.message}` };
  }

  await logActivity({
    action: "link_group_member",
    entityType: "worship_group",
    entityId: groupId,
    summary: "Vinculou integrante a um grupo de louvor.",
    details: { groupId, memberId }
  });

  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");
  return { ok: true, message: "Integrante vinculado ao grupo." };
}

export async function unlinkMemberFromGroupAction(
  groupId: string,
  memberId: string
): Promise<ActionResult> {
  await requireStaff("manage_members");
  const supabase = await createClient();

  const { error } = await supabase
    .from("group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("member_id", memberId);

  if (error) {
    return { ok: false, message: `Erro ao desvincular integrante: ${error.message}` };
  }

  await logActivity({
    action: "unlink_group_member",
    entityType: "worship_group",
    entityId: groupId,
    summary: "Removeu integrante da equipe do grupo (cadastro geral preservado).",
    details: { groupId, memberId }
  });

  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");
  return { ok: true, message: "Integrante removido deste grupo (mantido no cadastro geral)." };
}