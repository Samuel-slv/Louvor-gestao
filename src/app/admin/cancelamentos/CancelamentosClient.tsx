"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  CalendarX2,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Clock,
  Users,
  Music2,
  ArrowRight,
  X,
  Archive
} from "lucide-react";
import {
  formatDateBR,
  getWeekdayNameFromIso,
  normalizeTimeHHMM
} from "@/lib/calendar/recurrence";
import { cancelServiceAction, restoreServiceAction } from "./actions";

export type ServiceSummaryItem = {
  id: string;
  serviceDate: string;
  startsAt: string | null;
  title: string;
  groupName: string | null;
  status: "draft" | "published" | "cancelled";
  cancellationReason: string | null;
  assignedCount: number;
  hymnCount: number;
};

const CANCELLATION_CATEGORIES = [
  "Evento especial / Congresso",
  "Culto unificado / Rede",
  "Feriado / Recesso",
  "Manutenção / Problema estrutural",
  "Clima / Força maior",
  "Outro motivo"
];

function parseCategoryAndReason(raw: string | null): {
  category: string;
  reason: string;
} {
  if (!raw) {
    return { category: "Cancelado", reason: "Motivo não informado." };
  }
  const match = raw.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (match) {
    return {
      category: match[1],
      reason: match[2] || "Sem observações adicionais."
    };
  }
  return { category: "Cancelamento", reason: raw };
}

export function CancelamentosClient({
  activeServices,
  cancelledServices,
  canPublish
}: {
  activeServices: ServiceSummaryItem[];
  cancelledServices: ServiceSummaryItem[];
  canPublish: boolean;
}) {
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    activeServices[0]?.id ?? ""
  );
  const [category, setCategory] = useState<string>(CANCELLATION_CATEGORIES[0]);
  const [reason, setReason] = useState<string>("");
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const selectedService =
    activeServices.find((s) => s.id === selectedServiceId) ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Cancelamentos de Cultos
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cancele um culto específico registrando categoria e motivo. A
            escala fica arquivada e pode ser restaurada a qualquer momento.
          </p>
        </div>

        <Link
          href="/admin/escalas"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Ver Escalas
          <ArrowRight size={16} />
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

      {/* BLOCO 1: CANCELAR UM CULTO */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <CalendarX2 size={18} className="text-red-600" />
          Cancelar Culto Individualmente
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Os integrantes escalados e os hinos escolhidos não são apagados:
          ficam salvos caso o culto volte a acontecer.
        </p>

        {activeServices.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum culto ativo disponível para cancelamento.
          </p>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!selectedService) return;
              const confirmed = window.confirm(
                `Confirmar cancelamento de "${selectedService.title}" no dia ${formatDateBR(selectedService.serviceDate)}?`
              );
              if (!confirmed) return;

              const fd = new FormData(e.currentTarget);
              startTransition(async () => {
                const res = await cancelServiceAction(fd);
                setFeedback(res);
                if (res.ok) {
                  setReason("");
                  const next = activeServices.find(
                    (s) => s.id !== selectedService.id
                  );
                  setSelectedServiceId(next?.id ?? "");
                }
              });
            }}
            className="mt-4 space-y-4"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Culto a cancelar *
                </label>
                <select
                  name="service_id"
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                >
                  {activeServices.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatDateBR(s.serviceDate)} (
                      {getWeekdayNameFromIso(s.serviceDate)}) — {s.title}
                      {s.startsAt ? ` às ${normalizeTimeHHMM(s.startsAt)}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Categoria do cancelamento *
                </label>
                <select
                  name="category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                >
                  {CANCELLATION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {selectedService && (
              <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                <span>
                  Status atual:{" "}
                  <strong>
                    {selectedService.status === "published"
                      ? "Publicada"
                      : "Rascunho"}
                  </strong>
                </span>
                {selectedService.groupName && (
                  <span>• Grupo: {selectedService.groupName}</span>
                )}
                <span>
                  • {selectedService.assignedCount} integrante(s) escalado(s)
                </span>
                <span>• {selectedService.hymnCount} hino(s)</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Motivo / Justificativa *
              </label>
              <input
                name="reason"
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ex.: Culto unificado na igreja sede, congresso regional, feriado..."
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
              />
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-4">
              <button
                type="submit"
                disabled={isPending || !selectedServiceId}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                <CalendarX2 size={16} />
                {isPending ? "Cancelando..." : "Confirmar cancelamento"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* BLOCO 2: CULTOS CANCELADOS / ARQUIVADOS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Archive size={18} className="text-slate-700" />
              Cultos Cancelados e Arquivados ({cancelledServices.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Você pode abrir a escala arquivada ou restaurar o culto caso ele
              volte para a programação.
            </p>
          </div>
        </div>

        {cancelledServices.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum culto cancelado no momento.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {cancelledServices.map((c) => {
              const parsed = parseCategoryAndReason(c.cancellationReason);
              return (
                <div
                  key={c.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {formatDateBR(c.serviceDate)} (
                        {getWeekdayNameFromIso(c.serviceDate)})
                      </span>
                      <span className="text-sm font-semibold text-slate-700">
                        — {c.title}
                      </span>
                      {c.startsAt && (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock size={12} />
                          {normalizeTimeHHMM(c.startsAt)}
                        </span>
                      )}
                      <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-[11px] font-semibold text-red-800">
                        {parsed.category}
                      </span>
                    </div>

                    <p className="text-xs text-slate-700">
                      <strong>Motivo:</strong> {parsed.reason}
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      {c.groupName && <span>Grupo: {c.groupName}</span>}
                      <span className="inline-flex items-center gap-1">
                        <Users size={12} />
                        {c.assignedCount} integrante(s) arquivado(s)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Music2 size={12} />
                        {c.hymnCount} hino(s) arquivado(s)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/escalas/${c.id}`}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Ver escala
                    </Link>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await restoreServiceAction(c.id, "draft");
                          setFeedback(res);
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                    >
                      <RotateCcw size={13} />
                      Restaurar (Rascunho)
                    </button>

                    {canPublish && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          startTransition(async () => {
                            const res = await restoreServiceAction(
                              c.id,
                              "published"
                            );
                            setFeedback(res);
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                      >
                        <RotateCcw size={13} />
                        Restaurar e Publicar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}