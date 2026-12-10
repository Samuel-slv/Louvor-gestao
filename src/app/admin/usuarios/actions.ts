"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";

export type UserAdminActionResult = {
  ok: boolean;
  message: string;
};

const VALID_ROLES = new Set(["admin", "leader", "scheduler", "member"]);

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  admin: [
    "manage_schedules",
    "publish_schedules",
    "manage_substitutions",
    "manage_cancellations",
    "manage_members",
    "manage_groups",
    "manage_hymns",
    "manage_calendar",
    "manage_users",
    "manage_settings"
  ],
  leader: [
    "manage_schedules",
    "publish_schedules",
    "manage_substitutions",
    "manage_cancellations",
    "manage_members",
    "manage_groups",
    "manage_hymns",
    "manage_calendar"
  ],
  scheduler: [
    "manage_schedules",
    "manage_substitutions",
    "manage_hymns"
  ],
  member: []
};

export async function updateUserAccessAction(
  formData: FormData
): Promise<UserAdminActionResult> {
  const auth = await requireStaff("manage_users");

  const targetUserId = String(formData.get("user_id") ?? "").trim();
  const fullName = String(formData.get("full_name") ?? "").trim();
  const rawRole = String(formData.get("role") ?? "member").trim();
  const role = VALID_ROLES.has(rawRole) ? rawRole : "member";
  const isActive = formData.get("active") === "true";

  const selectedPermissions = formData
    .getAll("permissions")
    .map((v) => String(v).trim())
    .filter(Boolean);

  if (!targetUserId) {
    return { ok: false, message: "Usuário inválido." };
  }

  if (targetUserId === auth.userId && (role !== "admin" || !isActive)) {
    return {
      ok: false,
      message:
        "Por segurança, você não pode remover seu próprio perfil de Administrador ou desativar sua conta."
    };
  }

  const supabase = await createClient();

  const effectivePermissions =
    role === "admin"
      ? ROLE_DEFAULT_PERMISSIONS.admin
      : role === "member"
        ? []
        : selectedPermissions.length > 0
          ? selectedPermissions
          : ROLE_DEFAULT_PERMISSIONS[role] ?? [];

  // Lê colunas existentes do perfil para atualizar apenas o que o banco suporta
  const { data: currentProfile, error: fetchErr } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", targetUserId)
    .maybeSingle();

  if (fetchErr || !currentProfile) {
    return {
      ok: false,
      message: "Perfil do usuário não encontrado."
    };
  }

  const record = currentProfile as Record<string, unknown>;
  const updatePayload: Record<string, unknown> = {};

  if ("full_name" in record && fullName) {
    updatePayload.full_name = fullName;
  }
  if ("role" in record) {
    updatePayload.role = role;
  }
  if ("active" in record) {
    updatePayload.active = isActive;
  }
  if ("is_active" in record) {
    updatePayload.is_active = isActive;
  }
  if ("permissions" in record) {
    updatePayload.permissions = effectivePermissions;
  }

  const { error: updErr } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", targetUserId);

  if (updErr) {
    return {
      ok: false,
      message: `Erro ao atualizar permissões: ${updErr.message}`
    };
  }

  // Sincroniza tabela user_permissions / staff_permissions caso exista no schema
  const { error: delPermErr } = await supabase
    .from("user_permissions")
    .delete()
    .eq("user_id", targetUserId);

  if (!delPermErr && effectivePermissions.length > 0) {
    await supabase.from("user_permissions").insert(
      effectivePermissions.map((perm) => ({
        user_id: targetUserId,
        permission: perm
      }))
    );
  }

  const displayName =
    fullName || String(record.full_name ?? record.email ?? "Usuário");

  await logActivity({
    action: "update_user_access",
    entityType: "user",
    entityId: targetUserId,
    summary: `Atualizou perfil de ${displayName} para "${role}" (${isActive ? "Ativo" : "Inativo"}).`,
    details: {
      targetUserId,
      role,
      active: isActive,
      permissions: effectivePermissions
    }
  });

  revalidatePath("/admin/usuarios");
  revalidatePath("/admin/historico");

  return {
    ok: true,
    message: `Permissões de ${displayName} atualizadas com sucesso.`
  };
}