"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";

export type SettingsActionResult = {
  ok: boolean;
  message: string;
};

export async function saveSystemSettingsAction(
  formData: FormData
): Promise<SettingsActionResult> {
  await requireStaff("manage_settings");

  const ministryName =
    String(formData.get("ministry_name") ?? "").trim() ||
    "Ministério de Louvor";
  const rawHymnCount = Number(formData.get("default_hymn_count") ?? 4);
  const defaultHymnCount = Number.isFinite(rawHymnCount)
    ? Math.min(30, Math.max(0, Math.round(rawHymnCount)))
    : 4;
  const publicNotice = String(formData.get("public_notice") ?? "").trim();
  const showHymnsPublicly = formData.get("show_hymns_publicly") === "on";
  const showSubstitutionsPublicly =
    formData.get("show_substitutions_publicly") === "on";
  const avoidConsecutive = formData.get("avoid_consecutive_services") === "on";

  const supabase = await createClient();

  const { data: existingRows, error: selectErr } = await supabase
    .from("system_settings")
    .select("*")
    .limit(1);

  if (selectErr) {
    return {
      ok: false,
      message: `Não foi possível acessar a tabela de configurações: ${selectErr.message}`
    };
  }

  const existing = (existingRows?.[0] as Record<string, unknown> | undefined) ?? null;

  const candidateFields: Record<string, unknown> = {
    ministry_name: ministryName,
    church_name: ministryName,
    default_hymn_count: defaultHymnCount,
    public_notice: publicNotice || null,
    show_hymns_publicly: showHymnsPublicly,
    show_substitutions_publicly: showSubstitutionsPublicly,
    avoid_consecutive_services: avoidConsecutive
  };

  if (existing && existing.id) {
    // Atualiza apenas as colunas que realmente existem na linha atual
    const safeUpdate: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(candidateFields)) {
      if (key in existing) {
        safeUpdate[key] = val;
      }
    }

    const { error: updErr } = await supabase
      .from("system_settings")
      .update(safeUpdate)
      .eq("id", existing.id);

    if (updErr) {
      return {
        ok: false,
        message: `Erro ao salvar configurações: ${updErr.message}`
      };
    }
  } else {
    const { error: insErr } = await supabase.from("system_settings").insert({
      ministry_name: ministryName,
      default_hymn_count: defaultHymnCount,
      public_notice: publicNotice || null,
      show_hymns_publicly: showHymnsPublicly,
      show_substitutions_publicly: showSubstitutionsPublicly,
      avoid_consecutive_services: avoidConsecutive
    });

    if (insErr) {
      return {
        ok: false,
        message: `Erro ao criar registro de configurações: ${insErr.message}`
      };
    }
  }

  await logActivity({
    action: "update_settings",
    entityType: "settings",
    summary: `Atualizou as configurações gerais (${ministryName}, ${defaultHymnCount} hinos padrão).`,
    details: {
      ministryName,
      defaultHymnCount,
      showHymnsPublicly,
      showSubstitutionsPublicly,
      avoidConsecutive
    }
  });

  revalidatePath("/admin/configuracoes");
  revalidatePath("/admin/gerar-escalas");
  revalidatePath("/admin/escalas");
  revalidatePath("/admin/historico");
  revalidatePath("/escalas");

  return {
    ok: true,
    message: "Configurações do sistema salvas com sucesso!"
  };
}