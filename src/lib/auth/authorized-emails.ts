import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Confere no banco (tabela authorized_emails) se o e-mail pode criar conta e entrar.
 * A lista é gerenciada pelo SQL Editor do Supabase: veja docs/gerenciar-acessos.md
 */
export async function isEmailAuthorized(
  supabase: SupabaseClient,
  rawEmail: string
): Promise<boolean> {
  const email = rawEmail.trim().toLowerCase();
  if (!email) return false;

  const { data, error } = await supabase.rpc("is_email_authorized", {
    check_email: email
  });

  if (error) {
    console.error("Erro ao conferir e-mail autorizado:", error.message);
    return false;
  }

  return data === true;
}
