"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Settings,
  Save,
  CheckCircle2,
  AlertCircle,
  X,
  Eye,
  Music2,
  Sparkles
} from "lucide-react";
import { saveSystemSettingsAction } from "./actions";

export type SystemSettingsValues = {
  ministryName: string;
  defaultHymnCount: number;
  publicNotice: string;
  showHymnsPublicly: boolean;
  showSubstitutionsPublicly: boolean;
  avoidConsecutiveServices: boolean;
};

export function ConfiguracoesClient({
  initialSettings
}: {
  initialSettings: SystemSettingsValues;
}) {
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Configurações do Sistema
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ajuste os padrões das escalas, regras de rodízio e o que aparece na
            página pública.
          </p>
        </div>

        <Link
          href="/escalas"
          target="_blank"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Eye size={16} />
          Abrir página pública
        </Link>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.ok ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="rounded-lg p-1 hover:bg-black/5"
          >
            <X size={16} />
          </button>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(async () => {
            const res = await saveSystemSettingsAction(fd);
            setFeedback(res);
          });
        }}
        className="space-y-6"
      >
        {/* Bloco 1: Identidade e Padrões */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Settings size={18} className="text-indigo-700" />
            Identidade e Padrões de Culto
          </h2>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Nome do Ministério / Igreja
              </label>
              <input
                name="ministry_name"
                type="text"
                defaultValue={initialSettings.ministryName}
                placeholder="Ex.: Ministério de Louvor"
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Music2 size={13} className="text-indigo-700" />
                Qtd. padrão de hinos por culto
              </label>
              <input
                name="default_hymn_count"
                type="number"
                min={0}
                max={30}
                defaultValue={initialSettings.defaultHymnCount}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Sparkles size={13} className="text-indigo-700" />
                Aviso fixo no topo da página pública (/escalas) — opcional
              </label>
              <input
                name="public_notice"
                type="text"
                defaultValue={initialSettings.publicNotice}
                placeholder="Ex.: Chegar 30 minutos antes do culto para passagem de som."
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
              />
            </div>
          </div>
        </div>

        {/* Bloco 2: Exibição Pública e Rodízio */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-slate-900">
            Regras de Rodízio e Exibição Pública
          </h2>

          <div className="mt-4 space-y-3">
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <input
                type="checkbox"
                name="show_hymns_publicly"
                defaultChecked={initialSettings.showHymnsPublicly}
                className="mt-0.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
              />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Mostrar repertório de hinos e tons na escala pública
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Permite que músicos e cantores vejam os hinos e tons definidos
                  para cada culto diretamente em <code>/escalas</code>.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <input
                type="checkbox"
                name="show_substitutions_publicly"
                defaultChecked={initialSettings.showSubstitutionsPublicly}
                className="mt-0.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
              />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Sinalizar substituições na escala pública
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Exibe a etiqueta &ldquo;Substituindo Fulano&rdquo; ao lado do
                  substituto para deixar claro quem está cobrindo a vaga.
                </p>
              </div>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
              <input
                type="checkbox"
                name="avoid_consecutive_services"
                defaultChecked={initialSettings.avoidConsecutiveServices}
                className="mt-0.5 rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
              />
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Priorizar descanso entre cultos seguidos no gerador automático
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Quando houver mais de uma pessoa disponível na mesma função, o
                  gerador evita escalar quem tocou no culto anterior.
                </p>
              </div>
            </label>
          </div>

          <div className="mt-5 flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              <Save size={16} />
              {isPending ? "Salvando..." : "Salvar configurações"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}