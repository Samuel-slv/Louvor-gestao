"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Users,
  Music2,
  Search,
  Copy,
  Check,
  AlertTriangle,
  Lock,
  Megaphone,
  SlidersHorizontal,
  UserRound,
  X,
  Home,
  PlayCircle
} from "lucide-react";
import {
  getHymnCategoryBadge,
  normalizeHymnCategory,
  CATEGORY_ACCENT
} from "@/lib/hymns/categories";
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
  category: string | null;
  musicStyle: string | null;
  linkUrl: string | null;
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

const MONTHS_SHORT = [
  "JAN", "FEV", "MAR", "ABR", "MAI", "JUN",
  "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"
];

const STORAGE_KEY = "louvor:meu-integrante";

function parseCancellation(raw: string | null): string {
  if (!raw) return "Culto cancelado pela liderança.";
  const match = raw.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (match) {
    return match[2] ? `${match[1]} — ${match[2]}` : match[1];
  }
  return raw;
}

function localTodayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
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
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [copiedServiceId, setCopiedServiceId] = useState<string | null>(null);
  const [todayIso, setTodayIso] = useState<string>("");

  // Lê no navegador: data de hoje (fuso do celular) e o nome salvo da última visita
  useEffect(() => {
    setTodayIso(localTodayIso());
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && members.some((m) => m.id === saved)) {
        setSelectedMemberId(saved);
      }
    } catch {
      // navegador sem acesso ao armazenamento: segue sem lembrar o nome
    }
  }, [members]);

  function chooseMember(id: string) {
    setSelectedMemberId(id);
    try {
      if (id) window.localStorage.setItem(STORAGE_KEY, id);
      else window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignora
    }
  }

  const baseList = periodTab === "upcoming" ? upcomingServices : pastServices;

  const filteredServices = baseList.filter((svc) => {
    if (selectedGroupId && svc.groupId !== selectedGroupId) return false;

    if (selectedMemberId) {
      const hasMember = svc.assignments.some((a) => a.memberId === selectedMemberId);
      if (!hasMember) return false;
    }

    const q = searchText.trim().toLowerCase();
    if (q) {
      const matches =
        svc.title.toLowerCase().includes(q) ||
        formatDateBR(svc.serviceDate).includes(q) ||
        getWeekdayNameFromIso(svc.serviceDate).toLowerCase().includes(q) ||
        (svc.groupName ?? "").toLowerCase().includes(q) ||
        svc.assignments.some(
          (a) =>
            a.memberName.toLowerCase().includes(q) ||
            (a.functionName ?? "").toLowerCase().includes(q)
        ) ||
        svc.hymns.some((h) => h.title.toLowerCase().includes(q));
      if (!matches) return false;
    }

    return true;
  });

  const selectedMemberObj = members.find((m) => m.id === selectedMemberId) ?? null;
  const nextServiceId =
    periodTab === "upcoming"
      ? filteredServices.find((s) => s.status !== "cancelled")?.id ?? null
      : null;
  const extraFiltersActive = Boolean(selectedGroupId || searchText.trim());

  async function handleCopyWhatsApp(svc: PublicServiceItem) {
    const lines: string[] = [];
    const timeStr = svc.startsAt ? ` às ${normalizeTimeHHMM(svc.startsAt)}` : "";
    lines.push(
      `*${svc.title} — ${formatDateBR(svc.serviceDate)} (${getWeekdayNameFromIso(svc.serviceDate)})${timeStr}*`
    );
    if (svc.groupName) lines.push(`Grupo: ${svc.groupName}`);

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

  function dayLabel(iso: string): string | null {
    if (!todayIso) return null;
    if (iso === todayIso) return "Hoje";
    if (iso === addDaysIso(todayIso, 1)) return "Amanhã";
    return null;
  }

  return (
    <div className="relative min-h-screen text-slate-900">
      <div className="app-backdrop" aria-hidden />

      {/* Cabeçalho */}
      <header className="sticky top-0 z-20 border-b border-white/60 bg-white/75 shadow-[0_1px_0_rgba(15,23,42,0.04)] backdrop-blur-md">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-md shadow-violet-500/25">
              <Music2 size={20} />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold tracking-wider text-violet-700 uppercase">
                {ministryName}
              </p>
              <h1 className="text-lg leading-tight font-bold text-slate-900">
                Escalas de Louvor
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/"
              aria-label="Início"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-violet-200 hover:text-violet-700"
            >
              <Home size={16} />
              <span className="hidden sm:inline">Início</span>
            </Link>
            <Link
              href="/admin"
              aria-label="Área da liderança"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3 text-sm font-semibold text-white shadow-xs transition hover:bg-violet-700"
            >
              <Lock size={15} />
              <span className="hidden sm:inline">Liderança</span>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-8">
        {publicNotice && (
          <div className="ui-card flex items-start gap-3 border-l-4 border-l-violet-500 p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
              <Megaphone size={18} />
            </span>
            <div>
              <p className="text-sm font-bold text-violet-900">Aviso do Ministério</p>
              <p className="mt-0.5 text-sm leading-6 text-slate-700">{publicNotice}</p>
            </div>
          </div>
        )}

        {/* Quem é você? */}
        <section className="ui-card p-4 sm:p-5">
          <label
            htmlFor="meu-nome"
            className="flex items-center gap-2.5 text-base font-bold text-slate-900"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
              <UserRound size={17} />
            </span>
            Quem é você?
          </label>
          <p className="mt-1.5 text-sm text-slate-600">
            Escolha seu nome para ver só os cultos em que você está escalado. O
            celular lembra da sua escolha.
          </p>

          <div className="mt-3 flex gap-2">
            <select
              id="meu-nome"
              value={selectedMemberId}
              onChange={(e) => chooseMember(e.target.value)}
              className="h-12 w-full min-w-0 rounded-xl border border-slate-200 bg-slate-50/70 px-3 text-base text-slate-800 outline-none transition focus:border-violet-500 focus:bg-white focus:ring-4 focus:ring-violet-100"
            >
              <option value="">Ver a escala de todos</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
            {selectedMemberId && (
              <button
                type="button"
                onClick={() => chooseMember("")}
                className="inline-flex h-12 shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:border-violet-200 hover:text-violet-700"
              >
                <X size={16} />
                <span className="hidden sm:inline">Ver todos</span>
              </button>
            )}
          </div>

          {/* Abas Próximos / Anteriores */}
          <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-slate-100/90 p-1 text-sm font-semibold ring-1 ring-inset ring-slate-200/70">
            {(
              [
                ["upcoming", `Próximos (${upcomingServices.length})`],
                ["past", `Anteriores (${pastServices.length})`]
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPeriodTab(key)}
                className={`rounded-lg px-3 py-2.5 transition ${
                  periodTab === key
                    ? "bg-white text-violet-700 shadow-sm ring-1 ring-violet-100"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Mais filtros (recolhido no celular) */}
          <button
            type="button"
            onClick={() => setShowMoreFilters((v) => !v)}
            className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-violet-700 hover:text-violet-900"
            aria-expanded={showMoreFilters}
          >
            <SlidersHorizontal size={16} />
            {showMoreFilters ? "Esconder filtros" : "Mais filtros"}
            {extraFiltersActive && !showMoreFilters && (
              <span className="rounded-full bg-violet-600 px-2 py-0.5 text-xs text-white">
                ativos
              </span>
            )}
          </button>

          {showMoreFilters && (
            <div className="mt-3 grid gap-3 rounded-xl bg-slate-50/80 p-3 ring-1 ring-inset ring-slate-200/70 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="filtro-grupo"
                  className="mb-1 block text-sm font-semibold text-slate-700"
                >
                  Grupo
                </label>
                <select
                  id="filtro-grupo"
                  value={selectedGroupId}
                  onChange={(e) => setSelectedGroupId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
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
                <label
                  htmlFor="filtro-busca"
                  className="mb-1 block text-sm font-semibold text-slate-700"
                >
                  Buscar
                </label>
                <div className="relative">
                  <Search
                    size={16}
                    className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    id="filtro-busca"
                    type="search"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Dia, instrumento ou hino"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm outline-none focus:border-violet-500 focus:ring-4 focus:ring-violet-100"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {selectedMemberObj && (
          <p className="px-1 text-sm text-slate-700">
            {filteredServices.length === 0 ? (
              <>
                <strong>{selectedMemberObj.name}</strong>, você não está escalado
                {periodTab === "upcoming" ? " nos próximos cultos." : " nos cultos anteriores."}
              </>
            ) : (
              <>
                <strong>{selectedMemberObj.name}</strong>, você está escalado em{" "}
                <strong className="text-violet-700">
                  {filteredServices.length}{" "}
                  {filteredServices.length === 1 ? "culto" : "cultos"}
                </strong>
                {periodTab === "upcoming" ? ":" : " anteriores:"}
              </>
            )}
          </p>
        )}

        {/* Lista de cultos */}
        {filteredServices.length === 0 ? (
          <div className="ui-card border-dashed p-10 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
              <Calendar size={28} />
            </span>
            <p className="mt-4 text-base font-semibold text-slate-800">
              Nenhuma escala encontrada
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {selectedMemberId || extraFiltersActive
                ? "Tente escolher \"Ver a escala de todos\" ou limpar os filtros."
                : "A liderança ainda não publicou as próximas escalas."}
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {filteredServices.map((svc) => {
              const isCancelled = svc.status === "cancelled";
              const isCopied = copiedServiceId === svc.id;
              const isNext = svc.id === nextServiceId;
              const special = dayLabel(svc.serviceDate);
              const [, mm, dd] = svc.serviceDate.split("-");
              const myAssignments = selectedMemberId
                ? svc.assignments.filter((a) => a.memberId === selectedMemberId)
                : [];

              return (
                <article
                  key={svc.id}
                  className={`ui-card overflow-hidden ${
                    isCancelled
                      ? "!border-red-200"
                      : isNext
                        ? "!border-violet-300 ring-4 ring-violet-200/40"
                        : ""
                  }`}
                >
                  {/* Cabeçalho do culto */}
                  <div
                    className={`flex items-start gap-3 border-b p-4 sm:gap-4 sm:p-5 ${
                      isCancelled
                        ? "border-red-100 bg-gradient-to-r from-red-50 to-white"
                        : "border-slate-100 bg-gradient-to-r from-violet-50/80 via-white to-white"
                    }`}
                  >
                    {/* Bloco da data, estilo calendário */}
                    <div
                      className={`flex w-16 shrink-0 flex-col items-center rounded-2xl py-2 text-white shadow-md ${
                        isCancelled
                          ? "bg-gradient-to-br from-red-400 to-rose-500 shadow-red-500/20"
                          : "bg-gradient-to-br from-violet-600 to-indigo-600 shadow-violet-500/30"
                      }`}
                    >
                      <span className="text-2xl leading-none font-extrabold">{dd}</span>
                      <span className="mt-1 text-xs font-bold tracking-widest opacity-90">
                        {MONTHS_SHORT[Number(mm) - 1] ?? ""}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {special && !isCancelled && (
                          <span className="rounded-full bg-emerald-500 px-2.5 py-0.5 text-xs font-bold text-white shadow-sm">
                            {special}
                          </span>
                        )}
                        {isNext && !special && (
                          <span className="rounded-full bg-violet-100 px-2.5 py-0.5 text-xs font-bold text-violet-700 ring-1 ring-inset ring-violet-200">
                            Próximo culto
                          </span>
                        )}
                        {isCancelled && (
                          <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">
                            Cancelado
                          </span>
                        )}
                      </div>

                      <h2
                        className={`mt-1 text-lg leading-snug font-bold ${
                          isCancelled ? "text-red-900 line-through decoration-red-400" : "text-slate-900"
                        }`}
                      >
                        {getWeekdayNameFromIso(svc.serviceDate)}
                        {svc.startsAt && (
                          <span className="font-semibold text-slate-500">
                            {" "}· {normalizeTimeHHMM(svc.startsAt)}
                          </span>
                        )}
                      </h2>
                      <p className="text-sm text-slate-600">
                        {svc.title}
                        {svc.groupName && (
                          <>
                            {" "}·{" "}
                            <span className="font-semibold text-slate-800">{svc.groupName}</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Destaque: o que EU faço neste culto */}
                  {!isCancelled && myAssignments.length > 0 && (
                    <div className="mx-4 mt-4 rounded-2xl bg-gradient-to-r from-violet-600 to-indigo-600 px-4 py-3 text-white shadow-md shadow-violet-500/20 sm:mx-5">
                      <p className="text-xs font-semibold tracking-wider text-violet-100 uppercase">
                        Sua função neste culto
                      </p>
                      <p className="text-lg font-bold">
                        {myAssignments
                          .map((a) => a.functionName ?? "Escalado")
                          .join(" + ")}
                      </p>
                    </div>
                  )}

                  {isCancelled ? (
                    <div className="flex items-start gap-3 px-4 py-4 text-red-900 sm:px-5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
                        <AlertTriangle size={18} />
                      </span>
                      <div>
                        <p className="text-base font-semibold">Este culto foi cancelado.</p>
                        <p className="mt-0.5 text-sm text-red-800">
                          {parseCancellation(svc.cancellationReason)}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="grid gap-5 p-4 sm:p-5 md:grid-cols-2">
                        {/* Equipe */}
                        <section>
                          <h3 className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-100 text-violet-700">
                              <Users size={14} />
                            </span>
                            Equipe
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                              {svc.assignments.length}
                            </span>
                          </h3>

                          {svc.assignments.length === 0 ? (
                            <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                              Equipe ainda não definida.
                            </p>
                          ) : (
                            <ul className="zebra overflow-hidden rounded-xl ring-1 ring-slate-200/80">
                              {svc.assignments.map((a) => {
                                const isMe = Boolean(
                                  selectedMemberId && a.memberId === selectedMemberId
                                );
                                return (
                                  <li
                                    key={a.id}
                                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 ${
                                      isMe ? "!bg-violet-100/70" : ""
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <p
                                        className={`truncate text-[15px] ${
                                          isMe ? "font-bold text-violet-900" : "font-medium text-slate-800"
                                        }`}
                                      >
                                        {a.memberName}
                                        {isMe && (
                                          <span className="ml-2 rounded-full bg-violet-600 px-2 py-0.5 align-middle text-xs font-bold text-white">
                                            Você
                                          </span>
                                        )}
                                      </p>
                                      {showSubstitutions &&
                                        a.isSubstitute &&
                                        a.substitutedMemberName && (
                                          <p className="mt-0.5 text-xs font-medium text-amber-700">
                                            Substituindo {a.substitutedMemberName}
                                          </p>
                                        )}
                                      {a.notes && !a.isSubstitute && (
                                        <p className="mt-0.5 text-xs text-slate-500">{a.notes}</p>
                                      )}
                                    </div>
                                    {a.functionName && (
                                      <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-violet-700 ring-1 ring-inset ring-violet-200">
                                        {a.functionName}
                                      </span>
                                    )}
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </section>

                        {/* Hinos */}
                        {showHymns && (
                          <section>
                            <h3 className="mb-2 flex items-center gap-2 text-xs font-bold tracking-wider text-slate-500 uppercase">
                              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-violet-100 text-violet-700">
                                <Music2 size={14} />
                              </span>
                              Hinos
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                                {svc.hymns.length}
                              </span>
                            </h3>

                            {svc.hymns.length === 0 ? (
                              <p className="rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">
                                Hinos ainda não definidos.
                              </p>
                            ) : (
                              <ol className="zebra overflow-hidden rounded-xl ring-1 ring-slate-200/80">
                                {svc.hymns.map((h) => {
                                  const badge = getHymnCategoryBadge(h.category, h.musicStyle);
                                  const cat = normalizeHymnCategory(h.category);
                                  const parts = h.title.split(/\s+[-–|]\s+/);
                                  const mainTitle = parts[0] ?? h.title;
                                  const subtitle = parts.slice(1).join(" · ");
                                  return (
                                    <li key={h.id} className="relative flex items-center gap-3 py-3 pr-3 pl-4">
                                      {cat && (
                                        <span
                                          className={`absolute inset-y-2 left-0 w-1 rounded-r-full ${CATEGORY_ACCENT[cat].bar}`}
                                          aria-hidden
                                        />
                                      )}
                                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-sm font-bold text-white shadow-sm shadow-violet-500/30">
                                        {h.position}
                                      </span>
                                      <div className="min-w-0 flex-1" title={h.title}>
                                        <p className="line-clamp-2 text-[15px] leading-snug font-semibold text-slate-900">
                                          {mainTitle}
                                        </p>
                                        {subtitle && (
                                          <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-slate-500">
                                            {subtitle}
                                          </p>
                                        )}
                                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                          {badge && cat && (
                                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${badge.className}`}>
                                              <span className={`h-1.5 w-1.5 rounded-full ${CATEGORY_ACCENT[cat].dot}`} />
                                              {badge.label}
                                            </span>
                                          )}
                                          {h.hymnalNumber && (
                                            <span className="text-xs text-slate-500">Nº {h.hymnalNumber}</span>
                                          )}
                                          {h.musicalKey && (
                                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700">
                                              Tom {h.musicalKey}
                                            </span>
                                          )}
                                        </div>
                                        {h.notes && (
                                          <p className="mt-1 text-xs text-slate-500">{h.notes}</p>
                                        )}
                                      </div>
                                      {h.linkUrl && (
                                        <a
                                          href={h.linkUrl}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          aria-label={`Ouvir ${h.title}`}
                                          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-3 text-xs font-bold text-violet-700 shadow-sm ring-1 ring-inset ring-violet-200 transition hover:bg-violet-600 hover:text-white hover:ring-violet-600"
                                        >
                                          <PlayCircle size={16} />
                                          Ouvir
                                        </a>
                                      )}
                                    </li>
                                  );
                                })}
                              </ol>
                            )}
                          </section>
                        )}
                      </div>

                      {svc.notes && (
                        <div className="mx-4 mb-4 flex items-start gap-2.5 rounded-xl border border-amber-200/80 bg-amber-50/80 px-3.5 py-2.5 text-sm text-amber-950 sm:mx-5">
                          <Megaphone size={16} className="mt-0.5 shrink-0 text-amber-600" />
                          <span>
                            <strong>Observação:</strong> {svc.notes}
                          </span>
                        </div>
                      )}

                      <div className="border-t border-slate-100 bg-slate-50/60 px-4 py-3 sm:px-5">
                        <button
                          type="button"
                          onClick={() => handleCopyWhatsApp(svc)}
                          className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold shadow-xs transition sm:w-auto sm:px-4 ${
                            isCopied
                              ? "bg-emerald-500 text-white"
                              : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:text-emerald-700 hover:ring-emerald-300"
                          }`}
                        >
                          {isCopied ? (
                            <>
                              <Check size={17} />
                              Copiado! Agora é só colar no WhatsApp
                            </>
                          ) : (
                            <>
                              <Copy size={17} />
                              Copiar para o WhatsApp
                            </>
                          )}
                        </button>
                      </div>
                    </>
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
