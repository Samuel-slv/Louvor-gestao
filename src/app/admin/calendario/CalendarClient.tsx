"use client";

import { useState, useTransition } from "react";
import {
  CalendarDays,
  Plus,
  Repeat,
  AlertTriangle,
  Pencil,
  Trash2,
  Power,
  Clock,
  Music2,
  Users,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  CalendarPlus
} from "lucide-react";
import {
  WEEKDAY_NAMES,
  NTH_WEEKDAY_LABELS,
  formatDateBR,
  getWeekdayNameFromIso,
  normalizeTimeHHMM
} from "@/lib/calendar/recurrence";
import {
  createRecurrenceRuleAction,
  updateRecurrenceRuleAction,
  toggleRecurrenceRuleAction,
  deleteRecurrenceRuleAction,
  applySuggestedRulesAction,
  createSingleServiceAction,
  updateSingleServiceAction,
  deleteFutureServiceAction,
  materializeCalendarRangeAction,
  createCalendarExceptionAction,
  deleteCalendarExceptionAction
} from "./actions";

export type RecurrenceRuleRow = {
  id: string;
  title: string;
  dayOfWeek: number;
  nthWeekday: number | null;
  startsAt: string;
  defaultGroupId: string | null;
  defaultGroupName: string | null;
  defaultHymnCount: number;
  active: boolean;
  validFrom: string | null;
  validUntil: string | null;
  notes: string | null;
};

export type CalendarExceptionRow = {
  id: string;
  recurrenceRuleId: string | null;
  recurrenceRuleTitle: string | null;
  exceptionDate: string;
  startsAt: string | null;
  exceptionType: "skip" | "special_service" | "reschedule";
  title: string | null;
  reason: string | null;
  notes: string | null;
};

export type ServiceCalendarRow = {
  id: string;
  serviceDate: string;
  startsAt: string | null;
  title: string;
  groupId: string | null;
  groupName: string | null;
  status: "draft" | "published" | "cancelled";
  defaultHymnCount: number;
  notes: string | null;
};

export type GroupOption = {
  id: string;
  name: string;
};

function StatusBadge({ status }: { status: ServiceCalendarRow["status"] }) {
  if (status === "published") {
    return (
      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
        Publicada
      </span>
    );
  }
  if (status === "cancelled") {
    return (
      <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
        Cancelado
      </span>
    );
  }
  return (
    <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
      Rascunho
    </span>
  );
}

