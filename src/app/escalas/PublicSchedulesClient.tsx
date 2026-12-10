"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Users,
  Music2,
  Search,
  Copy,
  Check,
  AlertTriangle,
  Lock,
  Sparkles,
  Filter
} from "lucide-react";
import {
  formatDateBR,
  getWeekdayNameFromIso,
  normalizeTimeHHMM
} from "@/lib/calendar/recurrence";

export type PublicAssignment = {
  id: string;
  memberId: string | null;
  memberName: string;
  functionName: string | null;
  isSubstitute: boolean;
  substitutedMemberName: string | null;
  notes: string | null;
};

export type PublicHymn = {
  id: string;
  position: number;
  title: string;
  hymnalNumber: string | null;
  musicalKey: string | null;
  notes: string | null;
};

export type PublicServiceItem = {
  id: string;
  serviceDate: string;
  startsAt: string | null;
  title: string;
  groupId: string | null;
  groupName: string | null;
  status: "published" | "cancelled";
  notes: string | null;
  cancellationReason: string | null;
  assignments: PublicAssignment[];
  hymns: PublicHymn[];
};

export type PublicFilterOption = {
  id: string;
  name: string;
};

function parseCancellation(raw: string | null): string {
  if (!raw) return "Culto cancelado pela liderança.";
  const match = raw.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (match) {
    return match[2] ? `${match[1]} — ${match[2]}` : match[1];
  }
  return raw;
}

