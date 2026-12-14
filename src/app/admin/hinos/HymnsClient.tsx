"use client";

import { useState, useTransition } from "react";
import {
  Music2,
  Plus,
  Search,
  Pencil,
  Trash2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  SlidersHorizontal,
  PlayCircle,
  ExternalLink,
  ListMusic
} from "lucide-react";
import {
  saveHymnAction,
  deleteHymnAction,
  restoreHymnAction,
  updateDefaultHymnCountAction
} from "./actions";
import {
  HYMN_CATEGORIES,
  type HymnCategory,
  getHymnCategoryBadge,
  normalizeHymnCategory,
  getYouTubeId,
  CATEGORY_ICON_CLASSES
} from "@/lib/hymns/categories";

export type HymnRow = {
  id: string;
  title: string;
  hymnalNumber: string | null;
  musicalKey: string | null;
  category: string | null;
  musicStyle: string | null;
  linkUrl: string | null;
  notes: string | null;
  active: boolean;
  usageCount: number;
};

const CATEGORY_CHOICE_STYLES: Record<HymnCategory, { on: string; dot: string }> = {
  Pentecostal: { on: "border-purple-500 bg-purple-50 text-purple-900 ring-2 ring-purple-200", dot: "bg-purple-500" },
  Worship: { on: "border-blue-500 bg-blue-50 text-blue-900 ring-2 ring-blue-200", dot: "bg-blue-500" },
  Outro: { on: "border-green-500 bg-green-50 text-green-900 ring-2 ring-green-200", dot: "bg-green-500" }
};

const inputClass =
  "mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100";
const labelClass = "block text-sm font-semibold text-slate-700";

