import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import { toIsoDateUTC } from "@/lib/calendar/recurrence";
import { HistoricoClient, type AuditLogItem } from "./HistoricoClient";

const ACTION_LABELS: Record<string, string> = {
  create_member: "Cadastro de Integrante",
  update_member: "Edição de Integrante",
  deactivate_member: "Desativação de Integrante",
  create_unavailability: "Registro de Indisponibilidade",
  delete_unavailability: "Remoção de Indisponibilidade",
  register_substitution: "Substituição na Escala",
  undo_substitution: "Substituição Desfeita",
  cancel_service: "Cancelamento de Culto",
  restore_service: "Restauração de Culto",
  create_service: "Criação de Escala",
  update_service: "Edição de Escala",
  publish_service: "Publicação de Escala",
  generate_schedules: "Geração Automática de Escalas",
  create_group: "Criação de Grupo",
  update_group: "Edição de Grupo",
  create_hymn: "Cadastro de Hino",
  update_hymn: "Edição de Hino"
};

const ENTITY_LABELS: Record<string, string> = {
  service: "Escala / Culto",
  schedule: "Escala",
  member: "Integrante",
  member_unavailability: "Indisponibilidade",
  worship_group: "Grupo",
  group: "Grupo",
  hymn: "Hino",
  settings: "Configurações",
  user: "Usuário"
};

function formatTimestampBR(iso: string): {
  dateIso: string;
  formatted: string;
} {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) {
    return { dateIso: "", formatted: iso };
  }
  // Ajusta para horário de Brasília (UTC-3) para exibição consistente
  const brTime = new Date(dt.getTime() - 3 * 60 * 60 * 1000);
  const yyyy = brTime.getUTCFullYear();
  const mm = String(brTime.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(brTime.getUTCDate()).padStart(2, "0");
  const hh = String(brTime.getUTCHours()).padStart(2, "0");
  const min = String(brTime.getUTCMinutes()).padStart(2, "0");

  return {
    dateIso: `${yyyy}-${mm}-${dd}`,
    formatted: `${dd}/${mm}/${yyyy} às ${hh}:${min}`
  };
}

export default async function HistoricoPage() {
  await requireStaff();
  const supabase = await createClient();

  const now = new Date();
  const todayIso = toIsoDateUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );

  const { data: rawLogs } = await supabase
    .from("activity_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(200);

  const rows = (rawLogs ?? []) as Array<Record<string, unknown>>;

  // Tenta resolver nomes dos usuários administradores caso exista tabela profiles
  const userIds = Array.from(
    new Set(
      rows
        .map((r) =>
          String(r.actor_user_id ?? r.user_id ?? r.performed_by ?? "").trim()
        )
        .filter(Boolean)
    )
  );

  const userNameMap = new Map<string, string>();
  if (userIds.length > 0) {
    const { data: profiles } = await supabase
      .from("profiles")
      .select("id, full_name, email")
      .in("id", userIds);

    for (const p of profiles ?? []) {
      const label = p.full_name || p.email;
      if (label) userNameMap.set(p.id, label);
    }
  }

  const logs: AuditLogItem[] = rows.map((r) => {
    const action = String(r.action ?? "action");
    const entityType = String(r.entity_type ?? "system");
    const actorId = String(
      r.actor_user_id ?? r.user_id ?? r.performed_by ?? ""
    ).trim();
    const inlineActor =
      (r.actor_name ? String(r.actor_name) : null) ??
      (r.user_email ? String(r.user_email) : null);

    const createdAtIso = String(r.created_at ?? "");
    const { dateIso, formatted } = formatTimestampBR(createdAtIso);

    let detailsFormatted: string | null = null;
    if (r.details && typeof r.details === "object") {
      detailsFormatted = JSON.stringify(r.details, null, 2);
    } else if (typeof r.details === "string" && r.details.trim()) {
      detailsFormatted = r.details;
    }

    return {
      id: String(r.id),
      action,
      actionLabel:
        ACTION_LABELS[action] ??
        action.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      entityType,
      entityLabel: ENTITY_LABELS[entityType] ?? entityType,
      entityId: r.entity_id ? String(r.entity_id) : null,
      summary: String(r.summary ?? "Ação administrativa registrada."),
      actorName:
        inlineActor ??
        (actorId ? userNameMap.get(actorId) : null) ??
        "Equipe Administrativa",
      createdAtIso,
      createdDateIso: dateIso,
      createdAtFormatted: formatted,
      detailsFormatted
    };
  });

  return <HistoricoClient logs={logs} todayIso={todayIso} />;
}