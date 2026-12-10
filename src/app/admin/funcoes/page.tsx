import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { FunctionsClient, type FunctionRow } from "./FunctionsClient";

export default async function AdminFunctionsPage() {
  await requireStaff("manage_functions");
  const supabase = await createClient();

  const [fnRes, mfRes] = await Promise.all([
    supabase
      .from("functions")
      .select("id, name, category, description, active")
      .order("name", { ascending: true }),
    supabase
      .from("member_functions")
      .select("function_id, members!inner(active)")
  ]);

  const counts = new Map<string, number>();
  for (const row of mfRes.data ?? []) {
    const memberObj = Array.isArray(row.members) ? row.members[0] : row.members;
    if (memberObj?.active) {
      counts.set(row.function_id, (counts.get(row.function_id) ?? 0) + 1);
    }
  }

  const rows: FunctionRow[] = (fnRes.data ?? []).map((fn) => ({
    id: fn.id,
    name: fn.name,
    category: fn.category,
    description: fn.description,
    active: fn.active,
    memberCount: counts.get(fn.id) ?? 0
  }));

  return <FunctionsClient initialFunctions={rows} />;
}