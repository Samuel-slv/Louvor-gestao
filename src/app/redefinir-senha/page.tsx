"use client";

import { useActionState } from "react";
import Link from "next/link";
import { KeyRound, AlertCircle, Music2, ArrowLeft } from "lucide-react";
import { updatePasswordAction, type AuthActionState } from "@/app/login/actions";

const initialState: AuthActionState = {};

export default function RedefinirSenhaPage() {
  const [state, formAction, isPending] = useActionState(
    updatePasswordAction,
    initialState
  );

  return (
    <main className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/login"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-indigo-700 hover:text-indigo-800"
        >
          <ArrowLeft size={16} />
          Voltar para o login
        </Link>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-700 text-white shadow-sm">
            <Music2 size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Cadastrar Nova Senha</h1>
            <p className="text-sm text-slate-600">Escolha uma nova senha para o seu acesso</p>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <form action={formAction} className="space-y-4">
            {state.error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                <AlertCircle className="mt-0.5 shrink-0" size={18} />
                <span>{state.error}</span>
              </div>
            )}

            <div>
              <label htmlFor="new-pass" className="block text-sm font-medium text-slate-700">
                Nova senha (mínimo 8 caracteres)
              </label>
              <input
                id="new-pass"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Digite a nova senha"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label htmlFor="confirm-new-pass" className="block text-sm font-medium text-slate-700">
                Confirmar nova senha
              </label>
              <input
                id="confirm-new-pass"
                name="confirm_password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                placeholder="Repita a nova senha"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-800 disabled:opacity-60"
            >
              <KeyRound size={16} />
              {isPending ? "Salvando nova senha..." : "Salvar nova senha e entrar"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}