"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, logActivity } from "@/lib/auth/server";
import { HYMN_CATEGORIES, sanitizeHymnLink } from "@/lib/hymns/categories";

export type ActionResult = {
  ok: boolean;
  message: string;
};

export async function saveHymnAction(formData: FormData): Promise<ActionResult> {
  await requireStaff("manage_hymns");

  const id = String(formData.get("id") ?? "").trim();
  const title = String(formData.get("title") ?? "").trim();
  const hasExtras = formData.has("hymnal_number") || formData.has("musical_key");
  const hymnalNumber = String(formData.get("hymnal_number") ?? "").trim() || null;
  const musicalKey = String(formData.get("musical_key") ?? "").trim() || null;
  const rawCategory = String(formData.get("category") ?? "").trim();
  const category = (HYMN_CATEGORIES as readonly string[]).includes(rawCategory)
    ? rawCategory
    : null;
  const musicStyle =
    category === "Outro"
      ? String(formData.get("music_style") ?? "").trim() || null
      : null;
  const notes = String(formData.get("notes") ?? "").trim() || null;
  const rawLink = String(formData.get("link_url") ?? "").trim();
  const linkUrl = sanitizeHymnLink(rawLink);

  if (title.length < 2) {
    return { ok: false, message: "Informe o nome do hino (mínimo 2 caracteres)." };
  }

  if (!category) {
    return { ok: false, message: "Escolha a categoria: Pentecostal, Worship ou Outro." };
  }

  if (rawLink && !linkUrl) {
    return { ok: false, message: "O link não parece válido. Cole o endereço completo (ex.: https://youtube.com/...)." };
  }

  const supabase = await createClient();

  if (!id) {
    const { data, error } = await supabase
      .from("hymns")
      .insert({
        title,
        hymnal_number: hymnalNumber,
        musical_key: musicalKey,
        category,
        music_style: musicStyle,
        link_url: linkUrl,
        notes,
        active: true
      })
      .select("id, title")
      .single();

    if (error || !data) {
      return { ok: false, message: `Erro ao cadastrar hino: ${error?.message}` };
    }

    await logActivity({
      action: "create_hymn",
      entityType: "hymn",
      entityId: data.id,
      summary: `Cadastrou o hino "${data.title}"${hymnalNumber ? ` (nº ${hymnalNumber})` : ""}.`,
      details: { title: data.title, hymnalNumber, musicalKey, category, musicStyle, linkUrl }
    });

    revalidatePath("/admin/hinos");
    revalidatePath("/admin");

    return { ok: true, message: `Hino "${data.title}" cadastrado com sucesso.` };
  }

  const { error } = await supabase
    .from("hymns")
    .update({
      title,
      ...(hasExtras ? { hymnal_number: hymnalNumber, musical_key: musicalKey } : {}),
      category,
      music_style: musicStyle,
      link_url: linkUrl,
      notes,
      updated_at: new Date().toISOString()
    })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao atualizar hino: ${error.message}` };
  }

  await logActivity({
    action: "update_hymn",
    entityType: "hymn",
    entityId: id,
    summary: `Atualizou o hino "${title}".`,
    details: { title, hymnalNumber, musicalKey, category, musicStyle, linkUrl }
  });

  revalidatePath("/admin/hinos");

  return { ok: true, message: `Hino "${title}" atualizado com sucesso.` };
}

export async function archiveHymnAction(
  id: string,
  title: string
): Promise<ActionResult> {
  await requireStaff("manage_hymns");
  const supabase = await createClient();
  const now = new Date().toISOString();

  const { error } = await supabase
    .from("hymns")
    .update({
      active: false,
      deleted_at: now,
      updated_at: now
    })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao excluir logicamente o hino: ${error.message}` };
  }

  await logActivity({
    action: "archive_hymn",
    entityType: "hymn",
    entityId: id,
    summary: `Arquivou (exclusão lógica) o hino "${title}" preservando o histórico.`
  });

  revalidatePath("/admin/hinos");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Hino "${title}" removido do catálogo ativo. Escalas anteriores foram preservadas.`
  };
}

export async function restoreHymnAction(
  id: string,
  title: string
): Promise<ActionResult> {
  await requireStaff("manage_hymns");
  const supabase = await createClient();

  const { error } = await supabase
    .from("hymns")
    .update({
      active: true,
      deleted_at: null,
      updated_at: new Date().toISOString()
    })
    .eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao restaurar hino: ${error.message}` };
  }

  await logActivity({
    action: "restore_hymn",
    entityType: "hymn",
    entityId: id,
    summary: `Restaurou o hino "${title}" para o catálogo ativo.`
  });

  revalidatePath("/admin/hinos");
  revalidatePath("/admin");

  return { ok: true, message: `Hino "${title}" restaurado com sucesso.` };
}

export async function deleteHymnAction(
  id: string,
  title: string
): Promise<ActionResult> {
  await requireStaff("manage_hymns");
  const supabase = await createClient();

  // As escalas guardam uma cópia do nome, número e tom do hino,
  // então os cultos antigos continuam mostrando o hino mesmo após a exclusão.
  const { error } = await supabase.from("hymns").delete().eq("id", id);

  if (error) {
    return { ok: false, message: `Erro ao excluir hino: ${error.message}` };
  }

  await logActivity({
    action: "delete_hymn",
    entityType: "hymn",
    entityId: id,
    summary: `Excluiu o hino "${title}" do catálogo.`
  });

  revalidatePath("/admin/hinos");
  revalidatePath("/admin");

  return {
    ok: true,
    message: `Hino "${title}" excluído. Os cultos em que ele já foi usado continuam mostrando o nome.`
  };
}

export async function updateDefaultHymnCountAction(
  formData: FormData
): Promise<ActionResult> {
  const auth = await requireStaff("manage_settings");

  const rawCount = Number(formData.get("default_hymn_count"));
  if (!Number.isInteger(rawCount) || rawCount < 0 || rawCount > 30) {
    return {
      ok: false,
      message: "Informe uma quantidade padrão válida entre 0 e 30 hinos por culto."
    };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("system_settings")
    .upsert(
      {
        key: "default_hymn_count",
        value: rawCount,
        description: "Quantidade padrão de hinos por culto",
        updated_by: auth.userId,
        updated_at: new Date().toISOString()
      },
      { onConflict: "key" }
    );

  if (error) {
    return { ok: false, message: `Erro ao salvar configuração: ${error.message}` };
  }

  await logActivity({
    action: "update_default_hymn_count",
    entityType: "system_settings",
    summary: `Alterou a quantidade padrão de hinos por culto para ${rawCount}.`,
    details: { default_hymn_count: rawCount }
  });

  revalidatePath("/admin/hinos");
  revalidatePath("/admin/configuracoes");

  return {
    ok: true,
    message: `Quantidade padrão atualizada para ${rawCount} hino(s) por culto.`
  };
}