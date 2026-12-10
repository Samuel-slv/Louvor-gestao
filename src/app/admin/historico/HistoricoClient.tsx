"use client";

import { useState } from "react";
import {
  History,
  Search,
  Filter,
  User,
  Clock,
  ChevronDown,
  ChevronUp
} from "lucide-react";

export type AuditLogItem = {
  id: string;
  action: string;
  actionLabel: string;
  entityType: string;
  entityLabel: string;
  entityId: string | null;
  summary: string;
  actorName: string;
  createdAtIso: string;
  createdDateIso: string;
  createdAtFormatted: string;
  detailsFormatted: string | null;
};

const ENTITY_FILTERS = [
  { value: "all", label: "Todos os módulos" },
  { value: "service", label: "Escalas e Cancelamentos" },
  { value: "member", label: "Integrantes e Indisponibilidades" },
  { value: "group", label: "Grupos" },
  { value: "hymn", label: "Hinos" },
  { value: "settings", label: "Configurações / Usuários" }
];

function badgeStyleForAction(action: string): string {
  if (action.includes("cancel") || action.includes("deactivate") || action.includes("delete") || action.includes("remove")) {
    return "border-red-200 bg-red-50 text-red-800";
  }
  if (action.includes("substitut") || action.includes("undo")) {
    return "border-amber-200 bg-amber-50 text-amber-900";
  }
  if (action.includes("publish") || action.includes("restore") || action.includes("create")) {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  return "border-indigo-200 bg-indigo-50 text-indigo-800";
}

export function HistoricoClient({
  logs,
  todayIso
}: {
  logs: AuditLogItem[];
  todayIso: string;
}) {
  const [search, setSearch] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredLogs = logs.filter((item) => {
    if (entityFilter !== "all") {
      if (entityFilter === "group") {
        if (!item.entityType.includes("group")) return false;
      } else if (entityFilter === "member") {
        if (!item.entityType.includes("member")) return false;
      } else if (entityFilter === "hymn") {
        if (!item.entityType.includes("hymn")) return false;
      } else if (entityFilter === "service") {
        if (!item.entityType.includes("service") && !item.entityType.includes("schedule")) return false;
      } else if (entityFilter === "settings") {
        if (
          !item.entityType.includes("setting") &&
          !item.entityType.includes("user") &&
          !item.entityType.includes("role")
        ) {
          return false;
        }
      }
    }

    if (startDate && item.createdDateIso < startDate) return false;
    if (endDate && item.createdDateIso > endDate) return false;

    const q = search.trim().toLowerCase();
    if (q) {
      const matchSummary = item.summary.toLowerCase().includes(q);
      const matchActor = item.actorName.toLowerCase().includes(q);
      const matchAction = item.actionLabel.toLowerCase().includes(q);
      if (!matchSummary && !matchActor && !matchAction) return false;
    }

    return true;
  });

  const todayCount = logs.filter((l) => l.createdDateIso === todayIso).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Histórico e Auditoria
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Registro cronológico de criações, edições, substituições e
            cancelamentos realizados pela equipe administrativa.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-right shadow-xs">
            <p className="text-[11px] font-semibold text-slate-500">
              Ações hoje
            </p>
            <p className="text-lg font-bold text-indigo-700">{todayCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-right shadow-xs">
            <p className="text-[11px] font-semibold text-slate-500">
              Registros carregados
            </p>
            <p className="text-lg font-bold text-slate-900">{logs.length}</p>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
          <Filter size={14} className="text-indigo-700" />
          Filtrar registros
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar descrição ou responsável..."
              className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-xs outline-none focus:border-indigo-600"
            />
          </div>

          <div>
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-600"
            >
              {ENTITY_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              aria-label="Data inicial"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="Data final"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs outline-none focus:border-indigo-600"
            />
            {(search || entityFilter !== "all" || startDate || endDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setEntityFilter("all");
                  setStartDate("");
                  setEndDate("");
                }}
                className="shrink-0 rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Limpar
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Lista de Logs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <History size={18} className="text-indigo-700" />
            Linha do Tempo ({filteredLogs.length})
          </h2>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
            Nenhuma atividade encontrada para os filtros selecionados.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-slate-100">
            {filteredLogs.map((log) => {
              const isExpanded = expandedId === log.id;
              return (
                <div
                  key={log.id}
                  className="py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeStyleForAction(
                            log.action
                          )}`}
                        >
                          {log.actionLabel}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                          {log.entityLabel}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                          <Clock size={12} />
                          {log.createdAtFormatted}
                        </span>
                      </div>

                      <p className="text-sm font-medium text-slate-900">
                        {log.summary}
                      </p>

                      <p className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <User size={12} />
                        Responsável: <strong>{log.actorName}</strong>
                      </p>
                    </div>

                    {log.detailsFormatted && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : log.id)
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                      >
                        Detalhes
                        {isExpanded ? (
                          <ChevronUp size={13} />
                        ) : (
                          <ChevronDown size={13} />
                        )}
                      </button>
                    )}
                  </div>

                  {isExpanded && log.detailsFormatted && (
                    <pre className="mt-2.5 overflow-x-auto rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                      {log.detailsFormatted}
                    </pre>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}