"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeftRight,
  CalendarOff,
  History,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  Trash2,
  Undo2,
  Plus,
  X,
  ArrowRight
} from "lucide-react";
import {
  formatDateBR,
  getWeekdayNameFromIso,
  normalizeTimeHHMM
} from "@/lib/calendar/recurrence";
import {
  registerDirectSubstitutionAction,
  undoSubstitutionAction,
  createUnavailabilityAction,
  deleteUnavailabilityAction,
  type AffectedServiceAlert
} from "./actions";

export type ServiceAssignmentSlot = {
  assignmentId: string;
  memberId: string | null;
  memberName: string;
  functionId: string | null;
  functionName: string | null;
  isSubstitute: boolean;
};

export type UpcomingServiceOption = {
  id: string;
  serviceDate: string;
  startsAt: string | null;
  title: string;
  status: "draft" | "published" | "cancelled";
  assignments: ServiceAssignmentSlot[];
};

export type TeamMemberOption = {
  id: string;
  fullName: string;
  functionIds: string[];
  functionNames: string[];
};

export type FunctionOption = {
  id: string;
  name: string;
};

export type UnavailabilityRow = {
  id: string;
  memberId: string;
  memberName: string;
  type: "unavailable" | "vacation" | "absence";
  startDate: string;
  endDate: string;
  reason: string | null;
};

export type SubstitutionHistoryRow = {
  id: string;
  serviceId: string;
  serviceDate: string;
  startsAt: string | null;
  serviceTitle: string;
  absentName: string;
  substituteName: string;
  functionName: string | null;
  reason: string | null;
  createdAt: string;
};

const TYPE_LABELS: Record<UnavailabilityRow["type"], string> = {
  unavailable: "Indisponibilidade",
  vacation: "Férias / Afastamento",
  absence: "Falta registrada"
};

