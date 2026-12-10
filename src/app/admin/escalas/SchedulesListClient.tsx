"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Wand2,
  Pencil,
  Send,
  EyeOff,
  Copy,
  Trash2,
  Clock,
  Users,
  Music2,
  CheckCircle2,
  AlertCircle,
  X,
  CalendarDays
} from "lucide-react";
import {
  formatDateBR,
  getWeekdayNameFromIso,
  normalizeTimeHHMM
} from "@/lib/calendar/recurrence";
import {
  createManualScheduleAction,
  toggleSchedulePublishAction,
  duplicateScheduleAction,
  deleteDraftScheduleAction
} from "./actions";

export type ScheduleSummaryRow = {
  id: string;
  serviceDate: string;
  startsAt: string | null;
  title: string;
  groupId: string | null;
  groupName: string | null;
  status: "draft" | "published" | "cancelled";
  defaultHymnCount: number;
  assignmentsCount: number;
  hymnsCount: number;
  notes: string | null;
};

export type GroupOption = {
  id: string;
  name: string;
};

export function SchedulesListClient({
  schedules,
  groups,
  defaultHymnCount,
  canPublish,
  todayIso
}: {
  schedules: ScheduleSummaryRow[];
  groups: GroupOption[];
  defaultHymnCount: number;
  canPublish: boolean;
  todayIso: string;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [periodFilter, setPeriodFilter] = useState<"upcoming" | "past" | "all">("upcoming");
  const [groupFilter, setGroupFilter] = useState<string>("all");

  const [showNewModal, setShowNewModal] = useState(false);
  const [duplicateTarget, setDuplicateTarget] = useState<ScheduleSummaryRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filtered = schedules.filter((s) => {
    if (statusFilter !== "all" && s.status !== statusFilter) return false;
    if (groupFilter !== "all" && s.groupId !== groupFilter) return false;
    if (periodFilter === "upcoming" && s.serviceDate < todayIso) return false;
    if (periodFilter === "past" && s.serviceDate >= todayIso) return false;
    return true;
  });

  function runAction(
    fn: () => Promise<{ ok: boolean; message: string; createdId?: string }>,
    onSuccess?: (createdId?: string) => void
  ) {
    startTransition(async () => {
      const res = await fn();
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && onSuccess) onSuccess(res.createdId);
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Escalas de Louvor
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cada escala é independente. Edite participantes, funções ou hinos de
            um culto específico sem afetar datas anteriores ou posteriores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setShowNewModal(true)}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            <Plus size={16} />
            Nova Escala Individual
          </button>

          <Link
            href="/admin/gerar-escalas"
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-800"
          >
            <Wand2 size={16} />
            Gerar Escalas Automaticamente
          </Link>
        </div>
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

      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["upcoming", "Próximas"],
              ["past", "Anteriores"],
              ["all", "Todas as datas"]
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setPeriodFilter(key)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                periodFilter === key
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-600"
          >
            <option value="all">Todos os status</option>
            <option value="draft">Rascunhos</option>
            <option value="published">Publicadas</option>
            <option value="cancelled">Canceladas</option>
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 outline-none focus:border-indigo-600"
          >
            <option value="all">Todos os grupos</option>
            {groups.map((g) => (
              <option key={g.id} value={g.id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de Escalas */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <CalendarDays className="mx-auto text-slate-400" size={32} />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            Nenhuma escala encontrada com esses filtros.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Crie uma escala individual ou use o gerador automático por período.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((s) => (
            <div
              key={s.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-slate-900">
                    {formatDateBR(s.serviceDate)}
                  </span>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {getWeekdayNameFromIso(s.serviceDate)}
                  </span>
                  {s.startsAt && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                      <Clock size={13} />
                      {normalizeTimeHHMM(s.startsAt)}
                    </span>
                  )}

                  {s.status === "published" && (
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                      Publicada
                    </span>
                  )}
                  {s.status === "draft" && (
                    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                      Rascunho
                    </span>
                  )}
                  {s.status === "cancelled" && (
                    <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                      Cancelada
                    </span>
                  )}
                </div>

                <p className="text-sm font-semibold text-slate-800">{s.title}</p>

                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1">
                    <Users size={13} />
                    <strong>{s.groupName ?? "Grupo não definido"}</strong>
                  </span>
                  <span>{s.assignmentsCount} integrante(s) escalado(s)</span>
                  <span className="inline-flex items-center gap-1">
                    <Music2 size={13} />
                    {s.hymnsCount}/{s.defaultHymnCount} hino(s)
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/admin/escalas/${s.id}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-800"
                >
                  <Pencil size={14} />
                  Abrir / Editar
                </Link>

                {canPublish && s.status === "draft" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() =>
                        toggleSchedulePublishAction(s.id, "published")
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Send size={13} />
                    Publicar
                  </button>
                )}

                {canPublish && s.status === "published" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() => toggleSchedulePublishAction(s.id, "draft"))
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <EyeOff size={13} />
                    Despublicar
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDuplicateTarget(s)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Copiar formação e hinos para outra data"
                >
                  <Copy size={13} />
                  Duplicar
                </button>

                {s.status === "draft" && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      if (
                        window.confirm(
                          `Excluir o rascunho "${s.title}" de ${formatDateBR(
                            s.serviceDate
                          )}?`
                        )
                      ) {
                        runAction(() => deleteDraftScheduleAction(s.id));
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL: NOVA ESCALA INDIVIDUAL */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Nova Escala Individual
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                runAction(
                  () => createManualScheduleAction(fd),
                  (createdId) => {
                    setShowNewModal(false);
                    if (createdId) {
                      router.push(`/admin/escalas/${createdId}`);
                    }
                  }
                );
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Título do culto *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue="Culto"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Data *
                  </label>
                  <input
                    name="service_date"
                    type="date"
                    required
                    defaultValue={todayIso}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Horário *
                  </label>
                  <input
                    name="starts_at"
                    type="time"
                    required
                    defaultValue="19:30"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Grupo responsável
                  </label>
                  <select
                    name="group_id"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="">Sem grupo fixo</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Qtd. de hinos
                  </label>
                  <input
                    name="default_hymn_count"
                    type="number"
                    min={0}
                    max={30}
                    defaultValue={defaultHymnCount}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-medium text-slate-800">
                <input
                  type="checkbox"
                  name="auto_fill_team"
                  value="true"
                  defaultChecked
                  className="accent-indigo-700"
                />
                <span>
                  Preencher automaticamente com os integrantes disponíveis do
                  grupo selecionado
                </span>
              </label>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observações
                </label>
                <input
                  name="notes"
                  type="text"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  {isPending ? "Criando..." : "Criar e abrir editor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DUPLICAR ESCALA */}
      {duplicateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Duplicar Escala
              </h3>
              <button
                type="button"
                onClick={() => setDuplicateTarget(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                const targetDate = String(fd.get("target_date") ?? "");
                const targetTime = String(fd.get("target_time") ?? "19:30");
                runAction(
                  () =>
                    duplicateScheduleAction(
                      duplicateTarget.id,
                      targetDate,
                      targetTime
                    ),
                  (createdId) => {
                    setDuplicateTarget(null);
                    if (createdId) {
                      router.push(`/admin/escalas/${createdId}`);
                    }
                  }
                );
              }}
              className="mt-4 space-y-4"
            >
              <p className="text-xs text-slate-600">
                Copia a equipe escalada e os hinos de{" "}
                <strong>
                  {duplicateTarget.title} ({formatDateBR(duplicateTarget.serviceDate)})
                </strong>{" "}
                para uma nova data como rascunho.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Nova data *
                  </label>
                  <input
                    name="target_date"
                    type="date"
                    required
                    defaultValue={todayIso}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Horário *
                  </label>
                  <input
                    name="target_time"
                    type="time"
                    required
                    defaultValue={normalizeTimeHHMM(duplicateTarget.startsAt)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setDuplicateTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  {isPending ? "Duplicando..." : "Duplicar escala"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}