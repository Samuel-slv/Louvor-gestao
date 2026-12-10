import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { MembersClient, type MemberDetail } from "./MembersClient";

export default async function AdminMembersPage() {
  await requireStaff("manage_members");
  const supabase = await createClient();

  const [membersRes, groupsRes, functionsRes, gmRes, mfRes] = await Promise.all([
    supabase
      .from("members")
      .select("id, full_name, photo_url, phone, email, status, notes, active")
      .order("full_name", { ascending: true }),
    supabase
      .from("worship_groups")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("functions")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("group_members")
      .select("member_id, group_id, worship_groups(name)")
      .eq("active", true),
    supabase
      .from("member_functions")
      .select("member_id, function_id, is_primary, functions(name)")
  ]);

  const memberDetails: MemberDetail[] = (membersRes.data ?? []).map((m) => {
    const mGroups = (gmRes.data ?? []).filter((gm) => gm.member_id === m.id);
    const mFuncs = (mfRes.data ?? []).filter((mf) => mf.member_id === m.id);

    const primary = mFuncs.find((f) => f.is_primary);

    return {
      id: m.id,
      fullName: m.full_name,
      photoUrl: m.photo_url,
      phone: m.phone,
      email: m.email,
      status: (m.status as "active" | "inactive" | "unavailable") ?? "active",
      notes: m.notes,
      active: m.active,
      groupIds: mGroups.map((g) => g.group_id),
      groupNames: mGroups
        .map((g) => {
          const obj = Array.isArray(g.worship_groups)
            ? g.worship_groups[0]
            : g.worship_groups;
          return obj?.name ?? null;
        })
        .filter((n): n is string => Boolean(n)),
      functionIds: mFuncs.map((f) => f.function_id),
      functionNames: mFuncs
        .map((f) => {
          const obj = Array.isArray(f.functions) ? f.functions[0] : f.functions;
          return obj?.name ?? null;
        })
        .filter((n): n is string => Boolean(n)),
      primaryFunctionId: primary?.function_id ?? null
    };
  });

  return (
    <MembersClient
      members={memberDetails}
      groups={groupsRes.data ?? []}
      functions={functionsRes.data ?? []}
    />
  );
}