export function SubstitutionsClient({
  services,
  members,
  functions,
  unavailabilities,
  history,
  canManageUnavailabilities,
  todayIso,
  initialServiceId,
  initialAssignmentId
}: {
  services: UpcomingServiceOption[];
  members: TeamMemberOption[];
  functions: FunctionOption[];
  unavailabilities: UnavailabilityRow[];
  history: SubstitutionHistoryRow[];
  canManageUnavailabilities: boolean;
  todayIso: string;
  initialServiceId?: string;
  initialAssignmentId?: string;
}) {
  const defaultSvc =
    services.find((s) => s.id === initialServiceId) ?? services[0] ?? null;

  const [tab, setTab] = useState<"substitute" | "unavailability" | "history">(
    "substitute"
  );
  const [selectedServiceId, setSelectedServiceId] = useState<string>(
    defaultSvc?.id ?? ""
  );
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string>(
    initialAssignmentId ?? defaultSvc?.assignments[0]?.assignmentId ?? ""
  );
  const [selectedFunctionId, setSelectedFunctionId] = useState<string>(
    () => {
      const slot =
        defaultSvc?.assignments.find(
          (a) => a.assignmentId === initialAssignmentId
        ) ?? defaultSvc?.assignments[0];
      return slot?.functionId ?? "";
    }
  );
  const [substituteMemberId, setSubstituteMemberId] = useState<string>("");

  const [feedback, setFeedback] = useState<{
    ok: boolean;
    message: string;
    affectedServices?: AffectedServiceAlert[];
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const currentService =
    services.find((s) => s.id === selectedServiceId) ?? null;
  const currentSlot =
    currentService?.assignments.find(
      (a) => a.assignmentId === selectedAssignmentId
    ) ?? null;

  function handleServiceChange(nextServiceId: string) {
    setSelectedServiceId(nextServiceId);
    const svc = services.find((s) => s.id === nextServiceId);
    const firstSlot = svc?.assignments[0] ?? null;
    setSelectedAssignmentId(firstSlot?.assignmentId ?? "");
    setSelectedFunctionId(firstSlot?.functionId ?? "");
    setSubstituteMemberId("");
  }

  function handleAssignmentChange(nextAssignmentId: string) {
    setSelectedAssignmentId(nextAssignmentId);
    const slot = currentService?.assignments.find(
      (a) => a.assignmentId === nextAssignmentId
    );
    setSelectedFunctionId(slot?.functionId ?? "");
    if (slot?.memberId === substituteMemberId) {
      setSubstituteMemberId("");
    }
  }

  function jumpToSubstitute(serviceId: string, assignmentId: string) {
    setTab("substitute");
    setSelectedServiceId(serviceId);
    setSelectedAssignmentId(assignmentId);
    const svc = services.find((s) => s.id === serviceId);
    const slot = svc?.assignments.find((a) => a.assignmentId === assignmentId);
    setSelectedFunctionId(slot?.functionId ?? "");
    setSubstituteMemberId("");
  }

  // Checa alertas para o candidato a substituto na data do culto
  const selectedSubstitute =
    members.find((m) => m.id === substituteMemberId) ?? null;

  const isSubstituteUnavailableOnDate = Boolean(
    selectedSubstitute &&
      currentService &&
      unavailabilities.some(
        (u) =>
          u.memberId === selectedSubstitute.id &&
          u.startDate <= currentService.serviceDate &&
          u.endDate >= currentService.serviceDate
      )
  );

  const isSubstituteAlreadyInService = Boolean(
    selectedSubstitute &&
      currentService &&
      currentService.assignments.some(
        (a) =>
          a.memberId === selectedSubstitute.id &&
          a.assignmentId !== selectedAssignmentId
      )
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Substituições e Disponibilidades
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Troque quem vai tocar em um culto específico em segundos sem alterar
            as escalas das semanas seguintes.
          </p>
        </div>

        <Link
          href="/admin/escalas"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Ver todas as escalas
          <ArrowRight size={16} />
        </Link>
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm ${
            feedback.ok
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-red-200 bg-red-50 text-red-800"
          }`}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {feedback.ok ? (
                <CheckCircle2 size={18} className="shrink-0" />
              ) : (
                <AlertCircle size={18} className="shrink-0" />
              )}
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

          {feedback.affectedServices && feedback.affectedServices.length > 0 && (
            <div className="mt-3 space-y-2 border-t border-emerald-200/80 pt-3">
              <p className="text-xs font-bold text-amber-900">
                Cultos que precisam de substituto:
              </p>
              {feedback.affectedServices.map((aff) => (
                <div
                  key={aff.assignmentId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
                >
                  <span>
                    <strong>{formatDateBR(aff.serviceDate)}</strong> —{" "}
                    {aff.title}
                    {aff.functionName ? ` (${aff.functionName})` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      jumpToSubstitute(aff.serviceId, aff.assignmentId)
                    }
                    className="rounded-lg bg-indigo-700 px-3 py-1 font-semibold text-white hover:bg-indigo-800"
                  >
                    Substituir agora
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Abas */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-xs">
        <button
          type="button"
          onClick={() => setTab("substitute")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === "substitute"
              ? "bg-indigo-700 text-white"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <ArrowLeftRight size={15} />
          Substituição Rápida
        </button>

        {canManageUnavailabilities && (
          <button
            type="button"
            onClick={() => setTab("unavailability")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === "unavailability"
                ? "bg-indigo-700 text-white"
                : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            <CalendarOff size={15} />
            Indisponibilidades e Férias ({unavailabilities.length})
          </button>
        )}

        <button
          type="button"
          onClick={() => setTab("history")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === "history"
              ? "bg-indigo-700 text-white"
              : "text-slate-700 hover:bg-slate-100"
          }`}
        >
          <History size={15} />
          Histórico de Trocas ({history.length})
        </button>
      </div>

      {/* ABA 1: SUBSTITUIÇÃO RÁPIDA */}
      {tab === "substitute" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-slate-900">
            Trocar integrante em um culto
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Escolha a data do culto, quem avisou que não poderá ir e quem vai
            cobrir. A alteração vale somente para esta data.
          </p>

          {services.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              Nenhuma escala futura encontrada.{" "}
              <Link
                href="/admin/escalas"
                className="font-semibold text-indigo-700 underline"
              >
                Crie ou gere escalas primeiro.
              </Link>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                startTransition(async () => {
                  const res = await registerDirectSubstitutionAction(fd);
                  setFeedback(res);
                  if (res.ok) {
                    setSubstituteMemberId("");
                  }
                });
              }}
              className="mt-5 space-y-4"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    1. Culto / Data *
                  </label>
                  <select
                    name="service_id"
                    value={selectedServiceId}
                    onChange={(e) => handleServiceChange(e.target.value)}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                  >
                    {services.map((s) => (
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
                    2. Quem vai sair desta escala *
                  </label>
                  <select
                    name="assignment_id"
                    value={selectedAssignmentId}
                    onChange={(e) => handleAssignmentChange(e.target.value)}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                  >
                    {currentService?.assignments.length ? (
                      currentService.assignments.map((a) => (
                        <option key={a.assignmentId} value={a.assignmentId}>
                          {a.memberName}
                          {a.functionName ? ` — ${a.functionName}` : ""}
                        </option>
                      ))
                    ) : (
                      <option value="">
                        Nenhum integrante escalado neste culto
                      </option>
                    )}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    3. Quem vai cobrir *
                  </label>
                  <select
                    name="substitute_member_id"
                    value={substituteMemberId}
                    onChange={(e) => setSubstituteMemberId(e.target.value)}
                    required
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="">Selecione quem vai entrar...</option>
                    {members
                      .filter((m) => m.id !== currentSlot?.memberId)
                      .map((m) => {
                        const playsRole =
                          selectedFunctionId &&
                          m.functionIds.includes(selectedFunctionId);
                        return (
                          <option key={m.id} value={m.id}>
                            {m.fullName}
                            {playsRole ? " ★" : ""}
                            {m.functionNames.length > 0
                              ? ` (${m.functionNames.join(", ")})`
                              : ""}
                          </option>
                        );
                      })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Função / Instrumento
                  </label>
                  <select
                    name="function_id"
                    value={selectedFunctionId}
                    onChange={(e) => setSelectedFunctionId(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="">Manter função atual</option>
                    {functions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Motivo (opcional)
                  </label>
                  <input
                    name="reason"
                    type="text"
                    placeholder="Ex.: Viagem, trabalho, imprevisto..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              {(isSubstituteUnavailableOnDate || isSubstituteAlreadyInService) && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-700" />
                  <div>
                    {isSubstituteUnavailableOnDate && (
                      <p>
                        <strong>Aviso:</strong> {selectedSubstitute?.fullName}{" "}
                        tem indisponibilidade registrada para{" "}
                        {currentService
                          ? formatDateBR(currentService.serviceDate)
                          : "esta data"}
                        .
                      </p>
                    )}
                    {isSubstituteAlreadyInService && (
                      <p>
                        <strong>Aviso:</strong> {selectedSubstitute?.fullName}{" "}
                        já está escalado(a) em outra função neste mesmo culto.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                {currentService && (
                  <Link
                    href={`/admin/escalas/${currentService.id}`}
                    className="text-xs font-semibold text-indigo-700 hover:underline"
                  >
                    Abrir escala completa de {formatDateBR(currentService.serviceDate)}
                  </Link>
                )}

                <button
                  type="submit"
                  disabled={
                    isPending ||
                    !selectedAssignmentId ||
                    !substituteMemberId
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                >
                  <ArrowLeftRight size={16} />
                  {isPending ? "Salvando troca..." : "Confirmar substituição"}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ABA 2: INDISPONIBILIDADES E FÉRIAS */}
      {tab === "unavailability" && canManageUnavailabilities && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-bold text-slate-900">
              Registrar data em que um integrante não pode ir
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Ao cadastrar, o sistema avisa automaticamente se a pessoa já
              estiver escalada nesse período e bloqueia no gerador automático.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const fd = new FormData(form);
                startTransition(async () => {
                  const res = await createUnavailabilityAction(fd);
                  setFeedback(res);
                  if (res.ok) form.reset();
                });
              }}
              className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Integrante *
                </label>
                <select
                  name="member_id"
                  required
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="">Selecione...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.fullName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tipo
                </label>
                <select
                  name="unavailability_type"
                  defaultValue="unavailable"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="unavailable">Indisponibilidade</option>
                  <option value="vacation">Férias / Viagem</option>
                  <option value="absence">Falta</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Data inicial *
                </label>
                <input
                  name="start_date"
                  type="date"
                  required
                  defaultValue={todayIso}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Data final (se vários dias)
                </label>
                <input
                  name="end_date"
                  type="date"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Motivo (opcional)
                </label>
                <input
                  name="reason"
                  type="text"
                  placeholder="Ex.: Trabalho, viagem..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end sm:col-span-2 lg:col-span-5">
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  <Plus size={14} />
                  Salvar indisponibilidade
                </button>
              </div>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <h3 className="text-sm font-bold text-slate-900">
              Indisponibilidades registradas
            </h3>

            {unavailabilities.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                Nenhuma indisponibilidade ou férias cadastrada.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {unavailabilities.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {u.memberName}
                        </span>
                        <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          {TYPE_LABELS[u.type]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-600">
                        {u.startDate === u.endDate
                          ? `Dia ${formatDateBR(u.startDate)}`
                          : `De ${formatDateBR(u.startDate)} até ${formatDateBR(
                              u.endDate
                            )}`}
                        {u.reason ? ` — ${u.reason}` : ""}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() =>
                        startTransition(async () => {
                          const res = await deleteUnavailabilityAction(u.id);
                          setFeedback(res);
                        })
                      }
                      className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                      title="Remover registro"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ABA 3: HISTÓRICO DE SUBSTITUIÇÕES */}
      {tab === "history" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-base font-bold text-slate-900">
            Histórico de Substituições Realizadas
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Registro de todas as trocas realizadas nas escalas.
          </p>

          {history.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              Nenhuma substituição registrada até o momento.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {history.map((h) => (
                <div
                  key={h.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-bold text-slate-900">
                        {formatDateBR(h.serviceDate)}
                      </span>
                      <span>• {h.serviceTitle}</span>
                      {h.startsAt && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={12} />
                          {normalizeTimeHHMM(h.startsAt)}
                        </span>
                      )}
                      {h.functionName && (
                        <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800">
                          {h.functionName}
                        </span>
                      )}
                    </div>

                    <p className="text-sm text-slate-800">
                      <strong className="text-emerald-800">
                        {h.substituteName}
                      </strong>{" "}
                      cobriu{" "}
                      <span className="line-through text-slate-500">
                        {h.absentName}
                      </span>
                      {h.reason ? ` — Motivo: ${h.reason}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/admin/escalas/${h.serviceId}`}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Ver escala
                    </Link>

                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => {
                        if (
                          window.confirm(
                            `Desfazer esta troca e colocar ${h.absentName} de volta na escala?`
                          )
                        ) {
                          startTransition(async () => {
                            const res = await undoSubstitutionAction(h.id);
                            setFeedback(res);
                          });
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                    >
                      <Undo2 size={13} />
                      Desfazer
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}