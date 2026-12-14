"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Wand2,
  CalendarRange,
  Users,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  Music2,
  Save,
  Send,
  ArrowRight,
  SlidersHorizontal
} from "lucide-react";
import {
  WEEKDAY_NAMES,
  formatDateBR,
  getWeekdayNameFromIso,
  toIsoDateUTC
} from "@/lib/calendar/recurrence";
import type { RotationMode, PreviewServiceDraft } from "@/lib/schedule/generator";
import {
  generateSchedulePreviewAction,
  saveGeneratedSchedulesAction
} from "./actions";

export type GroupChoice = {
  id: string;
  name: string;
};

type PeriodPreset = "month" | "quarter" | "semester" | "year" | "custom";

function computePresetDates(preset: PeriodPreset, monthStr: string): {
  start: string;
  end: string;
} {
  const [yStr, mStr] = monthStr.split("-");
  const year = Number(yStr) || new Date().getFullYear();
  const monthIdx = (Number(mStr) || 1) - 1;

  const startDt = new Date(Date.UTC(year, monthIdx, 1));
  let monthsSpan = 1;
  if (preset === "quarter") monthsSpan = 3;
  else if (preset === "semester") monthsSpan = 6;
  else if (preset === "year") monthsSpan = 12;

  const endDt = new Date(Date.UTC(year, monthIdx + monthsSpan, 0));
  return {
    start: toIsoDateUTC(startDt),
    end: toIsoDateUTC(endDt)
  };
}

