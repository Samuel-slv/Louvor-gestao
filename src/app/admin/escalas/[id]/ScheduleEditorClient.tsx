"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Send,
  EyeOff,
  Users,
  UserPlus,
  Trash2,
  Music2,
  Plus,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ArrowLeftRight,
  X
} from "lucide-react";
import {
  formatDateBR,
  getWeekdayNameFromIso,
  normalizeTimeHHMM
} from "@/lib/calendar/recurrence";
import {
  updateScheduleHeaderAction,
  toggleSchedulePublishAction,
  addScheduleAssignmentAction,
  updateScheduleAssignmentAction,
  removeScheduleAssignmentAction,
  fillGroupTeamAction,
  addScheduleHymnAction,
  removeScheduleHymnAction,
  moveScheduleHymnAction
} from "../actions";
import { registerDirectSubstitutionAction } from "@/app/admin/substituicoes/actions";

import { getHymnCategoryBadge } from "@/lib/hymns/categories";

export type ServiceDetail = {
  id: string;
  serviceDate: string;
  startsAt: string | null;
  title: string;
  groupId: string | null;
  status: "draft" | "published" | "cancelled";
  defaultHymnCount: number;
  notes: string | null;
  cancellationReason: string | null;
};

export type AssignmentRow = {
  id: string;
  memberId: string | null;
  memberName: string | null;
  functionId: string | null;
  functionName: string | null;
  sourceGroupId: string | null;
  sourceGroupName: string | null;
  assignmentLabel: string | null;
  isSubstitute: boolean;
  substitutedMemberName: string | null;
  status: "confirmed" | "absent" | "substituted";
  notes: string | null;
};

export type ServiceHymnRow = {
  id: string;
  hymnId: string | null;
  position: number;
  titleSnapshot: string;
  hymnalNumberSnapshot: string | null;
  keySnapshot: string | null;
  notes: string | null;
};

export type MemberChoice = {
  id: string;
  fullName: string;
  status: "active" | "inactive" | "unavailable";
  groupIds: string[];
  primaryFunctionId: string | null;
  isUnavailableOnDate: boolean;
  hasConflictOnDate: boolean;
};

export type FunctionChoice = {
  id: string;
  name: string;
};

export type GroupChoice = {
  id: string;
  name: string;
};

export type HymnChoice = {
  id: string;
  title: string;
  hymnalNumber: string | null;
  musicalKey: string | null;
  category: string | null;
  musicStyle: string | null;
};

