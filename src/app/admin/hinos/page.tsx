import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { HymnsClient, type HymnRow } from "./HymnsClient";

export default async function AdminHymnsPage() {
  const auth = await requireStaff("manage_hymns");
  const supabase = await createClient();

  const [hymnsRes, settingRes] = await Promise.all([
    supabase
      .from("hymns")
      .select("id, title, hymnal_number, musical_key, category, music_style, link_url, notes, active, service_hymns(count)")
      .order("title", { ascending: true }),
    supabase
      .from("system_settings")
      .select("value")
      .eq("key", "default_hymn_count")
      .maybeSingle()
  ]);

  const rawDefault = settingRes.data?.value;
  const defaultHymnCount =
    typeof rawDefault === "number" && Number.isFinite(rawDefault)
      ? rawDefault
      : Number(rawDefault ?? 2) || 2;

  const rows: HymnRow[] = (hymnsRes.data ?? []).map((h) => ({
    id: h.id,
    title: h.title,
    hymnalNumber: h.hymnal_number,
    musicalKey: h.musical_key,
    category: h.category,
    musicStyle: h.music_style ?? null,
    linkUrl: h.link_url ?? null,
    usageCount: Array.isArray(h.service_hymns) ? Number((h.service_hymns[0] as { count?: number } | undefined)?.count ?? 0) : 0,
    notes: h.notes,
    active: h.active
  }));

  return (
    <HymnsClient
      hymns={rows}
      defaultHymnCount={defaultHymnCount}
      canManageSettings={auth.can("manage_settings")}
    />
  );
}