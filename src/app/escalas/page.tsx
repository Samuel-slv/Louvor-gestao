import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { todayIsoBR } from "@/lib/calendar/recurrence";
import {
  PublicSchedulesClient,
  type PublicServiceItem
} from "./PublicSchedulesClient";

export const dynamic = "force-dynamic";

export default async function PublicSchedulesPage() {
  // Sempre consulta como VISITANTE (sem login): mostra exatamente o que a igreja vê
  // e só recebe os campos liberados ao público (nome dos integrantes, sem contatos).
  const supabase = createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const todayIso = todayIsoBR();

  const [upcomingRes, pastRes, membersRes, groupsRes, settingsRes] =
    await Promise.all([
      supabase
        .from("services")
        .select(
          "id, service_date, starts_at, title, group_id, status, notes, cancellation_reason, worship_groups(name), service_assignments(id, member_id, assignment_label, is_substitute, status, notes, members!service_assignments_member_id_fkey(full_name), substituted:members!service_assignments_substituted_member_id_fkey(full_name), functions(name)), service_hymns(id, position, title_snapshot, hymnal_number_snapshot, key_snapshot, notes, hymns(category, music_style, link_url))"
        )
        .in("status", ["published", "cancelled"])
        .gte("service_date", todayIso)
        .order("service_date", { ascending: true })
        .order("starts_at", { ascending: true }),
      supabase
        .from("services")
        .select(
          "id, service_date, starts_at, title, group_id, status, notes, cancellation_reason, worship_groups(name), service_assignments(id, member_id, assignment_label, is_substitute, status, notes, members!service_assignments_member_id_fkey(full_name), substituted:members!service_assignments_substituted_member_id_fkey(full_name), functions(name)), service_hymns(id, position, title_snapshot, hymnal_number_snapshot, key_snapshot, notes, hymns(category, music_style, link_url))"
        )
        .eq("status", "published")
        .lt("service_date", todayIso)
        .order("service_date", { ascending: false })
        .limit(20),
      supabase
        .from("members")
        .select("id, full_name")
        .eq("active", true)
        .order("full_name", { ascending: true }),
      supabase
        .from("worship_groups")
        .select("id, name")
        .eq("active", true)
        .order("name", { ascending: true }),
      supabase.from("system_settings").select("*").limit(1)
    ]);

  function mapService(raw: Record<string, unknown>): PublicServiceItem {
    const grpRaw = raw.worship_groups;
    const grpObj = Array.isArray(grpRaw)
      ? (grpRaw[0] as { name?: string } | undefined)
      : (grpRaw as { name?: string } | null);

    const rawAssigns = Array.isArray(raw.service_assignments)
      ? (raw.service_assignments as Array<Record<string, unknown>>)
      : [];

    const assignments = rawAssigns
      .filter((a) => a.status !== "substituted")
      .map((a) => {
        const mRaw = a.members;
        const mObj = Array.isArray(mRaw)
          ? (mRaw[0] as { full_name?: string } | undefined)
          : (mRaw as { full_name?: string } | null);

        const subRaw = a.substituted;
        const subObj = Array.isArray(subRaw)
          ? (subRaw[0] as { full_name?: string } | undefined)
          : (subRaw as { full_name?: string } | null);

        const fnRaw = a.functions;
        const fnObj = Array.isArray(fnRaw)
          ? (fnRaw[0] as { name?: string } | undefined)
          : (fnRaw as { name?: string } | null);

        return {
          id: String(a.id),
          memberId: a.member_id ? String(a.member_id) : null,
          memberName:
            mObj?.full_name ??
            (a.assignment_label ? String(a.assignment_label) : "Vaga aberta"),
          functionName: fnObj?.name ?? null,
          isSubstitute: Boolean(a.is_substitute),
          substitutedMemberName: subObj?.full_name ?? null,
          notes: a.notes ? String(a.notes) : null
        };
      });

    const rawHymns = Array.isArray(raw.service_hymns)
      ? (raw.service_hymns as Array<Record<string, unknown>>)
      : [];

    const hymns = rawHymns
      .map((h) => {
        const catRaw = h.hymns;
        const cat = (Array.isArray(catRaw) ? catRaw[0] : catRaw) as
          | { category?: string | null; music_style?: string | null; link_url?: string | null }
          | null
          | undefined;
        return {
        id: String(h.id),
        position: Number(h.position ?? 0),
        title: String(h.title_snapshot ?? "Hino"),
        hymnalNumber: h.hymnal_number_snapshot
          ? String(h.hymnal_number_snapshot)
          : null,
        musicalKey: h.key_snapshot ? String(h.key_snapshot) : null,
        notes: h.notes ? String(h.notes) : null,
        category: cat?.category ?? null,
        musicStyle: cat?.music_style ?? null,
        linkUrl: cat?.link_url ?? null
        };
      })
      .sort((a, b) => a.position - b.position);

    return {
      id: String(raw.id),
      serviceDate: String(raw.service_date),
      startsAt: raw.starts_at ? String(raw.starts_at) : null,
      title: String(raw.title),
      groupId: raw.group_id ? String(raw.group_id) : null,
      groupName: grpObj?.name ?? null,
      status: raw.status as "published" | "cancelled",
      notes: raw.notes ? String(raw.notes) : null,
      cancellationReason: raw.cancellation_reason
        ? String(raw.cancellation_reason)
        : null,
      assignments,
      hymns
    };
  }

  for (const [nome, res] of [
    ["próximos cultos", upcomingRes],
    ["cultos anteriores", pastRes]
  ] as const) {
    if (res.error) {
      console.error(`[escalas] Erro ao buscar ${nome}:`, res.error.message);
    }
  }

  const upcomingServices = (upcomingRes.data ?? []).map((r) =>
    mapService(r as Record<string, unknown>)
  );
  const pastServices = (pastRes.data ?? []).map((r) =>
    mapService(r as Record<string, unknown>)
  );

  const settingsRow =
    (settingsRes.data?.[0] as Record<string, unknown> | undefined) ?? {};

  const ministryName = String(
    settingsRow.ministry_name ??
      settingsRow.church_name ??
      "Ministério de Louvor"
  );
  const publicNotice = String(settingsRow.public_notice ?? "");
  const showHymns =
    settingsRow.show_hymns_publicly === undefined
      ? true
      : Boolean(settingsRow.show_hymns_publicly);
  const showSubstitutions =
    settingsRow.show_substitutions_publicly === undefined
      ? true
      : Boolean(settingsRow.show_substitutions_publicly);

  return (
    <PublicSchedulesClient
      upcomingServices={upcomingServices}
      pastServices={pastServices}
      members={(membersRes.data ?? []).map((m) => ({
        id: m.id,
        name: m.full_name
      }))}
      groups={(groupsRes.data ?? []).map((g) => ({
        id: g.id,
        name: g.name
      }))}
      ministryName={ministryName}
      publicNotice={publicNotice}
      showHymns={showHymns}
      showSubstitutions={showSubstitutions}
    />
  );
}