export function CalendarClient({
  rules,
  exceptions,
  services,
  groups,
  defaultHymnCount,
  todayIso,
  defaultRangeStart,
  defaultRangeEnd
}: {
  rules: RecurrenceRuleRow[];
  exceptions: CalendarExceptionRow[];
  services: ServiceCalendarRow[];
  groups: GroupOption[];
  defaultHymnCount: number;
  todayIso: string;
  defaultRangeStart: string;
  defaultRangeEnd: string;
}) {
  const [activeTab, setActiveTab] = useState<"services" | "rules" | "exceptions">("services");
  const [periodFilter, setPeriodFilter] = useState<"upcoming" | "past" | "all">("upcoming");
  const [editingRule, setEditingRule] = useState<RecurrenceRuleRow | null>(null);
  const [editingService, setEditingService] = useState<ServiceCalendarRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredServices = services.filter((s) => {
    if (periodFilter === "upcoming") return s.serviceDate >= todayIso;
    if (periodFilter === "past") return s.serviceDate < todayIso;
    return true;
  });

  function handleAction(
    fn: () => Promise<{ ok: boolean; message: string }>,
    onSuccess?: () => void
  ) {
    startTransition(async () => {
      const res = await fn();
      setFeedback(res);
      if (res.ok && onSuccess) onSuccess();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Calendário e Programação de Cultos
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure livremente os dias da semana, recorrências (todos os domingos
            ou 1º ao 5º domingo), cultos individuais, exceções e múltiplos horários
            no mesmo dia.
          </p>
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

      {/* Abas de Navegação */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("services")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "services"
              ? "bg-indigo-700 text-white shadow-xs"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <CalendarDays size={16} />
          Cultos Programados ({services.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("rules")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "rules"
              ? "bg-indigo-700 text-white shadow-xs"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <Repeat size={16} />
          Regras de Recorrência ({rules.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("exceptions")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
            activeTab === "exceptions"
              ? "bg-indigo-700 text-white shadow-xs"
              : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          <AlertTriangle size={16} />
          Exceções e Datas Especiais ({exceptions.length})
        </button>
      </div>

      {/* ABA 1: CULTOS PROGRAMADOS */}
      {activeTab === "services" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fd = new FormData(form);
                handleAction(() => createSingleServiceAction(fd), () => form.reset());
              }}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CalendarPlus className="text-indigo-700" size={18} />
                Agendar culto individual ou data especial
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Crie um culto avulso ou segundo horário no mesmo dia sem precisar
                alterar regras recorrentes.
              </p>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Título do culto *
                  </label>
                  <input
                    name="title"
                    type="text"
                    required
                    defaultValue="Culto"
                    placeholder="Ex.: Culto da Manhã, Culto da Noite, Vigília..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Data *
                  </label>
                  <input
                    name="service_date"
                    type="date"
                    required
                    defaultValue={todayIso}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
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
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Grupo responsável (opcional)
                  </label>
                  <select
                    name="group_id"
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="">Definir depois / na geração</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Qtd. de hinos nesta data
                  </label>
                  <input
                    name="default_hymn_count"
                    type="number"
                    min={0}
                    max={30}
                    defaultValue={defaultHymnCount}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Observações (opcional)
                  </label>
                  <input
                    name="notes"
                    type="text"
                    placeholder="Ex.: Culto de Santa Ceia, Congresso..."
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  <Plus size={16} />
                  {isPending ? "Salvando..." : "Adicionar culto"}
                </button>
              </div>
            </form>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                handleAction(() => materializeCalendarRangeAction(fd));
              }}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                  <Repeat className="text-indigo-700" size={18} />
                  Criar datas das regras recorrentes no calendário
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-500">
                  Projeta automaticamente todas as regras de recorrência ativas
                  para o intervalo escolhido, respeitando exceções e sem
                  duplicar cultos já agendados.
                </p>

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Data inicial *
                    </label>
                    <input
                      name="start_date"
                      type="date"
                      required
                      defaultValue={defaultRangeStart}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Data final *
                    </label>
                    <input
                      name="end_date"
                      type="date"
                      required
                      defaultValue={defaultRangeEnd}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                  <strong>Regras ativas atualmente:</strong>{" "}
                  {rules.filter((r) => r.active).length} regra(s).{" "}
                  <button
                    type="button"
                    onClick={() => setActiveTab("rules")}
                    className="font-semibold text-indigo-700 underline"
                  >
                    Configurar regras
                  </button>
                </div>
              </div>

              <div className="mt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <CalendarDays size={16} />
                  {isPending ? "Criando datas..." : "Gerar datas no calendário"}
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                Agenda de cultos ({filteredServices.length})
              </h2>

              <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
                {(
                  [
                    ["upcoming", "Próximos"],
                    ["past", "Histórico anterior"],
                    ["all", "Todos"]
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPeriodFilter(key)}
                    className={`rounded-lg px-3 py-1.5 transition ${
                      periodFilter === key
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {filteredServices.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <CalendarDays className="mx-auto text-slate-400" size={28} />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  Nenhum culto encontrado para este filtro.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Agende um culto individual acima ou configure suas regras de
                  recorrência.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredServices.map((svc) => (
                  <div
                    key={svc.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {formatDateBR(svc.serviceDate)}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {getWeekdayNameFromIso(svc.serviceDate)}
                        </span>
                        {svc.startsAt && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                            <Clock size={13} />
                            {normalizeTimeHHMM(svc.startsAt)}
                          </span>
                        )}
                        <StatusBadge status={svc.status} />
                      </div>

                      <p className="text-sm font-semibold text-slate-800">
                        {svc.title}
                      </p>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Users size={13} />
                          {svc.groupName ?? "Grupo a definir"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Music2 size={13} />
                          {svc.defaultHymnCount} hino(s)
                        </span>
                        {svc.notes && <span>• {svc.notes}</span>}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingService(svc)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        title="Editar apenas esta ocorrência"
                      >
                        <Pencil size={13} />
                        Editar ocorrência
                      </button>

                      {svc.status === "draft" && (
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => {
                            if (
                              window.confirm(
                                `Excluir a ocorrência futura "${svc.title}" de ${formatDateBR(
                                  svc.serviceDate
                                )}?`
                              )
                            ) {
                              handleAction(() => deleteFutureServiceAction(svc.id));
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 size={13} />
                          Excluir
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA 2: REGRAS DE RECORRÊNCIA */}
      {activeTab === "rules" && (
        <div className="space-y-6">
          {rules.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-indigo-200 bg-indigo-50 p-5">
              <div>
                <h2 className="flex items-center gap-2 text-sm font-bold text-indigo-950">
                  <Sparkles className="text-indigo-700" size={17} />
                  Sugestão inicial opcional
                </h2>
                <p className="mt-1 text-xs text-indigo-900">
                  Deseja preencher a sugestão inicial com{" "}
                  <strong>Domingo, Quarta-feira e Sábado</strong>? Você poderá
                  editar, adicionar ou excluir qualquer dia livremente depois.
                </p>
              </div>
              <button
                type="button"
                disabled={isPending}
                onClick={() =>
                  handleAction(() => applySuggestedRulesAction(defaultHymnCount))
                }
                className="rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
              >
                Aplicar sugestão inicial
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const fd = new FormData(form);
              handleAction(() => createRecurrenceRuleAction(fd), () => form.reset());
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Plus className="text-indigo-700" size={18} />
              Criar regra de culto recorrente
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Alterações nas regras valem apenas para gerações futuras e nunca
              modificam escalas já criadas ou publicadas.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Nome / título do culto *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue="Culto"
                  placeholder="Ex.: Culto de Domingo, Culto de Ensino, Santa Ceia..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Dia da semana *
                </label>
                <select
                  name="day_of_week"
                  defaultValue="0"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  {Object.entries(WEEKDAY_NAMES).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Frequência no mês *
                </label>
                <select
                  name="nth_weekday"
                  defaultValue=""
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="">Todos do mês (semanal)</option>
                  <option value="1">1º do mês</option>
                  <option value="2">2º do mês</option>
                  <option value="3">3º do mês</option>
                  <option value="4">4º do mês</option>
                  <option value="5">5º do mês</option>
                </select>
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
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Grupo fixo (opcional)
                </label>
                <select
                  name="default_group_id"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="">Usar rodízio automático</option>
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Qtd. padrão de hinos
                </label>
                <input
                  name="default_hymn_count"
                  type="number"
                  min={0}
                  max={30}
                  defaultValue={defaultHymnCount}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Válido a partir de (opcional)
                </label>
                <input
                  name="valid_from"
                  type="date"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-3">
                <label className="block text-xs font-semibold text-slate-700">
                  Observações (opcional)
                </label>
                <input
                  name="notes"
                  type="text"
                  placeholder="Ex.: Culto principal da noite..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Válido até (opcional)
                </label>
                <input
                  name="valid_until"
                  type="date"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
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
                {isPending ? "Salvando..." : "Salvar regra de recorrência"}
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Regras cadastradas ({rules.length})
            </h2>

            {rules.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Nenhuma regra de recorrência cadastrada ainda.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {rules.map((r) => (
                  <div
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-4 first:pt-0 last:pb-0"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{r.title}</span>
                        <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
                          {WEEKDAY_NAMES[r.dayOfWeek]} —{" "}
                          {r.nthWeekday
                            ? NTH_WEEKDAY_LABELS[r.nthWeekday]
                            : "Todas as semanas"}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                          <Clock size={13} />
                          {normalizeTimeHHMM(r.startsAt)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            r.active
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {r.active ? "Ativa" : "Inativa"}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-slate-500">
                        Grupo: <strong>{r.defaultGroupName ?? "Rodízio automático"}</strong>{" "}
                        • {r.defaultHymnCount} hino(s)
                        {r.validFrom ? ` • De ${formatDateBR(r.validFrom)}` : ""}
                        {r.validUntil ? ` até ${formatDateBR(r.validUntil)}` : ""}
                        {r.notes ? ` • ${r.notes}` : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingRule(r)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil size={13} />
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleAction(() =>
                            toggleRecurrenceRuleAction(r.id, r.title, !r.active)
                          )
                        }
                        className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                          r.active
                            ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                        }`}
                      >
                        <Power size={13} />
                        {r.active ? "Desativar" : "Ativar"}
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          if (
                            window.confirm(
                              `Excluir a regra "${r.title}"? Cultos e escalas já gerados anteriormente continuarão intactos.`
                            )
                          ) {
                            handleAction(() => deleteRecurrenceRuleAction(r.id, r.title));
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 size={13} />
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA 3: EXCEÇÕES DE CALENDÁRIO */}
      {activeTab === "exceptions" && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const fd = new FormData(form);
              handleAction(() => createCalendarExceptionAction(fd), () => form.reset());
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="text-indigo-700" size={18} />
              Registrar exceção ou data especial
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Use exceções para pular uma recorrência em um feriado/evento ou
              adicionar uma data especial extra nas próximas gerações.
            </p>

            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Data *
                </label>
                <input
                  name="exception_date"
                  type="date"
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tipo de exceção *
                </label>
                <select
                  name="exception_type"
                  defaultValue="skip"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="skip">Pular culto recorrente nesta data</option>
                  <option value="special_service">Adicionar data especial</option>
                  <option value="reschedule">Reagendamento / observação</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Regra afetada (opcional)
                </label>
                <select
                  name="recurrence_rule_id"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="">Todas as regras do dia</option>
                  {rules.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title} ({WEEKDAY_NAMES[r.dayOfWeek]} {normalizeTimeHHMM(r.startsAt)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Horário (para data especial)
                </label>
                <input
                  name="starts_at"
                  type="time"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Título (para data especial)
                </label>
                <input
                  name="title"
                  type="text"
                  placeholder="Ex.: Culto de Ação de Graças, Vigília..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Motivo / observação
                </label>
                <input
                  name="reason"
                  type="text"
                  placeholder="Ex.: Congresso regional, feriado, evento externo..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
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
                {isPending ? "Salvando..." : "Salvar exceção"}
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Exceções registradas ({exceptions.length})
            </h2>

            {exceptions.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
                Nenhuma exceção de calendário registrada.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {exceptions.map((ex) => (
                  <div
                    key={ex.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {formatDateBR(ex.exceptionDate)}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            ex.exceptionType === "skip"
                              ? "bg-amber-50 text-amber-800"
                              : ex.exceptionType === "special_service"
                              ? "bg-indigo-50 text-indigo-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {ex.exceptionType === "skip"
                            ? "Pular ocorrência"
                            : ex.exceptionType === "special_service"
                            ? "Data especial"
                            : "Reagendamento"}
                        </span>
                        {ex.startsAt && (
                          <span className="text-xs font-medium text-slate-600">
                            às {normalizeTimeHHMM(ex.startsAt)}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        {ex.title ? <strong>{ex.title} • </strong> : null}
                        {ex.reason ?? "Sem motivo detalhado"}
                        {ex.recurrenceRuleTitle
                          ? ` (Regra: ${ex.recurrenceRuleTitle})`
                          : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        handleAction(() => deleteCalendarExceptionAction(ex.id))
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 size={13} />
                      Remover
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: EDITAR OCORRÊNCIA INDIVIDUAL */}
      {editingService && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Editar ocorrência individual
                </h3>
                <p className="text-xs text-slate-500">
                  Altera apenas este culto específico sem modificar outras datas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                handleAction(
                  () => updateSingleServiceAction(fd),
                  () => setEditingService(null)
                );
              }}
              className="mt-4 space-y-4"
            >
              <input type="hidden" name="id" value={editingService.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Título do culto *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue={editingService.title}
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
                    defaultValue={editingService.serviceDate}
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
                    defaultValue={normalizeTimeHHMM(editingService.startsAt)}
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
                    defaultValue={editingService.groupId ?? ""}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="">Sem grupo definido</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Quantidade de hinos neste culto
                  </label>
                  <input
                    name="default_hymn_count"
                    type="number"
                    min={0}
                    max={30}
                    defaultValue={editingService.defaultHymnCount}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observações
                </label>
                <input
                  name="notes"
                  type="text"
                  defaultValue={editingService.notes ?? ""}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  {isPending ? "Salvando..." : "Salvar alteração"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR REGRA DE RECORRÊNCIA */}
      {editingRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Editar regra de recorrência
                </h3>
                <p className="text-xs text-slate-500">
                  Afeta apenas gerações futuras; escalas já criadas não mudam.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRule(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                handleAction(
                  () => updateRecurrenceRuleAction(fd),
                  () => setEditingRule(null)
                );
              }}
              className="mt-4 space-y-4"
            >
              <input type="hidden" name="id" value={editingRule.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Título do culto *
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue={editingRule.title}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Dia da semana *
                  </label>
                  <select
                    name="day_of_week"
                    defaultValue={String(editingRule.dayOfWeek)}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  >
                    {Object.entries(WEEKDAY_NAMES).map(([val, label]) => (
                      <option key={val} value={val}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Frequência no mês
                  </label>
                  <select
                    name="nth_weekday"
                    defaultValue={
                      editingRule.nthWeekday !== null
                        ? String(editingRule.nthWeekday)
                        : ""
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="">Todos do mês (semanal)</option>
                    <option value="1">1º do mês</option>
                    <option value="2">2º do mês</option>
                    <option value="3">3º do mês</option>
                    <option value="4">4º do mês</option>
                    <option value="5">5º do mês</option>
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Horário *
                  </label>
                  <input
                    name="starts_at"
                    type="time"
                    required
                    defaultValue={normalizeTimeHHMM(editingRule.startsAt)}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Grupo fixo
                  </label>
                  <select
                    name="default_group_id"
                    defaultValue={editingRule.defaultGroupId ?? ""}
                    className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="">Rodízio</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Qtd. hinos
                  </label>
                  <input
                    name="default_hymn_count"
                    type="number"
                    min={0}
                    max={30}
                    defaultValue={editingRule.defaultHymnCount}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Válido a partir de
                  </label>
                  <input
                    name="valid_from"
                    type="date"
                    defaultValue={editingRule.validFrom ?? ""}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Válido até
                  </label>
                  <input
                    name="valid_until"
                    type="date"
                    defaultValue={editingRule.validUntil ?? ""}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observações
                </label>
                <input
                  name="notes"
                  type="text"
                  defaultValue={editingRule.notes ?? ""}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingRule(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  {isPending ? "Salvando..." : "Salvar regra"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}