export function HymnCategoryBadge({
  category,
  musicStyle
}: {
  category: string | null;
  musicStyle: string | null;
}) {
  const badge = getHymnCategoryBadge(category, musicStyle);
  if (!badge) return null;
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${badge.className}`}>
      {badge.label}
    </span>
  );
}

/** Campos do hino (usados no cadastro e na edição). */
function HymnFormFields({ hymn }: { hymn?: HymnRow }) {
  const initialCategory = normalizeHymnCategory(hymn?.category);
  const [category, setCategory] = useState<HymnCategory | null>(initialCategory);
  const legacyStyle =
    initialCategory === "Outro" &&
    hymn?.category &&
    hymn.category.toLowerCase() !== "outro"
      ? hymn.category
      : "";

  return (
    <div className="space-y-4">
      <div>
        <label className={labelClass}>Nome do hino *</label>
        <input
          name="title"
          type="text"
          required
          minLength={2}
          defaultValue={hymn?.title ?? ""}
          placeholder="Ex.: Grande é o Senhor"
          className={inputClass}
        />
      </div>

      <fieldset>
        <legend className={labelClass}>Categoria *</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          {HYMN_CATEGORIES.map((c) => {
            const selected = category === c;
            return (
              <label
                key={c}
                className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border px-2 py-2.5 text-sm font-semibold transition ${
                  selected
                    ? CATEGORY_CHOICE_STYLES[c].on
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <input
                  type="radio"
                  name="category"
                  value={c}
                  required
                  checked={selected}
                  onChange={() => setCategory(c)}
                  className="sr-only"
                />
                <span className={`h-2.5 w-2.5 rounded-full ${CATEGORY_CHOICE_STYLES[c].dot}`} />
                {c}
              </label>
            );
          })}
        </div>
      </fieldset>

      {category === "Outro" && (
        <div>
          <label className={labelClass}>Qual estilo?</label>
          <input
            name="music_style"
            type="text"
            defaultValue={hymn?.musicStyle ?? legacyStyle}
            placeholder="Ex.: Forró, Rock, Hino clássico..."
            className={inputClass}
          />
        </div>
      )}

      <div>
        <label className={labelClass}>Link (YouTube, Spotify...)</label>
        <input
          name="link_url"
          type="url"
          inputMode="url"
          defaultValue={hymn?.linkUrl ?? ""}
          placeholder="https://www.youtube.com/watch?v=..."
          className={inputClass}
        />
      </div>

      <div>
        <label className={labelClass}>Descrição (opcional)</label>
        <textarea
          name="notes"
          rows={2}
          defaultValue={hymn?.notes ?? ""}
          placeholder="Ex.: Andamento lento, introdução no teclado..."
          className={inputClass}
        />
      </div>

    </div>
  );
}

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
  const [categoryFilter, setCategoryFilter] = useState<"all" | HymnCategory>("all");
  const [statusFilter, setStatusFilter] = useState<"active" | "archived">("active");
  const [showCreate, setShowCreate] = useState(false);
  const [createKey, setCreateKey] = useState(0);
  const [editingHymn, setEditingHymn] = useState<HymnRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const [playingId, setPlayingId] = useState<string | null>(null);

  const playingHymn = hymns.find((h) => h.id === playingId) ?? null;
  const playingVideoId = getYouTubeId(playingHymn?.linkUrl);

  function handlePlay(hymn: HymnRow) {
    if (getYouTubeId(hymn.linkUrl)) {
      setPlayingId((cur) => (cur === hymn.id ? null : hymn.id));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (hymn.linkUrl) {
      window.open(hymn.linkUrl, "_blank", "noopener,noreferrer");
    }
  }

  const archivedCount = hymns.filter((h) => !h.active).length;
  const countByCategory = (c: HymnCategory) =>
    hymns.filter((h) => h.active && normalizeHymnCategory(h.category) === c).length;

  const filtered = hymns.filter((h) => {
    if (statusFilter === "active" && !h.active) return false;
    if (statusFilter === "archived" && h.active) return false;
    if (categoryFilter !== "all" && normalizeHymnCategory(h.category) !== categoryFilter) {
      return false;
    }

    const q = search.trim().toLowerCase();
    if (q) {
      return (
        h.title.toLowerCase().includes(q) ||
        (h.hymnalNumber ?? "").toLowerCase().includes(q) ||
        (h.musicalKey ?? "").toLowerCase().includes(q) ||
        (h.musicStyle ?? "").toLowerCase().includes(q) ||
        (h.category ?? "").toLowerCase().includes(q) ||
        (h.notes ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await saveHymnAction(formData);
      setFeedback(res);
      if (res.ok) {
        setCreateKey((k) => k + 1); // limpa o formulário
        setShowCreate(false);
      }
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

  const activeTotal = hymns.filter((h) => h.active).length;

  function handleDelete(hymn: HymnRow) {
    if (
      !window.confirm(
        hymn.usageCount > 0
          ? `Excluir o hino "${hymn.title}"?\n\nEle está em ${hymn.usageCount} culto(s). Esses cultos continuam mostrando o nome, mas sem o botão Ouvir. Se quiser colocar outro no lugar, troque dentro de cada culto em "Ver e Editar Escalas".`
          : `Excluir o hino "${hymn.title}"?`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await deleteHymnAction(hymn.id, hymn.title);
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            <ListMusic size={28} className="text-indigo-700" />
            Repertório
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {activeTotal} {activeTotal === 1 ? "hino" : "hinos"} · toque em ▶ para ouvir
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate((v) => !v)}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-indigo-700 px-4 text-sm font-semibold text-white hover:bg-indigo-800"
        >
          {showCreate ? <X size={18} /> : <Plus size={18} />}
          {showCreate ? "Fechar" : "Adicionar hino"}
        </button>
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
            aria-label="Fechar aviso"
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Cadastro */}
      {showCreate && (
        <form
          key={createKey}
          onSubmit={handleCreate}
          className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs sm:p-6"
        >
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <Plus size={18} className="text-indigo-700" />
            Novo hino
          </h2>
          <HymnFormFields />
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="h-11 rounded-xl bg-indigo-700 px-5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              {isPending ? "Salvando..." : "Salvar hino"}
            </button>
          </div>
        </form>
      )}

      {/* Player (toca o vídeo do YouTube aqui mesmo) */}
      {playingHymn && playingVideoId && (
        <div className="sticky top-16 z-20 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 shadow-lg">
          <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-white">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Tocando agora</p>
              <p className="truncate text-sm font-semibold">{playingHymn.title}</p>
            </div>
            <button
              type="button"
              onClick={() => setPlayingId(null)}
              className="shrink-0 rounded-lg p-1.5 text-slate-300 hover:bg-white/10"
              aria-label="Fechar player"
            >
              <X size={20} />
            </button>
          </div>
          <div className="mx-auto aspect-video w-full max-w-3xl bg-black">
            <iframe
              key={playingVideoId}
              src={`https://www.youtube-nocookie.com/embed/${playingVideoId}?autoplay=1`}
              title={playingHymn.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="h-full w-full"
            />
          </div>
        </div>
      )}

      {/* Playlist */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
          <div className="relative">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar hino..."
              className="h-11 w-full rounded-xl border border-slate-300 pr-3.5 pl-10 text-sm outline-none focus:border-indigo-600"
            />
          </div>

          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter("all")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${
                categoryFilter === "all"
                  ? "bg-slate-900 text-white ring-slate-900"
                  : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
              }`}
            >
              Todos ({activeTotal})
            </button>
            {HYMN_CATEGORIES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategoryFilter(c)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 transition ${
                  categoryFilter === c
                    ? CATEGORY_CHOICE_STYLES[c].on
                    : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${CATEGORY_CHOICE_STYLES[c].dot}`} />
                {c} ({countByCategory(c)})
              </button>
            ))}
          </div>

          {(categoryFilter !== "all" || search.trim()) && (
            <p className="text-sm text-slate-600">
              Mostrando {filtered.length} de {statusFilter === "active" ? activeTotal : archivedCount}.{" "}
              <button
                type="button"
                onClick={() => {
                  setCategoryFilter("all");
                  setSearch("");
                }}
                className="font-semibold text-indigo-700 hover:underline"
              >
                Ver todos
              </button>
            </p>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <Music2 className="mx-auto text-slate-400" size={30} />
            <p className="mt-2 text-sm font-medium text-slate-700">Nenhum hino encontrado.</p>
            <p className="mt-1 text-sm text-slate-500">
              Clique em &quot;Adicionar hino&quot; para cadastrar.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-slate-100">
            {filtered.map((h, idx) => {
              const videoId = getYouTubeId(h.linkUrl);
              const cat = normalizeHymnCategory(h.category);
              const isPlaying = playingId === h.id;
              return (
                <li
                  key={h.id}
                  className={`flex items-center gap-3 px-3 py-2.5 sm:px-5 ${
                    isPlaying ? "bg-indigo-50" : "hover:bg-slate-50"
                  } ${!h.active ? "opacity-70" : ""}`}
                >
                  <span className="hidden w-6 shrink-0 text-right text-sm font-semibold text-slate-400 sm:block">
                    {idx + 1}
                  </span>

                  {/* Capa: clicar toca o hino */}
                  <button
                    type="button"
                    onClick={() => handlePlay(h)}
                    disabled={!h.linkUrl}
                    className="group relative h-12 w-20 shrink-0 overflow-hidden rounded-lg disabled:cursor-default"
                    aria-label={h.linkUrl ? `Ouvir ${h.title}` : "Sem link"}
                    title={h.linkUrl ? "Ouvir" : "Este hino não tem link"}
                  >
                    {videoId ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={`https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`}
                        alt=""
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span
                        className={`flex h-full w-full items-center justify-center ${
                          cat ? CATEGORY_ICON_CLASSES[cat] : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <Music2 size={20} />
                      </span>
                    )}
                    {h.linkUrl && (
                      <span
                        className={`absolute inset-0 flex items-center justify-center bg-black/40 text-white transition ${
                          isPlaying ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                        }`}
                      >
                        {videoId ? <PlayCircle size={22} /> : <ExternalLink size={18} />}
                      </span>
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <p
                      className={`line-clamp-2 text-sm leading-snug font-semibold ${
                        isPlaying ? "text-indigo-800" : "text-slate-900"
                      }`}
                    >
                      {h.title}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <HymnCategoryBadge category={h.category} musicStyle={h.musicStyle} />
                      <span className="text-xs text-slate-500">
                        {h.usageCount > 0
                          ? `Em ${h.usageCount} ${h.usageCount === 1 ? "culto" : "cultos"}`
                          : "Ainda não usado"}
                      </span>
                      {!h.active && (
                        <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          Arquivado
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    {h.active ? (
                      <button
                        type="button"
                        onClick={() => setEditingHymn(h)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                        aria-label={`Editar ${h.title}`}
                        title="Editar"
                      >
                        <Pencil size={17} />
                        <span className="hidden md:inline">Editar</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRestore(h)}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                        aria-label={`Restaurar ${h.title}`}
                        title="Restaurar"
                      >
                        <RotateCcw size={17} />
                        <span className="hidden md:inline">Restaurar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDelete(h)}
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-slate-500 hover:bg-red-50 hover:text-red-700"
                      aria-label={`Excluir ${h.title}`}
                      title="Excluir"
                    >
                      <Trash2 size={17} />
                      <span className="hidden md:inline">Excluir</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {archivedCount > 0 && (
          <div className="border-t border-slate-100 px-4 py-3 text-right sm:px-5">
            <button
              type="button"
              onClick={() => setStatusFilter((st) => (st === "active" ? "archived" : "active"))}
              className="text-sm font-semibold text-slate-600 hover:underline"
            >
              {statusFilter === "active" ? `Ver arquivados (${archivedCount})` : "Voltar aos ativos"}
            </button>
          </div>
        )}
      </div>

      {/* Quantidade padrão de hinos por culto */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-2xl">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <SlidersHorizontal size={16} className="text-indigo-700" />
              Quantidade padrão de hinos por culto
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Quantos hinos cada culto novo já vem prevendo. Dá para mudar em
              cada culto depois.
            </p>
          </div>

          {canManageSettings ? (
            <form onSubmit={handleSaveDefaultCount} className="flex items-center gap-2">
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
                className="h-10 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Salvar
              </button>
            </form>
          ) : (
            <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-semibold text-indigo-800">
              Padrão atual: {defaultHymnCount} hino(s) por culto
            </span>
          )}
        </div>
      </div>

      {/* Edição */}
      {editingHymn && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 sm:items-center sm:p-4">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">Editar hino</h3>
              <button
                type="button"
                onClick={() => setEditingHymn(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Fechar"
              >
                <X size={20} />
              </button>
            </div>

            <form key={editingHymn.id} onSubmit={handleUpdate} className="mt-4">
              <input type="hidden" name="id" value={editingHymn.id} />
              <HymnFormFields hymn={editingHymn} />
              <div className="mt-5 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setEditingHymn(null)}
                  className="h-11 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="h-11 rounded-xl bg-indigo-700 px-5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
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
