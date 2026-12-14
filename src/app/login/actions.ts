"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isEmailAuthorized } from "@/lib/auth/authorized-emails";

export type AuthActionState = {
  error?: string;
  success?: string;
};

const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 5;
const WINDOW_MS = 5 * 60 * 1000;

function checkRateLimit(identifier: string): { allowed: boolean; waitMinutes?: number } {
  const now = Date.now();
  const entry = loginAttempts.get(identifier);

  if (!entry || now > entry.resetAt) {
    return { allowed: true };
  }

  if (entry.count >= MAX_ATTEMPTS) {
    const waitMinutes = Math.max(1, Math.ceil((entry.resetAt - now) / 60000));
    return { allowed: false, waitMinutes };
  }

  return { allowed: true };
}

function registerFailedAttempt(identifier: string) {
  const now = Date.now();
  const entry = loginAttempts.get(identifier);

  if (!entry || now > entry.resetAt) {
    loginAttempts.set(identifier, { count: 1, resetAt: now + WINDOW_MS });
  } else {
    entry.count += 1;
    loginAttempts.set(identifier, entry);
  }
}

function clearAttempts(identifier: string) {
  loginAttempts.delete(identifier);
}

function sanitizeNextPath(rawNext: string | null): string | null {
  if (!rawNext) return null;
  if (!rawNext.startsWith("/") || rawNext.startsWith("//")) return null;
  return rawNext;
}

async function getAppOrigin(): Promise<string> {
  // Endereço fixo do site (Vercel): impede que o link do e-mail aponte para outro domínio
  const fixed = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (fixed) return fixed;

  const headersList = await headers();
  const host = headersList.get("x-forwarded-host") || headersList.get("host");
  const proto = headersList.get("x-forwarded-proto") || "http";
  if (host) {
    return `${proto}://${host}`;
  }
  return process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
}

export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const nextPath = sanitizeNextPath(String(formData.get("next") ?? ""));

  if (!email || !password) {
    return { error: "Informe seu e-mail e sua senha." };
  }

  const supabase = await createClient();

  if (!(await isEmailAuthorized(supabase, email))) {
    return {
      error: "Este e-mail não está liberado. Peça para um administrador liberar o seu acesso."
    };
  }

  const rate = checkRateLimit(email);
  if (!rate.allowed) {
    return {
      error: `Muitas tentativas de acesso. Aguarde ${rate.waitMinutes} minuto(s) e tente novamente.`
    };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error || !data.user) {
    registerFailedAttempt(email);
    if (error?.message?.toLowerCase().includes("email not confirmed")) {
      return {
        error: "Seu e-mail ainda não foi confirmado. Abra o link de confirmação que enviamos para sua caixa de entrada (confira também o spam)."
      };
    }
    return { error: "E-mail ou senha inválidos." };
  }

  clearAttempts(email);

  const { data: profile } = await supabase
    .from("profiles")
    .select("role_id, active")
    .eq("id", data.user.id)
    .maybeSingle();

  if (profile && !profile.active) {
    await supabase.auth.signOut();
    return { error: "Esta conta está desativada. Procure o administrador." };
  }

  revalidatePath("/", "layout");
  redirect(nextPath && nextPath.startsWith("/admin") ? nextPath : "/admin");
}

export async function registerAuthorizedAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const fullNameInput = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (!email || !email.includes("@")) {
    return { error: "Informe um endereço de e-mail válido." };
  }

  const supabase = await createClient();

  if (!(await isEmailAuthorized(supabase, email))) {
    return {
      error: "Este e-mail não está liberado. Peça para um administrador liberar o seu acesso."
    };
  }

  const fullName = fullNameInput || email.split("@")[0];
  if (fullName.length < 2) {
    return { error: "Informe seu nome completo." };
  }

  if (password.length < 8) {
    return { error: "A senha deve ter no mínimo 8 caracteres." };
  }

  if (password !== confirmPassword) {
    return { error: "As senhas digitadas não coincidem." };
  }

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName
      }
    }
  });

  if (error) {
    if (error.message?.toLowerCase().includes("already registered")) {
      return {
        error:
          "Este e-mail já possui uma conta criada. Use a aba 'Entrar' ou clique em 'Alterar senha'."
      };
    }
    return { error: `Não foi possível criar a conta: ${error.message}` };
  }

  if (!data.session) {
    return {
      success:
        "Conta criada com sucesso! Se a confirmação por e-mail estiver ativa no Supabase, verifique sua caixa de entrada ou entre na aba 'Entrar'."
    };
  }

  revalidatePath("/", "layout");
  redirect("/admin");
}

export async function requestPasswordResetAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();

  if (!email || !email.includes("@")) {
    return { error: "Informe um e-mail válido." };
  }

  const supabase = await createClient();

  if (!(await isEmailAuthorized(supabase, email))) {
    return {
      error: "Este e-mail não está liberado. Peça para um administrador liberar o seu acesso."
    };
  }

  const origin = await getAppOrigin();

  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${origin}/auth/callback?next=/redefinir-senha`
  });

  if (error) {
    return {
      error: `Não foi possível enviar o e-mail de redefinição agora: ${error.message}`
    };
  }

  return {
    success:
      "Enviamos um e-mail com o link para você cadastrar sua nova senha. Confira sua caixa de entrada (e o spam, se necessário)."
  };
}

export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");

  if (password.length < 8) {
    return { error: "A nova senha deve ter no mínimo 8 caracteres." };
  }

  if (password !== confirmPassword) {
    return { error: "As senhas digitadas não coincidem." };
  }

  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      error:
        "Sua sessão de recuperação expirou ou o link já foi usado. Solicite um novo link na tela de login."
    };
  }

  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { error: `Erro ao atualizar a senha: ${error.message}` };
  }

  revalidatePath("/", "layout");
  redirect("/admin");
}

export async function logoutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}