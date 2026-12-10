"use client";

import { useState, useActionState } from "react";
import {
  loginAction,
  registerAuthorizedAction,
  requestPasswordResetAction,
  type AuthActionState
} from "./actions";
import {
  Lock,
  UserPlus,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  ShieldCheck
} from "lucide-react";

const initialState: AuthActionState = {};

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const [tab, setTab] = useState<"login" | "register" | "reset">("login");

  const [loginState, loginFormAction, isLoggingIn] = useActionState(
    loginAction,
    initialState
  );
  const [registerState, registerFormAction, isRegistering] = useActionState(
    registerAuthorizedAction,
    initialState
  );
  const [resetState, resetFormAction, isResetting] = useActionState(
    requestPasswordResetAction,
    initialState
  );

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setTab("login")}
          className={`rounded-lg py-2 transition ${
            tab === "login"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Entrar
        </button>
        <button
          type="button"
          onClick={() => setTab("register")}
          className={`rounded-lg py-2 transition ${
            tab === "register"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Criar acesso
        </button>
        <button
          type="button"
          onClick={() => setTab("reset")}
          className={`rounded-lg py-2 transition ${
            tab === "reset"
              ? "bg-white text-indigo-700 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Alterar senha
        </button>
      </div>

      {tab === "login" && (
        <form action={loginFormAction} className="space-y-4">
          <input type="hidden" name="next" value={nextPath ?? ""} />

          {loginState.error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
              <AlertCircle className="mt-0.5 shrink-0" size={18} />
              <span>{loginState.error}</span>
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
              E-mail autorizado
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="seuemail@exemplo.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-slate-700">
                Senha
              </label>
              <button
                type="button"
                onClick={() => setTab("reset")}
                className="text-xs font-semibold text-indigo-700 hover:underline"
              >
                Esqueci / alterar senha
              </button>
            </div>
            <input
              id="login-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-60"
          >
            <Lock size={16} />
            {isLoggingIn ? "Entrando..." : "Entrar na administração"}
          </button>
        </form>
      )}

      {tab === "register" && (
        <form action={registerFormAction} className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs text-indigo-950">
            <ShieldCheck className="mt-0.5 shrink-0 text-indigo-700" size={18} />
            <span>
              Apenas os e-mails listados no arquivo de autorização da liderança
              podem criar login e senha por aqui.
            </span>
          </div>

          {registerState.error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
              <AlertCircle className="mt-0.5 shrink-0" size={18} />
              <span>{registerState.error}</span>
            </div>
          )}

          {registerState.success && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
              <span>{registerState.success}</span>
            </div>
          )}

          <div>
            <label htmlFor="reg-name" className="block text-sm font-medium text-slate-700">
              Seu nome completo
            </label>
            <input
              id="reg-name"
              name="full_name"
              type="text"
              required
              minLength={2}
              placeholder="Ex.: Samuel Souza"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-slate-700">
              E-mail autorizado
            </label>
            <input
              id="reg-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="seuemail@exemplo.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-sm font-medium text-slate-700">
              Criar senha (mínimo 8 caracteres)
            </label>
            <input
              id="reg-password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Digite sua senha"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label htmlFor="reg-confirm" className="block text-sm font-medium text-slate-700">
              Confirmar senha
            </label>
            <input
              id="reg-confirm"
              name="confirm_password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              placeholder="Repita a senha"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <button
            type="submit"
            disabled={isRegistering}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-60"
          >
            <UserPlus size={16} />
            {isRegistering ? "Criando acesso..." : "Criar meu e-mail e senha"}
          </button>
        </form>
      )}

      {tab === "reset" && (
        <form action={resetFormAction} className="space-y-4">
          <p className="text-xs leading-5 text-slate-600">
            Informe seu e-mail autorizado abaixo. Enviaremos uma mensagem com um
            link seguro para você cadastrar uma nova senha.
          </p>

          {resetState.error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
              <AlertCircle className="mt-0.5 shrink-0" size={18} />
              <span>{resetState.error}</span>
            </div>
          )}

          {resetState.success && (
            <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 shrink-0" size={18} />
              <span>{resetState.success}</span>
            </div>
          )}

          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700">
              E-mail autorizado
            </label>
            <input
              id="reset-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              placeholder="seuemail@exemplo.com"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <button
            type="submit"
            disabled={isResetting}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-60"
          >
            <KeyRound size={16} />
            {isResetting ? "Enviando link..." : "Enviar link para alterar senha"}
          </button>
        </form>
      )}
    </div>
  );
}