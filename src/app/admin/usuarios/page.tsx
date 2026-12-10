import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { UsuariosClient, type ManagedUserItem } from "./UsuariosClient";

const VALID_ROLES = new Set(["admin", "leader", "scheduler", "member"]);

export default async function UsuariosPage() {
  const auth = await requireStaff("manage_users");
  const supabase = await createClient();

  const [profilesRes, permsRes] = await Promise.all([
    supabase.from("profiles").select("*").order("created_at", { ascending: true }),
    supabase.from("user_permissions").select("user_id, permission")
  ]);

  const permsByUser = new Map<string, string[]>();
  if (!permsRes.error && permsRes.data) {
    for (const row of permsRes.data) {
      const list = permsByUser.get(row.user_id) ?? [];
      list.push(row.permission);
      permsByUser.set(row.user_id, list);
    }
  }

  const users: ManagedUserItem[] = (profilesRes.data ?? []).map((raw) => {
    const r = raw as Record<string, unknown>;
    const id = String(r.id);
    const rawRole = String(r.role ?? "member");
    const role = (
      VALID_ROLES.has(rawRole) ? rawRole : "member"
    ) as ManagedUserItem["role"];

    const inlinePerms = Array.isArray(r.permissions)
      ? (r.permissions as string[])
      : permsByUser.get(id) ?? [];

    const activeFlag =
      r.active !== undefined
        ? Boolean(r.active)
        : r.is_active !== undefined
          ? Boolean(r.is_active)
          : true;

    return {
      id,
      fullName: String(r.full_name ?? r.name ?? "Usuário"),
      email: String(r.email ?? ""),
      role,
      active: activeFlag,
      permissions: inlinePerms
    };
  });

  return <UsuariosClient users={users} currentUserId={auth.userId} />;
}