"use client";

import { useState, useTransition } from "react";
import {
  Music2,
  Plus,
  Search,
  Pencil,
  Archive,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  SlidersHorizontal
} from "lucide-react";
import {
  saveHymnAction,
  archiveHymnAction,
  restoreHymnAction,
  updateDefaultHymnCountAction
} from "./actions";

export type HymnRow = {
  id: string;
  title: string;
  hymnalNumber: string | null;
  musicalKey: string | null;
  category: string | null;
  notes: string | null;
  active: boolean;
};

const MUSICAL_KEYS = [
  "C",
  "Cm",
  "C#",
  "D",
  "Dm",
  "Eb",
  "E",
  "Em",
  "F",
  "F#m",
  "G",
  "Gm",
  "Ab",
  "A",
  "Am",
  "Bb",
  "B",
  "Bm"
];

const HYMN_CATEGORIES = [
  "Adoração",
  "Louvor / Celebração",
  "Abertura",
  "Comunhão",
  "Santa Ceia",
  "Ofertório",
  "Clássico / Hinário",
  "Encerramento"
];

export function HymnsClient({
  hymns,
  defaultHymnCount,
  canManageSettings
}: {
  hymns: HymnRow[];
  defaultHymnCount: number;
  canManageSettings: boolean;
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "archived" | "all">("active");
  const [editingHymn, setEditingHymn] = useState<HymnRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const existingCategories = Array.from(
    new Set(
      hymns
        .map((h) => h.category)
        .filter((c): c is string => Boolean(c && c.trim()))
    )
  ).sort((a, b) => a.localeCompare(b, "pt-BR"));

  const filtered = hymns.filter((h) => {
    if (statusFilter === "active" && !h.active) return false;
    if (statusFilter === "archived" && h.active) return false;
    if (categoryFilter !== "all" && h.category !== categoryFilter) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchTitle = h.title.toLowerCase().includes(q);
      const matchNumber = (h.hymnalNumber ?? "").toLowerCase().includes(q);
      const matchKey = (h.musicalKey ?? "").toLowerCase().includes(q);
      const matchNotes = (h.notes ?? "").toLowerCase().includes(q);
      return matchTitle || matchNumber || matchKey || matchNotes;
    }
    return true;
  });

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await saveHymnAction(formData);
      setFeedback(res);
      if (res.ok) form.reset();
    });
  }

  function handleUpdate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await saveHymnAction(formData);
      setFeedback(res);
      if (res.ok) setEditingHymn(null);
    });
  }

  function handleArchive(hymn: HymnRow) {
    if (
      !window.confirm(
        `Deseja remover "${hymn.title}" do catálogo ativo? As escalas onde ele já foi usado continuarão intactas.`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await archiveHymnAction(hymn.id, hymn.title);
      setFeedback(res);
    });
  }

  function handleRestore(hymn: HymnRow) {
    startTransition(async () => {
      const res = await restoreHymnAction(hymn.id, hymn.title);
      setFeedback(res);
    });
  }

  function handleSaveDefaultCount(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateDefaultHymnCountAction(formData);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Catálogo de Hinos
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Organize o repertório da igreja com número no hinário, tom musical,
          categoria e observações. Exclusões preservam o histórico de cultos.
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

      {/* Regra Padrão de Hinos por Culto */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <SlidersHorizontal size={16} className="text-indigo-700" />
              Quantidade padrão de hinos por culto
            </h2>
            <p className="mt-1 text-xs leading-5 text-slate-600">
              Define quantas músicas vêm pré-configuradas ao criar ou gerar
              escalas. Você poderá alterar livremente essa quantidade em qualquer
              data específica (ex.: 1 hino, 2 hinos ou 5 hinos) sem afetar os
              demais cultos.
            </p>
          </div>

          {canManageSettings ? (
            <form
              onSubmit={handleSaveDefaultCount}
              className="flex items-center gap-2"
            >
              <input
                name="default_hymn_count"
                type="number"
                min={0}
                max={30}
                defaultValue={defaultHymnCount}
                required
                className="w-20 rounded-xl border border-slate-300 px-3 py-2 text-center text-sm font-semibold outline-none focus:border-indigo-600"
              />
              <button
                type="submit"
                disabled={isPending}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Salvar padrão
              </button>
            </form>
          ) : (
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
              Padrão atual: {defaultHymnCount} hino(s) por culto
            </span>
          )}
        </div>
      </div>

      {/* Formulário de Cadastro de Hino */}
      <form
        onSubmit={handleCreate}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Plus size={18} className="text-indigo-700" />
          Adicionar hino ao catálogo
        </h2>

        <datalist id="musical-keys-list">
          {MUSICAL_KEYS.map((k) => (
            <option key={k} value={k} />
          ))}
        </datalist>

        <datalist id="hymn-categories-list">
          {HYMN_CATEGORIES.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Nome do hino *
            </label>
            <input
              name="title"
              type="text"
              required
              minLength={2}
              placeholder="Ex.: Grande é o Senhor, Quão Grande És Tu..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Número no hinário (opcional)
            </label>
            <input
              name="hymnal_number"
              type="text"
              placeholder="Ex.: 15, HC 526..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Tom musical (opcional)
            </label>
            <input
              name="musical_key"
              type="text"
              list="musical-keys-list"
              placeholder="Ex.: G, D, Am, Bb..."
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
              list="hymn-categories-list"
              placeholder="Ex.: Adoração, Celebração..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">
              Observações (opcional)
            </label>
            <input
              name="notes"
              type="text"
              placeholder="Ex.: Andamento lento, introdução no teclado, medley..."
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
            {isPending ? "Salvando..." : "Cadastrar hino"}
          </button>
        </div>
      </form>

      {/* Filtros e Listagem */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative min-w-[230px] flex-1 max-w-sm">
              <Search
                size={16}
                className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar hino, número, tom..."
                className="w-full rounded-xl border border-slate-300 py-2 pr-3.5 pl-9 text-sm outline-none focus:border-indigo-600"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
            >
              <option value="all">Todas as categorias</option>
              {existingCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            {(
              [
                ["active", "Ativos"],
                ["archived", "Arquivados"],
                ["all", "Todos"]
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
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
            <Music2 className="mx-auto text-slate-400" size={30} />
            <p className="mt-2 text-sm font-medium text-slate-700">
              Nenhum hino encontrado para este filtro.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Cadastre os hinos acima para selecioná-los nas escalas dos cultos.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="py-3 pr-4">Nº</th>
                  <th className="px-4 py-3">Nome do hino</th>
                  <th className="px-4 py-3">Tom</th>
                  <th className="px-4 py-3">Categoria</th>
                  <th className="px-4 py-3">Observações</th>
                  <th className="py-3 pl-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((h) => (
                  <tr
                    key={h.id}
                    className={`hover:bg-slate-50/70 ${!h.active ? "opacity-70" : ""}`}
                  >
                    <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-slate-600">
                      {h.hymnalNumber ?? "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-900">
                          {h.title}
                        </span>
                        {!h.active && (
                          <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            Arquivado
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      {h.musicalKey ? (
                        <span className="inline-flex rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-800">
                          {h.musicalKey}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {h.category ? (
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {h.category}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                    <td className="max-w-xs truncate px-4 py-3.5 text-xs text-slate-600">
                      {h.notes ?? "—"}
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {h.active ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingHymn(h)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              <Pencil size={13} />
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleArchive(h)}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                              title="Exclusão lógica preservando histórico"
                            >
                              <Archive size={13} />
                              Excluir
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleRestore(h)}
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <RotateCcw size={13} />
                            Restaurar
                          </button>
                        )}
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
      {editingHymn && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Editar hino</h3>
              <button
                type="button"
                onClick={() => setEditingHymn(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdate} className="mt-4 space-y-4">
              <input type="hidden" name="id" value={editingHymn.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nome do hino *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  minLength={2}
                  defaultValue={editingHymn.title}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Número no hinário
                  </label>
                  <input
                    name="hymnal_number"
                    type="text"
                    defaultValue={editingHymn.hymnalNumber ?? ""}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Tom musical
                  </label>
                  <input
                    name="musical_key"
                    type="text"
                    list="musical-keys-list"
                    defaultValue={editingHymn.musicalKey ?? ""}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Categoria
                </label>
                <input
                  name="category"
                  type="text"
                  list="hymn-categories-list"
                  defaultValue={editingHymn.category ?? ""}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observações
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={editingHymn.notes ?? ""}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingHymn(null)}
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