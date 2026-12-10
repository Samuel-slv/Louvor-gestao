"use client";

import { useState, useTransition } from "react";
import {
  Guitar,
  Plus,
  Search,
  Pencil,
  Power,
  CheckCircle2,
  AlertCircle,
  X
} from "lucide-react";
import {
  createFunctionAction,
  updateFunctionAction,
  toggleFunctionActiveAction
} from "./actions";

export type FunctionRow = {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  active: boolean;
  memberCount: number;
};

const CATEGORIES = ["Voz", "Cordas", "Teclas", "Percussão", "Sopro", "Apoio / Técnica"];

export function FunctionsClient({ initialFunctions }: { initialFunctions: FunctionRow[] }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("active");
  const [editingItem, setEditingItem] = useState<FunctionRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = initialFunctions.filter((fn) => {
    if (statusFilter === "active" && !fn.active) return false;
    if (statusFilter === "inactive" && fn.active) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = fn.name.toLowerCase().includes(q);
      const matchCat = (fn.category ?? "").toLowerCase().includes(q);
      return matchName || matchCat;
    }
    return true;
  });

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createFunctionAction(formData);
      setFeedback(res);
      if (res.ok) form.reset();
    });
  }

  function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateFunctionAction(formData);
      setFeedback(res);
      if (res.ok) setEditingItem(null);
    });
  }

  function handleToggle(fn: FunctionRow) {
    startTransition(async () => {
      const res = await toggleFunctionActiveAction(fn.id, fn.name, !fn.active);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Instrumentos e Funções
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Lista dinâmica e editável de funções musicais. Desativar uma função preserva
          todo o histórico de escalas anteriores.
        </p>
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

      {/* Formulário de Nova Função */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Plus size={18} className="text-indigo-700" />
          Adicionar nova função ou instrumento
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nome da função / instrumento *
            </label>
            <input
              name="name"
              type="text"
              required
              minLength={2}
              placeholder="Ex.: Saxofone, Ministro de louvor..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Categoria (opcional)
            </label>
            <input
              name="category"
              type="text"
              list="function-categories"
              placeholder="Ex.: Voz, Cordas, Percussão..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
            <datalist id="function-categories">
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat} />
              ))}
            </datalist>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Observação (opcional)
            </label>
            <input
              name="description"
              type="text"
              placeholder="Detalhes sobre a função"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
          >
            <Plus size={16} />
            {isPending ? "Salvando..." : "Cadastrar função"}
          </button>
        </div>
      </form>

      {/* Filtros e Tabela */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-sm">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar função ou categoria..."
              className="w-full rounded-xl border border-slate-300 py-2 pr-3.5 pl-9 text-sm outline-none focus:border-indigo-600"
            />
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {(
              [
                ["active", "Ativas"],
                ["inactive", "Inativas"],
                ["all", "Todas"]
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className={`rounded-lg px-3 py-1.5 transition ${
                  statusFilter === key
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
            <Guitar className="mx-auto text-slate-400" size={28} />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhuma função encontrada para este filtro.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3 pr-4">Função / Instrumento</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Integrantes vinculados</th>
                  <th className="px-4 py-3">Situação</th>
                  <th className="py-3 pl-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((fn) => (
                  <tr key={fn.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 pr-4">
                      <p className="font-semibold text-slate-900">{fn.name}</p>
                      {fn.description && (
                        <p className="text-xs text-slate-500">{fn.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {fn.category ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {fn.category}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      {fn.memberCount} integrante(s)
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          fn.active
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {fn.active ? "Ativa" : "Inativa"}
                      </span>
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingItem(fn)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil size={13} />
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleToggle(fn)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                            fn.active
                              ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                              : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                          }`}
                        >
                          <Power size={13} />
                          {fn.active ? "Desativar" : "Ativar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Edição */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Editar função / instrumento
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="mt-4 space-y-4">
              <input type="hidden" name="id" value={editingItem.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nome *
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  defaultValue={editingItem.name}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Categoria
                </label>
                <input
                  name="category"
                  type="text"
                  list="function-categories"
                  defaultValue={editingItem.category ?? ""}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observação
                </label>
                <input
                  name="description"
                  type="text"
                  defaultValue={editingItem.description ?? ""}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  {isPending ? "Salvando..." : "Salvar alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}