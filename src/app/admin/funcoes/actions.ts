"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";

export type ActionResult = {
  ok: boolean;
  message: string;
};

export async function createFunctionAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_functions");

  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim() || null;

  if (name.length < 2) {
    return { ok: false, message: "Informe o nome da função ou instrumento (mínimo 2 caracteres)." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("functions")
    .insert({ name, category, description, active: true })
    .select("id, name")
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Já existe uma função ou instrumento com esse nome." };
    }
    return { ok: false, message: `Erro ao cadastrar função: ${error.message}` };
  }

  await logActivity({
    action: "create_function",
    entityType: "function",
    entityId: data.id,
    summary: `Cadastrou a função/instrumento "${data.name}".`,
    details: { name: data.name, category }
  });

  revalidatePath("/admin/funcoes");
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");
  revalidatePath("/admin");

  return { ok: true, message: `Função "${data.name}" cadastrada com sucesso.` };
}

export async function updateFunctionAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_functions");

  const id = String(formData.get("id") ?? "").trim();
  const name = String(formData.get("name") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim() || null;
  const description = String(formData.get("description") ?? "").trim() || null;

  if (!id || name.length < 2) {
    return { ok: false, message: "Dados inválidos para atualizar a função." };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("functions")
    .update({ name, category, description })
    .eq("id", id);

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: "Já existe outra função ou instrumento com esse nome." };
    }
    return { ok: false, message: `Erro ao atualizar função: ${error.message}` };
  }

  await logActivity({
    action: "update_function",
    entityType: "function",
    entityId: id,
    summary: `Atualizou a função/instrumento "${name}".`,
    details: { name, category }
  });

  revalidatePath("/admin/funcoes");
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");

  return { ok: true, message: `Função "${name}" atualizada com sucesso.` };
}

export async function toggleFunctionActiveAction(
  id: string,
  name: string,
  nextActive: boolean
): Promise<ActionResult> {
  await requireStaff("manage_functions");

  const supabase = await createClient();
  const { error } = await supabase
    .from("functions")
    .update({ active: nextActive })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao alterar status: ${error.message}` };
  }

  await logActivity({
    action: nextActive ? "activate_function" : "deactivate_function",
    entityType: "function",
    entityId: id,
    summary: `${nextActive ? "Reativou" : "Desativou"} a função/instrumento "${name}".`
  });

  revalidatePath("/admin/funcoes");
  revalidatePath("/admin/grupos");
  revalidatePath("/admin/integrantes");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Função "${name}" ${nextActive ? "ativada" : "desativada"} com sucesso.`
  };
}