export function GenerateSchedulesClient({
  groups,
  rulesCount,
  defaultAllowLoan,
  defaultPreventConflicts,
  canPublish,
  initialMonth
}: {
  groups: GroupChoice[];
  rulesCount: number;
  defaultAllowLoan: boolean;
  defaultPreventConflicts: boolean;
  canPublish: boolean;
  initialMonth: string;
}) {
  const initialDates = computePresetDates("semester", initialMonth);

  const [preset, setPreset] = useState<PeriodPreset>("semester");
  const [selectedMonth, setSelectedMonth] = useState(initialMonth);
  const [startDate, setStartDate] = useState(initialDates.start);
  const [endDate, setEndDate] = useState(initialDates.end);

  const [selectedDays, setSelectedDays] = useState<number[]>([]);
  const [rotationMode, setRotationMode] = useState<RotationMode>("alternating");
  const [selectedGroupIds, setSelectedGroupIds] = useState<string[]>(
    groups.map((g) => g.id)
  );
  const [allowCrossGroupLoan, setAllowCrossGroupLoan] = useState(defaultAllowLoan);
  const [preventTimeConflicts, setPreventTimeConflicts] = useState(defaultPreventConflicts);
  const [suggestHymns, setSuggestHymns] = useState(true);

  const [previews, setPreviews] = useState<PreviewServiceDraft[]>([]);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isPending, startTransition] = useTransition();

  function handlePresetChange(nextPreset: PeriodPreset) {
    setPreset(nextPreset);
    if (nextPreset !== "custom") {
      const range = computePresetDates(nextPreset, selectedMonth);
      setStartDate(range.start);
      setEndDate(range.end);
    }
  }

  function handleMonthChange(nextMonth: string) {
    setSelectedMonth(nextMonth);
    if (preset !== "custom") {
      const range = computePresetDates(preset, nextMonth);
      setStartDate(range.start);
      setEndDate(range.end);
    }
  }

  function toggleDay(day: number) {
    setSelectedDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }

  function toggleGroup(groupId: string) {
    setSelectedGroupIds((prev) =>
      prev.includes(groupId)
        ? prev.filter((id) => id !== groupId)
        : [...prev, groupId]
    );
  }

  function handleGeneratePreview() {
    setSavedSuccess(false);
    startTransition(async () => {
      const res = await generateSchedulePreviewAction({
        startDate,
        endDate,
        selectedDaysOfWeek: selectedDays,
        rotationMode,
        participatingGroupIds: selectedGroupIds,
        allowCrossGroupLoan,
        preventTimeConflicts,
        suggestHymns
      });
      setFeedback({ ok: res.ok, message: res.message });
      setPreviews(res.previews);
    });
  }

  function togglePreviewSelection(tempKey: string) {
    setPreviews((prev) =>
      prev.map((item) =>
        item.tempKey === tempKey ? { ...item, selected: !item.selected } : item
      )
    );
  }

  function changePreviewGroup(tempKey: string, nextGroupId: string) {
    const groupObj = groups.find((g) => g.id === nextGroupId) ?? null;
    setPreviews((prev) =>
      prev.map((item) =>
        item.tempKey === tempKey
          ? {
              ...item,
              groupId: groupObj?.id ?? null,
              groupName: groupObj?.name ?? null
            }
          : item
      )
    );
  }

  function handleSaveBatch(publishImmediately: boolean) {
    startTransition(async () => {
      const res = await saveGeneratedSchedulesAction({
        items: previews,
        publishImmediately
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setSavedSuccess(true);
        setPreviews([]);
      }
    });
  }

  const selectedCount = previews.filter((p) => p.selected).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Gerar Escalas Automaticamente
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure o período, o modo de rodízio e os grupos participantes,
            revise a prévia gerada e salve como rascunho ou publicada.
          </p>
        </div>

        <Link
          href="/admin/escalas"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Ver escalas cadastradas
          <ArrowRight size={16} />
        </Link>
      </div>

      {rulesCount === 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <strong>Atenção:</strong> Você ainda não cadastrou nenhuma regra de
          recorrência de culto.{" "}
          <Link href="/admin/calendario" className="font-bold underline">
            Clique aqui para configurar os dias da semana no Calendário
          </Link>{" "}
          antes de gerar escalas em lote.
        </div>
      )}

      {feedback && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.ok ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
            <span>{feedback.message}</span>
          </div>

          {savedSuccess && (
            <Link
              href="/admin/escalas"
              className="rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              Abrir lista de escalas
            </Link>
          )}
        </div>
      )}

      {/* PAINEL DE PARÂMETROS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <SlidersHorizontal className="text-indigo-700" size={18} />
          1. Parâmetros de Geração
        </h2>

        {/* Período */}
        <div className="mt-4">
          <label className="block text-xs font-semibold text-slate-700">
            Tipo de período
          </label>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {(
              [
                ["month", "Mês (1 mês)"],
                ["quarter", "Trimestre (3 meses)"],
                ["semester", "Semestre (6 meses)"],
                ["year", "Ano (12 meses)"],
                ["custom", "Datas personalizadas"]
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handlePresetChange(key)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                  preset === key
                    ? "bg-indigo-700 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          {preset !== "custom" && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Mês de início
              </label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => handleMonthChange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Data inicial *
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setPreset("custom");
                setStartDate(e.target.value);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Data final *
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setPreset("custom");
                setEndDate(e.target.value);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
            />
          </div>
        </div>

        {/* Filtro de dias da semana */}
        <div className="mt-5">
          <label className="block text-xs font-semibold text-slate-700">
            Filtrar dias da semana (deixe todos desmarcados para incluir todas
            as regras ativas do calendário)
          </label>
          <div className="mt-2 flex flex-wrap gap-2">
            {Object.entries(WEEKDAY_NAMES).map(([dayNum, label]) => {
              const num = Number(dayNum);
              const active = selectedDays.includes(num);
              return (
                <button
                  key={num}
                  type="button"
                  onClick={() => toggleDay(num)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "border-indigo-600 bg-indigo-50 text-indigo-800"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Modo de distribuição e grupos */}
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Modo de rodízio entre grupos
            </label>
            <div className="mt-2 space-y-2">
              {(
                [
                  [
                    "alternating",
                    "Alternado (sequencial)",
                    "Alterna entre os grupos selecionados em ordem contínua (Grupo 1, Grupo 2...)."
                  ],
                  [
                    "random",
                    "Aleatório equilibrado",
                    "Sorteia os grupos sem repetir o mesmo grupo em cultos consecutivos."
                  ],
                  [
                    "manual",
                    "Manual (somente datas e horários)",
                    "Cria as datas dos cultos sem escalar grupo automaticamente para você montar manualmente."
                  ]
                ] as const
              ).map(([mode, title, desc]) => (
                <label
                  key={mode}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition ${
                    rotationMode === mode
                      ? "border-indigo-600 bg-indigo-50/60"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="rotation_mode"
                    checked={rotationMode === mode}
                    onChange={() => setRotationMode(mode)}
                    className="mt-1 accent-indigo-700"
                  />
                  <div>
                    <p className="text-xs font-bold text-slate-900">{title}</p>
                    <p className="text-xs text-slate-600">{desc}</p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Grupos participantes do rodízio ({selectedGroupIds.length} selecionado(s))
              </label>
              {groups.length === 0 ? (
                <p className="mt-2 text-xs text-red-700">
                  Nenhum grupo ativo encontrado. Cadastre grupos primeiro.
                </p>
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {groups.map((g) => {
                    const checked = selectedGroupIds.includes(g.id);
                    return (
                      <label
                        key={g.id}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                          checked
                            ? "border-indigo-300 bg-indigo-50 text-indigo-950"
                            : "border-slate-200 bg-white text-slate-700"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleGroup(g.id)}
                          className="accent-indigo-700"
                        />
                        <span>{g.name}</span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2.5 font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={allowCrossGroupLoan}
                  onChange={(e) => setAllowCrossGroupLoan(e.target.checked)}
                  className="accent-indigo-700"
                />
                <span>
                  Permitir empréstimo automático de outro grupo se faltar função
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={preventTimeConflicts}
                  onChange={(e) => setPreventTimeConflicts(e.target.checked)}
                  className="accent-indigo-700"
                />
                <span>
                  Bloquear escalação dupla no mesmo dia e horário
                </span>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={suggestHymns}
                  onChange={(e) => setSuggestHymns(e.target.checked)}
                  className="accent-indigo-700"
                />
                <span>
                  Escolher os hinos automaticamente (dá para trocar depois em cada culto)
                </span>
              </label>
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-100 pt-4">
          <button
            type="button"
            disabled={isPending}
            onClick={handleGeneratePreview}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-800 disabled:opacity-60"
          >
            <Wand2 size={17} />
            {isPending ? "Calculando prévia..." : "Gerar prévia das escalas"}
          </button>
        </div>
      </div>

      {/* PAINEL DE PRÉVIA EDITÁVEL */}
      {previews.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CalendarRange className="text-indigo-700" size={18} />
                2. Prévia Gerada ({selectedCount} de {previews.length} selecionada(s))
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Revise cada data abaixo antes de gravar. Após salvar, você poderá
                editar cada culto individualmente.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={isPending || selectedCount === 0}
                onClick={() => handleSaveBatch(false)}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
              >
                <Save size={15} />
                Salvar como Rascunho ({selectedCount})
              </button>

              {canPublish && (
                <button
                  type="button"
                  disabled={isPending || selectedCount === 0}
                  onClick={() => handleSaveBatch(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Send size={15} />
                  Salvar e Publicar ({selectedCount})
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {previews.map((item) => (
              <div
                key={item.tempKey}
                className={`rounded-xl border p-4 transition ${
                  item.selected
                    ? "border-slate-200 bg-white"
                    : "border-slate-200 bg-slate-50 opacity-60"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={() => togglePreviewSelection(item.tempKey)}
                      className="mt-1 h-4 w-4 accent-indigo-700"
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">
                          {formatDateBR(item.date)}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {getWeekdayNameFromIso(item.date)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700">
                          <Clock size={13} />
                          {item.startsAt}
                        </span>
                      </div>
                      <p className="mt-0.5 text-sm font-semibold text-slate-800">
                        {item.title}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center gap-2">
                    <Users size={14} className="text-slate-500" />
                    <select
                      value={item.groupId ?? ""}
                      onChange={(e) =>
                        changePreviewGroup(item.tempKey, e.target.value)
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-indigo-600"
                    >
                      <option value="">Sem grupo definido</option>
                      {groups.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {item.assignments.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {item.assignments.map((a, idx) => (
                      <span
                        key={`${a.memberId}-${a.functionId}-${idx}`}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs ${
                          a.isLoan
                            ? "border-amber-200 bg-amber-50 text-amber-900"
                            : "border-slate-200 bg-slate-50 text-slate-800"
                        }`}
                      >
                        <strong className="font-semibold">{a.functionName}:</strong>
                        <span>{a.memberName}</span>
                        {a.isLoan && (
                          <span className="rounded bg-amber-200/70 px-1 text-[10px] font-bold">
                            Empréstimo
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}

                {item.hymns.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                    <Music2 size={13} className="text-indigo-700" />
                    {item.hymns.map((h) => (
                      <span
                        key={`${h.hymnId}-${h.position}`}
                        className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-900"
                      >
                        {h.position}.{" "}
                        {h.hymnalNumber ? `Nº ${h.hymnalNumber} - ` : ""}
                        {h.title}
                        {h.musicalKey ? ` (${h.musicalKey})` : ""}
                      </span>
                    ))}
                  </div>
                )}

                {item.warnings.length > 0 && (
                  <div className="mt-2.5 space-y-1">
                    {item.warnings.map((w, i) => (
                      <p
                        key={i}
                        className="flex items-center gap-1.5 text-xs text-amber-800"
                      >
                        <AlertTriangle size={13} className="shrink-0" />
                        <span>{w}</span>
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}