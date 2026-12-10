import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { GroupsClient, type GroupDetail } from "./GroupsClient";

export default async function AdminGroupsPage() {
  await requireStaff("manage_groups");
  const supabase = await createClient();

  const [groupsRes, reqsRes, gmRes, functionsRes, membersRes, mfRes] =
    await Promise.all([
      supabase
        .from("worship_groups")
        .select("id, name, description, active")
        .order("name", { ascending: true }),
      supabase
        .from("group_function_requirements")
        .select("id, group_id, function_id, required_count, optional, functions(name)"),
      supabase
        .from("group_members")
        .select("group_id, member_id, members(id, full_name, status, active)")
        .eq("active", true),
      supabase
        .from("functions")
        .select("id, name")
        .eq("active", true)
        .order("name", { ascending: true }),
      supabase
        .from("members")
        .select("id, full_name")
        .eq("active", true)
        .order("full_name", { ascending: true }),
      supabase
        .from("member_functions")
        .select("member_id, functions(name)")
    ]);

  const memberFunctionsMap = new Map<string, string[]>();
  for (const row of mfRes.data ?? []) {
    const fnObj = Array.isArray(row.functions) ? row.functions[0] : row.functions;
    if (fnObj?.name) {
      const list = memberFunctionsMap.get(row.member_id) ?? [];
      list.push(fnObj.name);
      memberFunctionsMap.set(row.member_id, list);
    }
  }

  const groupDetails: GroupDetail[] = (groupsRes.data ?? []).map((g) => {
    const requirements = (reqsRes.data ?? [])
      .filter((r) => r.group_id === g.id)
      .map((r) => {
        const fnObj = Array.isArray(r.functions) ? r.functions[0] : r.functions;
        return {
          id: r.id,
          functionId: r.function_id,
          functionName: fnObj?.name ?? "Função",
          requiredCount: r.required_count,
          optional: r.optional
        };
      });

    const members = (gmRes.data ?? [])
      .filter((gm) => gm.group_id === g.id)
      .map((gm) => {
        const mObj = Array.isArray(gm.members) ? gm.members[0] : gm.members;
        if (!mObj || !mObj.active) return null;
        return {
          memberId: mObj.id,
          fullName: mObj.full_name,
          status: mObj.status,
          functions: memberFunctionsMap.get(mObj.id) ?? []
        };
      })
      .filter((item): item is NonNullable<typeof item> => item !== null)
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "pt-BR"));

    return {
      id: g.id,
      name: g.name,
      description: g.description,
      active: g.active,
      requirements,
      members
    };
  });

  return (
    <GroupsClient
      groups={groupDetails}
      availableFunctions={functionsRes.data ?? []}
      availableMembers={(membersRes.data ?? []).map((m) => ({
        id: m.id,
        name: m.full_name
      }))}
    />
  );
}