export function PublicSchedulesClient({
  upcomingServices,
  pastServices,
  members,
  groups,
  ministryName,
  publicNotice,
  showHymns,
  showSubstitutions
}: {
  upcomingServices: PublicServiceItem[];
  pastServices: PublicServiceItem[];
  members: PublicFilterOption[];
  groups: PublicFilterOption[];
  ministryName: string;
  publicNotice: string;
  showHymns: boolean;
  showSubstitutions: boolean;
}) {
  const [periodTab, setPeriodTab] = useState<"upcoming" | "past">("upcoming");
  const [selectedMemberId, setSelectedMemberId] = useState<string>("");
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [searchText, setSearchText] = useState<string>("");
  const [copiedServiceId, setCopiedServiceId] = useState<string | null>(null);

  const baseList = periodTab === "upcoming" ? upcomingServices : pastServices;

  const filteredServices = baseList.filter((svc) => {
    if (selectedGroupId && svc.groupId !== selectedGroupId) {
      return false;
    }

    if (selectedMemberId) {
      const hasMember = svc.assignments.some(
        (a) => a.memberId === selectedMemberId
      );
      if (!hasMember) return false;
    }

    const q = searchText.trim().toLowerCase();
    if (q) {
      const matchTitle = svc.title.toLowerCase().includes(q);
      const matchDate = formatDateBR(svc.serviceDate).includes(q);
      const matchGroup = (svc.groupName ?? "").toLowerCase().includes(q);
      const matchMember = svc.assignments.some(
        (a) =>
          a.memberName.toLowerCase().includes(q) ||
          (a.functionName ?? "").toLowerCase().includes(q)
      );
      const matchHymn = svc.hymns.some((h) =>
        h.title.toLowerCase().includes(q)
      );

      if (
        !matchTitle &&
        !matchDate &&
        !matchGroup &&
        !matchMember &&
        !matchHymn
      ) {
        return false;
      }
    }

    return true;
  });

  const selectedMemberObj =
    members.find((m) => m.id === selectedMemberId) ?? null;

  async function handleCopyWhatsApp(svc: PublicServiceItem) {
    const lines: string[] = [];
    const timeStr = svc.startsAt ? ` às ${normalizeTimeHHMM(svc.startsAt)}` : "";
    lines.push(
      `*${svc.title} — ${formatDateBR(svc.serviceDate)} (${getWeekdayNameFromIso(svc.serviceDate)})${timeStr}*`
    );
    if (svc.groupName) {
      lines.push(`Grupo: ${svc.groupName}`);
    }

    if (svc.status === "cancelled") {
      lines.push("");
      lines.push(`⚠️ *CULTO CANCELADO:* ${parseCancellation(svc.cancellationReason)}`);
    } else {
      if (svc.assignments.length > 0) {
        lines.push("");
        lines.push("*Equipe Escalada:*");
        for (const a of svc.assignments) {
          const fnPrefix = a.functionName ? `${a.functionName}: ` : "";
          const subTag =
            showSubstitutions && a.isSubstitute && a.substitutedMemberName
              ? ` (substituindo ${a.substitutedMemberName})`
              : "";
          lines.push(`• ${fnPrefix}${a.memberName}${subTag}`);
        }
      }

      if (showHymns && svc.hymns.length > 0) {
        lines.push("");
        lines.push("*Repertório / Hinos:*");
        for (const h of svc.hymns) {
          const num = h.hymnalNumber ? `Nº ${h.hymnalNumber} - ` : "";
          const key = h.musicalKey ? ` (Tom: ${h.musicalKey})` : "";
          lines.push(`${h.position}. ${num}${h.title}${key}`);
        }
      }

      if (svc.notes) {
        lines.push("");
        lines.push(`Obs.: ${svc.notes}`);
      }
    }

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      setCopiedServiceId(svc.id);
      setTimeout(() => {
        setCopiedServiceId((prev) => (prev === svc.id ? null : prev));
      }, 2500);
    } catch {
      // Ignora falha silenciosa de clipboard em navegadores restritos
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Cabeçalho Público */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-700 text-white shadow-xs">
              <Music2 size={20} />
            </div>
            <div>
              <p className="text-xs font-semibold tracking-wide text-indigo-700 uppercase">
                {ministryName}
              </p>
              <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
                Escalas de Louvor
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Início
            </Link>
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Lock size={13} />
              Área Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Aviso fixo da liderança (se configurado na Etapa 13) */}
        {publicNotice && (
          <div className="flex items-start gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/80 p-4 text-sm text-indigo-950">
            <Sparkles size={18} className="mt-0.5 shrink-0 text-indigo-700" />
            <div>
              <p className="font-bold text-indigo-900">Aviso do Ministério</p>
              <p className="mt-0.5 text-xs leading-5 text-indigo-900/90">
                {publicNotice}
              </p>
            </div>
          </div>
        )}

        {/* Barra de Filtros */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
            <div className="flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPeriodTab("upcoming")}
                className={`rounded-lg px-3.5 py-1.5 transition ${
                  periodTab === "upcoming"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Próximos Cultos ({upcomingServices.length})
              </button>
              <button
                type="button"
                onClick={() => setPeriodTab("past")}
                className={`rounded-lg px-3.5 py-1.5 transition ${
                  periodTab === "past"
                    ? "bg-white text-indigo-700 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Cultos Anteriores ({pastServices.length})
              </button>
            </div>

            {selectedMemberObj && (
              <div className="inline-flex items-center gap-2 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-800">
                <span>
                  Mostrando escalas de{" "}
                  <strong>{selectedMemberObj.name}</strong> (
                  {filteredServices.length})
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedMemberId("")}
                  className="underline hover:text-indigo-950"
                >
                  Limpar
                </button>
              </div>
            )}
          </div>

          <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Users size={13} className="text-indigo-700" />
                Filtrar por integrante
              </label>
              <select
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-600"
              >
                <option value="">Todos os integrantes</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Filter size={13} className="text-indigo-700" />
                Filtrar por grupo
              </label>
              <select
                value={selectedGroupId}
                onChange={(e) => setSelectedGroupId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-600"
              >
                <option value="">Todos os grupos</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Search size={13} className="text-indigo-700" />
                Buscar culto, instrumento ou hino
              </label>
              <input
                type="text"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Ex.: Domingo, Baixo, Santo..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-600"
              />
            </div>
          </div>
        </div>

        {/* Lista de Escalas */}
        {filteredServices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <Calendar size={28} className="mx-auto text-slate-400" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Nenhuma escala encontrada
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Tente limpar os filtros acima ou aguarde a liderança publicar as
              próximas escalas.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredServices.map((svc) => {
              const isCancelled = svc.status === "cancelled";
              const isCopied = copiedServiceId === svc.id;

              return (
                <article
                  key={svc.id}
                  className={`overflow-hidden rounded-2xl border bg-white shadow-xs ${
                    isCancelled
                      ? "border-red-200"
                      : "border-slate-200"
                  }`}
                >
                  {/* Cabeçalho do Card */}
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 border-b px-5 py-4 ${
                      isCancelled
                        ? "border-red-100 bg-red-50/60"
                        : "border-slate-100 bg-slate-50/70"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-2.5 py-1 text-xs font-bold text-white">
                          <Calendar size={13} />
                          {formatDateBR(svc.serviceDate)}
                        </span>
                        <span className="rounded-md bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                          {getWeekdayNameFromIso(svc.serviceDate)}
                        </span>
                        {svc.startsAt && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600">
                            <Clock size={13} />
                            {normalizeTimeHHMM(svc.startsAt)}
                          </span>
                        )}
                        {svc.groupName && (
                          <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 text-xs font-semibold text-slate-800">
                            {svc.groupName}
                          </span>
                        )}
                      </div>

                      <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                        {svc.title}
                      </h2>
                    </div>

                    <div className="flex items-center gap-2">
                      {isCancelled ? (
                        <span className="rounded-full border border-red-200 bg-red-100 px-3 py-1 text-xs font-bold text-red-800">
                          Culto Cancelado
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleCopyWhatsApp(svc)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          title="Copiar escala formatada para colar no WhatsApp"
                        >
                          {isCopied ? (
                            <>
                              <Check size={14} className="text-emerald-600" />
                              <span className="text-emerald-700">Copiado!</span>
                            </>
                          ) : (
                            <>
                              <Copy size={14} />
                              Copiar p/ WhatsApp
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Corpo do Card */}
                  {isCancelled ? (
                    <div className="flex items-start gap-2.5 p-5 text-sm text-red-900">
                      <AlertTriangle
                        size={18}
                        className="mt-0.5 shrink-0 text-red-600"
                      />
                      <div>
                        <p className="font-semibold">
                          Este culto foi cancelado.
                        </p>
                        <p className="mt-0.5 text-xs text-red-800">
                          {parseCancellation(svc.cancellationReason)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="grid gap-6 p-5 md:grid-cols-2">
                      {/* Coluna 1: Equipe Escalada */}
                      <div>
                        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase">
                          <Users size={14} className="text-indigo-700" />
                          Equipe Escalada ({svc.assignments.length})
                        </h3>

                        {svc.assignments.length === 0 ? (
                          <p className="mt-2.5 text-xs text-slate-500">
                            Equipe ainda não detalhada.
                          </p>
                        ) : (
                          <ul className="mt-3 space-y-2">
                            {svc.assignments.map((a) => {
                              const isHighlighted =
                                selectedMemberId &&
                                a.memberId === selectedMemberId;

                              return (
                                <li
                                  key={a.id}
                                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                                    isHighlighted
                                      ? "border-indigo-400 bg-indigo-50 ring-1 ring-indigo-300"
                                      : "border-slate-100 bg-slate-50/70"
                                  }`}
                                >
                                  <div>
                                    <span className="font-bold text-slate-900">
                                      {a.memberName}
                                    </span>
                                    {showSubstitutions &&
                                      a.isSubstitute &&
                                      a.substitutedMemberName && (
                                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                          Substituindo {a.substitutedMemberName}
                                        </span>
                                      )}
                                    {a.notes && !a.isSubstitute && (
                                      <p className="mt-0.5 text-[11px] text-slate-500">
                                        {a.notes}
                                      </p>
                                    )}
                                  </div>

                                  {a.functionName && (
                                    <span className="rounded-lg bg-white px-2.5 py-1 font-semibold text-indigo-800 ring-1 ring-slate-200">
                                      {a.functionName}
                                    </span>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>

                      {/* Coluna 2: Repertório / Hinos */}
                      <div>
                        <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wide text-slate-500 uppercase">
                          <Music2 size={14} className="text-indigo-700" />
                          Repertório de Hinos
                        </h3>

                        {!showHymns ? (
                          <p className="mt-2.5 text-xs text-slate-500">
                            A exibição pública de hinos está oculta nas
                            configurações.
                          </p>
                        ) : svc.hymns.length === 0 ? (
                          <p className="mt-2.5 text-xs text-slate-500">
                            Hinos ainda não definidos para este culto.
                          </p>
                        ) : (
                          <ol className="mt-3 space-y-2">
                            {svc.hymns.map((h) => (
                              <li
                                key={h.id}
                                className="flex items-start justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
                              >
                                <div className="flex items-start gap-2">
                                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-[11px] font-bold text-indigo-800">
                                    {h.position}
                                  </span>
                                  <div>
                                    <p className="font-semibold text-slate-900">
                                      {h.hymnalNumber
                                        ? `Nº ${h.hymnalNumber} — `
                                        : ""}
                                      {h.title}
                                    </p>
                                    {h.notes && (
                                      <p className="text-[11px] text-slate-500">
                                        {h.notes}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {h.musicalKey && (
                                  <span className="shrink-0 rounded-md bg-white px-2 py-0.5 font-bold text-slate-700 ring-1 ring-slate-200">
                                    Tom: {h.musicalKey}
                                  </span>
                                )}
                              </li>
                            ))}
                          </ol>
                        )}

                        {svc.notes && (
                          <div className="mt-3 rounded-xl border border-amber-200/80 bg-amber-50/60 px-3 py-2 text-xs text-amber-950">
                            <strong>Observação:</strong> {svc.notes}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}