export function ScheduleEditorClient({
  service,
  assignments,
  serviceHymns,
  members,
  functions,
  groups,
  hymnsCatalog,
  canPublish
}: {
  service: ServiceDetail;
  assignments: AssignmentRow[];
  serviceHymns: ServiceHymnRow[];
  members: MemberChoice[];
  functions: FunctionChoice[];
  groups: GroupChoice[];
  hymnsCatalog: HymnChoice[];
  canPublish: boolean;
}) {
  const [selectedMemberId, setSelectedMemberId] = useState("");
  const [selectedFunctionId, setSelectedFunctionId] = useState("");
  const [selectedSourceGroupId, setSelectedSourceGroupId] = useState(
    service.groupId ?? ""
  );
  const [hymnMode, setHymnMode] = useState<"catalog" | "custom">("catalog");
  const [subTarget, setSubTarget] = useState<AssignmentRow | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const chosenMember = members.find((m) => m.id === selectedMemberId) ?? null;

  const activeAssignments = assignments.filter((a) => a.status !== "substituted");
  const substitutedHistory = assignments.filter((a) => a.status === "substituted");

  function handleMemberSelect(memberId: string) {
    setSelectedMemberId(memberId);
    const m = members.find((item) => item.id === memberId);
    if (m) {
      if (m.primaryFunctionId) {
        setSelectedFunctionId(m.primaryFunctionId);
      }
      if (m.groupIds.length > 0) {
        setSelectedSourceGroupId(
          service.groupId && m.groupIds.includes(service.groupId)
            ? service.groupId
            : m.groupIds[0]
        );
      }
    }
  }

  function runAction(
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
      {/* Topo e status */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/escalas"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-700 hover:text-indigo-800"
          >
            <ArrowLeft size={16} />
            Voltar para Escalas
          </Link>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <h1 className="text-2xl font-bold text-slate-900">
              {service.title} — {formatDateBR(service.serviceDate)}
            </h1>
            <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {getWeekdayNameFromIso(service.serviceDate)}
            </span>

            {service.status === "published" && (
              <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-800">
                Publicada
              </span>
            )}
            {service.status === "draft" && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-xs font-semibold text-amber-800">
                Rascunho
              </span>
            )}
            {service.status === "cancelled" && (
              <span className="rounded-full border border-red-200 bg-red-50 px-3 py-0.5 text-xs font-semibold text-red-800">
                Cancelada
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500">
            Edição independente: qualquer alteração ou substituição feita aqui
            vale exclusivamente para este culto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {canPublish && service.status === "draft" && (
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                runAction(() =>
                  toggleSchedulePublishAction(service.id, "published")
                )
              }
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              <Send size={15} />
              Publicar Escala
            </button>
          )}

          {canPublish && service.status === "published" && (
            <button
              type="button"
              disabled={isPending}
              onClick={() =>
                runAction(() => toggleSchedulePublishAction(service.id, "draft"))
              }
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              <EyeOff size={15} />
              Voltar para Rascunho
            </button>
          )}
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

      {/* BLOCO 1: DADOS GERAIS DESTA ESCALA */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          runAction(() => updateScheduleHeaderAction(fd));
        }}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <input type="hidden" name="service_id" value={service.id} />

        <h2 className="text-base font-bold text-slate-900">
          1. Informações Gerais do Culto
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Título do culto *
            </label>
            <input
              name="title"
              type="text"
              required
              defaultValue={service.title}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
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
              defaultValue={service.serviceDate}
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
              defaultValue={normalizeTimeHHMM(service.startsAt)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Qtd. prevista de hinos
            </label>
            <input
              name="default_hymn_count"
              type="number"
              min={0}
              max={30}
              defaultValue={service.defaultHymnCount}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Grupo responsável principal
            </label>
            <select
              name="group_id"
              defaultValue={service.groupId ?? ""}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
            >
              <option value="">Sem grupo definido / Misto</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-slate-700">
              Observações gerais deste culto
            </label>
            <input
              name="notes"
              type="text"
              defaultValue={service.notes ?? ""}
              placeholder="Ex.: Ensaio 30 min antes, Santa Ceia..."
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
            />
          </div>
        </div>

        <div className="mt-4 flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Save size={14} />
            {isPending ? "Salvando..." : "Salvar dados gerais"}
          </button>
        </div>
      </form>

      {/* BLOCO 2: EQUIPE E INSTRUMENTOS ESCALADOS */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Users className="text-indigo-700" size={18} />
              2. Equipe Escalada ({activeAssignments.length})
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Adicione integrantes ou clique em <strong>Substituir</strong> se
              alguém avisar que não poderá ir neste culto.
            </p>
          </div>

          {service.groupId && (
            <button
              type="button"
              disabled={isPending}
              onClick={() => runAction(() => fillGroupTeamAction(service.id))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-100 disabled:opacity-60"
            >
              <Sparkles size={14} />
              Preencher equipe do grupo
            </button>
          )}
        </div>

        {/* Formulário para adicionar participante */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            runAction(
              () => addScheduleAssignmentAction(fd),
              () => {
                setSelectedMemberId("");
                form.reset();
              }
            );
          }}
          className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <input type="hidden" name="service_id" value={service.id} />

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Integrante
              </label>
              <select
                name="member_id"
                value={selectedMemberId}
                onChange={(e) => handleMemberSelect(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
              >
                <option value="">-- Vaga aberta / outro --</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.fullName}
                    {m.isUnavailableOnDate ? " (Indisponível na data)" : ""}
                    {m.hasConflictOnDate ? " (Já escalado no horário)" : ""}
                  </option>
                ))}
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
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
              >
                <option value="">Selecione a função</option>
                {functions.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Grupo de origem
              </label>
              <select
                name="source_group_id"
                value={selectedSourceGroupId}
                onChange={(e) => setSelectedSourceGroupId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
              >
                <option value="">Sem grupo específico</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Rótulo (se vaga aberta) ou obs.
              </label>
              <input
                name={selectedMemberId ? "notes" : "assignment_label"}
                type="text"
                placeholder={
                  selectedMemberId
                    ? "Ex.: Solo, apoio..."
                    : "Ex.: Convidado / Vaga aberta"
                }
                className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
              />
            </div>
          </div>

          {chosenMember &&
            (chosenMember.isUnavailableOnDate || chosenMember.hasConflictOnDate) && (
              <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                <AlertTriangle size={15} className="shrink-0 text-amber-700" />
                <span>
                  {chosenMember.isUnavailableOnDate &&
                    "Atenção: este integrante possui indisponibilidade/férias cadastrada nesta data. "}
                  {chosenMember.hasConflictOnDate &&
                    "Atenção: este integrante já está escalado em outro culto neste mesmo dia e horário."}
                </span>
              </div>
            )}

          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              <UserPlus size={14} />
              Adicionar à escala
            </button>
          </div>
        </form>

        {/* Lista de escalados */}
        {activeAssignments.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum integrante escalado neste culto ainda.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {activeAssignments.map((a) => (
              <form
                key={a.id}
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  runAction(() => updateScheduleAssignmentAction(fd));
                }}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
              >
                <input type="hidden" name="assignment_id" value={a.id} />
                <input type="hidden" name="service_id" value={service.id} />

                <div className="flex flex-1 flex-wrap items-center gap-2.5">
                  <select
                    name="member_id"
                    defaultValue={a.memberId ?? ""}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
                  >
                    <option value="">
                      {a.assignmentLabel ?? "Vaga aberta"}
                    </option>
                    {members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                      </option>
                    ))}
                  </select>

                  <select
                    name="function_id"
                    defaultValue={a.functionId ?? ""}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-800"
                  >
                    <option value="">Sem função</option>
                    {functions.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>

                  <select
                    name="source_group_id"
                    defaultValue={a.sourceGroupId ?? ""}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-700"
                  >
                    <option value="">Grupo não informado</option>
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>

                  <select
                    name="status"
                    defaultValue={a.status}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                  >
                    <option value="confirmed">Confirmado</option>
                    <option value="absent">Ausente</option>
                  </select>

                  <input
                    name="notes"
                    type="text"
                    defaultValue={a.notes ?? ""}
                    placeholder="Obs."
                    className="w-36 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
                  />

                  {a.isSubstitute && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                      {a.substitutedMemberName
                        ? `Substituindo ${a.substitutedMemberName}`
                        : "Substituto"}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {a.memberId && service.status !== "cancelled" && (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => setSubTarget(a)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                      title="Trocar este integrante por outro apenas neste culto"
                    >
                      <ArrowLeftRight size={13} />
                      Substituir
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={isPending}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Salvar
                  </button>

                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() =>
                        removeScheduleAssignmentAction(a.id, service.id)
                      )
                    }
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                    title="Remover desta escala"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </form>
            ))}
          </div>
        )}

        {substitutedHistory.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-600">
            <p className="font-semibold text-slate-800">
              Substituições registradas neste culto:
            </p>
            <ul className="mt-1.5 space-y-1">
              {substitutedHistory.map((s) => (
                <li key={s.id}>
                  • <span className="line-through">{s.memberName}</span>
                  {s.functionName ? ` (${s.functionName})` : ""}
                  {s.notes ? ` — ${s.notes}` : ""}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* BLOCO 3: REPERTÓRIO / HINOS DESTA ESCALA */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Music2 className="text-indigo-700" size={18} />
              3. Repertório de Hinos ({serviceHymns.length} de{" "}
              {service.defaultHymnCount} previsto(s))
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Escolha hinos do catálogo ou digite um hino avulso apenas para este
              culto.
            </p>
          </div>

          <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setHymnMode("catalog")}
              className={`rounded-lg px-3 py-1 transition ${
                hymnMode === "catalog"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Do catálogo
            </button>
            <button
              type="button"
              onClick={() => setHymnMode("custom")}
              className={`rounded-lg px-3 py-1 transition ${
                hymnMode === "custom"
                  ? "bg-white text-indigo-700 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Digitar hino avulso
            </button>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            runAction(() => addScheduleHymnAction(fd), () => form.reset());
          }}
          className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4"
        >
          <input type="hidden" name="service_id" value={service.id} />

          {hymnMode === "catalog" ? (
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Hino cadastrado *
                </label>
                <select
                  name="hymn_id"
                  required
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="">Selecione um hino...</option>
                  {hymnsCatalog.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.hymnalNumber ? `Nº ${h.hymnalNumber} - ` : ""}
                      {h.title}
                      {h.musicalKey ? ` (Tom: ${h.musicalKey})` : ""}
                      {getHymnCategoryBadge(h.category, h.musicStyle)
                        ? ` · ${getHymnCategoryBadge(h.category, h.musicStyle)?.label}`
                        : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tom neste culto (opcional)
                </label>
                <input
                  name="custom_key"
                  type="text"
                  placeholder="Ex.: G, Am, D..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observação
                </label>
                <input
                  name="notes"
                  type="text"
                  placeholder="Ex.: Abertura, Ofertório..."
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Nome do hino / louvor *
                </label>
                <input
                  name="custom_title"
                  type="text"
                  required
                  placeholder="Digite o título do hino"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Número (opcional)
                </label>
                <input
                  name="custom_number"
                  type="text"
                  placeholder="Ex.: 145"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Tom / Observação
                </label>
                <input
                  name="custom_key"
                  type="text"
                  placeholder="Ex.: C ou Abertura"
                  className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </div>
            </div>
          )}

          <div className="mt-3 flex justify-end">
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
            >
              <Plus size={14} />
              Adicionar hino
            </button>
          </div>
        </form>

        {serviceHymns.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhum hino definido para esta escala ainda.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {serviceHymns.map((h, idx) => (
              <div
                key={h.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-50 text-xs font-bold text-indigo-800">
                    {h.position}
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">
                      {h.hymnalNumberSnapshot
                        ? `Nº ${h.hymnalNumberSnapshot} — `
                        : ""}
                      {h.titleSnapshot}
                      {(() => {
                        const cat = hymnsCatalog.find((c) => c.id === h.hymnId);
                        const badge = cat
                          ? getHymnCategoryBadge(cat.category, cat.musicStyle)
                          : null;
                        return badge ? (
                          <span className={`ml-2 rounded-full px-2 py-0.5 text-xs font-bold ${badge.className}`}>
                            {badge.label}
                          </span>
                        ) : null;
                      })()}
                      {h.keySnapshot ? (
                        <span className="ml-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          Tom: {h.keySnapshot}
                        </span>
                      ) : null}
                    </p>
                    {h.notes && (
                      <p className="text-xs text-slate-500">{h.notes}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={isPending || idx === 0}
                    onClick={() =>
                      runAction(() =>
                        moveScheduleHymnAction(service.id, h.id, "up")
                      )
                    }
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Mover para cima"
                  >
                    <ArrowUp size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={isPending || idx === serviceHymns.length - 1}
                    onClick={() =>
                      runAction(() =>
                        moveScheduleHymnAction(service.id, h.id, "down")
                      )
                    }
                    className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Mover para baixo"
                  >
                    <ArrowDown size={14} />
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      runAction(() =>
                        removeScheduleHymnAction(h.id, service.id)
                      )
                    }
                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-red-700 hover:bg-red-100"
                    title="Remover hino"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL RÁPIDO DE SUBSTITUIÇÃO DIRETA */}
      {subTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-bold text-slate-900">
                Substituir Integrante
              </h3>
              <button
                type="button"
                onClick={() => setSubTarget(null)}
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
                  () => registerDirectSubstitutionAction(fd),
                  () => setSubTarget(null)
                );
              }}
              className="mt-4 space-y-4"
            >
              <input type="hidden" name="service_id" value={service.id} />
              <input type="hidden" name="assignment_id" value={subTarget.id} />
              <input
                type="hidden"
                name="function_id"
                value={subTarget.functionId ?? ""}
              />

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <p>
                  <strong>Saindo:</strong> {subTarget.memberName}
                  {subTarget.functionName ? ` (${subTarget.functionName})` : ""}
                </p>
                <p className="mt-1 text-slate-500">
                  A troca vale apenas para o dia{" "}
                  <strong>{formatDateBR(service.serviceDate)}</strong>.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Quem vai cobrir *
                </label>
                <select
                  name="substitute_member_id"
                  required
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-indigo-600"
                >
                  <option value="">Selecione um integrante do time...</option>
                  {members
                    .filter((m) => m.id !== subTarget.memberId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.fullName}
                        {m.isUnavailableOnDate ? " (Indisponível na data)" : ""}
                        {m.hasConflictOnDate ? " (Já escalado no horário)" : ""}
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
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setSubTarget(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  <ArrowLeftRight size={15} />
                  {isPending ? "Confirmando..." : "Confirmar troca"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}