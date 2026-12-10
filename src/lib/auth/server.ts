import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type UserProfile = {
  id: string;
  full_name: string;
  email: string | null;
  role_id: string;
  role_name: string;
  active: boolean;
};

export type AuthContext = {
  userId: string;
  email: string | null;
  profile: UserProfile;
  permissions: Record<string, boolean>;
  isAdmin: boolean;
  isStaff: boolean;
  can: (permissionKey: string) => boolean;
};

const STAFF_ROLES = new Set(["admin", "leader", "scheduler"]);

export async function getCurrentAuthContext(): Promise<AuthContext | null> {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("id, full_name, email, role_id, active, roles(name)")
    .eq("id", user.id)
    .maybeSingle();

  if (!profileRow) {
    return null;
  }

  const roleRelation = Array.isArray(profileRow.roles)
    ? profileRow.roles[0]
    : profileRow.roles;

  const profile: UserProfile = {
    id: profileRow.id,
    full_name: profileRow.full_name,
    email: profileRow.email ?? user.email ?? null,
    role_id: profileRow.role_id,
    role_name: roleRelation?.name ?? profileRow.role_id,
    active: profileRow.active
  };

  const { data: permRows } = await supabase
    .from("role_permissions")
    .select("permission_key, allowed")
    .eq("role_id", profile.role_id);

  const permissions: Record<string, boolean> = {};
  for (const row of permRows ?? []) {
    permissions[row.permission_key] = Boolean(row.allowed);
  }

  const isAdmin = profile.active && profile.role_id === "admin";
  const isStaff = profile.active && STAFF_ROLES.has(profile.role_id);

  const can = (permissionKey: string) => {
    if (!profile.active) return false;
    if (isAdmin) return true;
    return Boolean(permissions[permissionKey]);
  };

  return {
    userId: user.id,
    email: user.email ?? null,
    profile,
    permissions,
    isAdmin,
    isStaff,
    can
  };
}

export async function requireStaff(requiredPermission?: string): Promise<AuthContext> {
  const auth = await getCurrentAuthContext();

  if (!auth) {
    redirect("/login?next=/admin");
  }

  if (!auth.isStaff) {
    redirect("/escalas?aviso=acesso_restrito");
  }

  if (requiredPermission && !auth.can(requiredPermission)) {
    redirect("/admin?erro=sem_permissao");
  }

  return auth;
}

export async function logActivity(params: {
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  details?: Record<string, unknown>;
}) {
  const supabase = await createClient();
  const auth = await getCurrentAuthContext();

  await supabase.from("activity_logs").insert({
    actor_id: auth?.userId ?? null,
    actor_name: auth?.profile.full_name ?? "Sistema",
    action: params.action,
    entity_type: params.entityType,
    entity_id: params.entityId ?? null,
    summary: params.summary,
    details: params.details ?? {}
  });
}