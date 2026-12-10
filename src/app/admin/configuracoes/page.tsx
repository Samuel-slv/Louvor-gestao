import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import {
  ConfiguracoesClient,
  type SystemSettingsValues
} from "./ConfiguracoesClient";

export default async function ConfiguracoesPage() {
  await requireStaff("manage_settings");
  const supabase = await createClient();

  const { data } = await supabase.from("system_settings").select("*").limit(1);
  const row = (data?.[0] as Record<string, unknown> | undefined) ?? {};

  const initialSettings: SystemSettingsValues = {
    ministryName: String(
      row.ministry_name ?? row.church_name ?? "Ministério de Louvor"
    ),
    defaultHymnCount:
      row.default_hymn_count !== undefined
        ? Number(row.default_hymn_count)
        : 4,
    publicNotice: String(row.public_notice ?? ""),
    showHymnsPublicly:
      row.show_hymns_publicly === undefined
        ? true
        : Boolean(row.show_hymns_publicly),
    showSubstitutionsPublicly:
      row.show_substitutions_publicly === undefined
        ? true
        : Boolean(row.show_substitutions_publicly),
    avoidConsecutiveServices:
      row.avoid_consecutive_services === undefined
        ? true
        : Boolean(row.avoid_consecutive_services)
  };

  return <ConfiguracoesClient initialSettings={initialSettings} />;
}