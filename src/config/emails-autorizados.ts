export type AuthorizedEmailEntry = {
  email: string;
  name?: string;
  role?: "admin" | "leader" | "scheduler";
};

/**
 * LISTA DE E-MAILS AUTORIZADOS A CRIAR CONTA E ACESSAR A ADMINISTRAÇÃO
 *
 * Cole aqui dentro todos os e-mails que terão permissão para:
 * 1) Criar e-mail e senha na aba "Criar acesso"
 * 2) Entrar no painel administrativo
 * 3) Solicitar alteração de senha por e-mail
 *
 * Perfis em "role":
 * - "admin"     -> Administrador (acesso total)
 * - "leader"    -> Líder de louvor
 * - "scheduler" -> Responsável por escalas
 */
export const EMAILS_AUTORIZADOS: AuthorizedEmailEntry[] = [
  {
    email: "samuelsilva2017ramos@gmail.com",
    name: "Samuel Souza",
    role: "admin"
  },
  {
    email: "joaquimjose@gmail.com",
    name: "Joaquim José",
    role: "admin"
  },
  // Para liberar outra pessoa, copie o bloco abaixo, descomente e altere:
  // ,{
  //   email: "outro.email@gmail.com",
  //   name: "Nome da Pessoa",
  //   role: "leader"
  // }
];

export function findAuthorizedEmail(rawEmail: string): AuthorizedEmailEntry | null {
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized) return null;

  return (
    EMAILS_AUTORIZADOS.find(
      (item) => item.email.trim().toLowerCase() === normalized
    ) ?? null
  );
}