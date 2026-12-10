"use client";

import { useState, useTransition } from "react";
import {
  UserPlus,
  Search,
  Pencil,
  Archive,
  RotateCcw,
  Phone,
  Mail,
  CheckCircle2,
  AlertCircle,
  X,
  UserCheck
} from "lucide-react";
import {
  saveMemberAction,
  updateMemberStatusAction,
  archiveMemberAction,
  restoreMemberAction
} from "./actions";

export type MemberDetail = {
  id: string;
  fullName: string;
  photoUrl: string | null;
  phone: string | null;
  email: string | null;
  status: "active" | "inactive" | "unavailable";
  notes: string | null;
  active: boolean;
  groupIds: string[];
  groupNames: string[];
  functionIds: string[];
  functionNames: string[];
  primaryFunctionId: string | null;
};

export type SimpleOption = {
  id: string;
  name: string;
};

function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

function StatusBadge({ status, active }: { status: string; active: boolean }) {
  if (!active) {
    return (
      <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
        Arquivado
      </span>
    );
  }
  if (status === "unavailable") {
    return (
      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
        Indisponível
      </span>
    );
  }
  if (status === "inactive") {
    return (
      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 border border-slate-200">
        Inativo
      </span>
    );
  }
  return (
    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
      Ativo
    </span>
  );
}

export function MembersClient({
  members,
  groups,
  functions
}: {
  members: MemberDetail[];
  groups: SimpleOption[];
  functions: SimpleOption[];
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<MemberDetail | null>(null);
  const [selectedFunctions, setSelectedFunctions] = useState<string[]>([]);
  const [primaryFunction, setPrimaryFunction] = useState<string>("");

  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [functionFilter, setFunctionFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"active_list" | "unavailable" | "inactive" | "archived" | "all">("active_list");

  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function openNewForm() {
    setEditingMember(null);
    setSelectedFunctions([]);
    setPrimaryFunction("");
    setFormOpen(true);
  }

  function openEditForm(m: MemberDetail) {
    setEditingMember(m);
    setSelectedFunctions(m.functionIds);
    setPrimaryFunction(m.primaryFunctionId ?? m.functionIds[0] ?? "");
    setFormOpen(true);
  }

  function toggleFunctionChoice(fnId: string) {
    setSelectedFunctions((prev) => {
      const exists = prev.includes(fnId);
      const next = exists ? prev.filter((id) => id !== fnId) : [...prev, fnId];
      if (!next.includes(primaryFunction)) {
        setPrimaryFunction(next[0] ?? "");
      }
      return next;
    });
  }

  function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await saveMemberAction(formData);
      setFeedback(res);
      if (res.ok) {
        setFormOpen(false);
        setEditingMember(null);
      }
    });
  }

  function handleQuickStatus(m: MemberDetail, nextStatus: "active" | "inactive" | "unavailable") {
    startTransition(async () => {
      const res = await updateMemberStatusAction(m.id, m.fullName, nextStatus);
      setFeedback(res);
    });
  }

  function handleArchive(m: MemberDetail) {
    if (
      !window.confirm(
        `Deseja arquivar "${m.fullName}" do cadastro ativo? Todo o histórico de escalas anteriores será preservado.`
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await archiveMemberAction(m.id, m.fullName);
      setFeedback(res);
    });
  }

  function handleRestore(m: MemberDetail) {
    startTransition(async () => {
      const res = await restoreMemberAction(m.id, m.fullName);
      setFeedback(res);
    });
  }

  const filtered = members.filter((m) => {
    if (statusFilter === "active_list" && !m.active) return false;
    if (statusFilter === "unavailable" && (!m.active || m.status !== "unavailable")) return false;
    if (statusFilter === "inactive" && (!m.active || m.status !== "inactive")) return false;
    if (statusFilter === "archived" && m.active) return false;

    if (groupFilter !== "all" && !m.groupIds.includes(groupFilter)) return false;
    if (functionFilter !== "all" && !m.functionIds.includes(functionFilter)) return false;

    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = m.fullName.toLowerCase().includes(q);
      const matchPhone = (m.phone ?? "").toLowerCase().includes(q);
      const matchNotes = (m.notes ?? "").toLowerCase().includes(q);
      return matchName || matchPhone || matchNotes;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
            Integrantes
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Cadastre vocalistas e músicos, vincule a um ou mais grupos e gerencie
            suas funções. Arquivar preserva o histórico completo.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-800"
        >
          <UserPlus size={16} />
          Novo integrante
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
          >
            <X size={16} />
          </button>
        </div>
      )}

      {/* Barra de Filtros */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar nome ou telefone..."
            className="w-full rounded-xl border border-slate-300 py-2 pr-3 pl-9 text-sm outline-none focus:border-indigo-600"
          />
        </div>

        <select
          value={groupFilter}
          onChange={(e) => setGroupFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
        >
          <option value="all">Todos os grupos</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </select>

        <select
          value={functionFilter}
          onChange={(e) => setFunctionFilter(e.target.value)}
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
        >
          <option value="all">Todas as funções</option>
          {functions.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(
              e.target.value as
                | "active_list"
                | "unavailable"
                | "inactive"
                | "archived"
                | "all"
            )
          }
          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-600"
        >
          <option value="active_list">Cadastro ativo (todos)</option>
          <option value="unavailable">Somente indisponíveis</option>
          <option value="inactive">Somente inativos</option>
          <option value="archived">Arquivados (histórico)</option>
          <option value="all">Todos os registros</option>
        </select>
      </div>

      {/* Listagem de Integrantes */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <UserCheck className="mx-auto text-slate-400" size={32} />
          <p className="mt-2 text-sm font-medium text-slate-700">
            Nenhum integrante encontrado.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Clique em &ldquo;Novo integrante&rdquo; para começar a cadastrar a
            equipe de louvor.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((m) => (
            <div
              key={m.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    {m.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={m.photoUrl}
                        alt={m.fullName}
                        className="h-12 w-12 rounded-full border border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-800">
                        {getInitials(m.fullName)}
                      </div>
                    )}

                    <div>
                      <h3 className="font-bold text-slate-900">{m.fullName}</h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        {m.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone size={12} />
                            {m.phone}
                          </span>
                        )}
                        {m.email && (
                          <span className="inline-flex items-center gap-1">
                            <Mail size={12} />
                            {m.email}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <StatusBadge status={m.status} active={m.active} />
                </div>

                {/* Grupos */}
                <div className="mt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Grupos
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {m.groupNames.length > 0 ? (
                      m.groupNames.map((gName) => (
                        <span
                          key={gName}
                          className="rounded-lg bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-800"
                        >
                          {gName}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">
                        Sem grupo vinculado
                      </span>
                    )}
                  </div>
                </div>

                {/* Funções */}
                <div className="mt-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Funções e instrumentos
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {m.functionNames.length > 0 ? (
                      m.functionNames.map((fName) => (
                        <span
                          key={fName}
                          className="rounded-lg bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                        >
                          {fName}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-400">
                        Nenhuma função selecionada
                      </span>
                    )}
                  </div>
                </div>

                {m.notes && (
                  <p className="mt-3 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                    {m.notes}
                  </p>
                )}
              </div>

              {/* Ações do card */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                {m.active ? (
                  <>
                    <div className="flex items-center gap-1.5">
                      <label className="text-[11px] text-slate-500">Situação:</label>
                      <select
                        disabled={isPending}
                        value={m.status}
                        onChange={(e) =>
                          handleQuickStatus(
                            m,
                            e.target.value as "active" | "inactive" | "unavailable"
                          )
                        }
                        className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                      >
                        <option value="active">Ativo</option>
                        <option value="unavailable">Indisponível</option>
                        <option value="inactive">Inativo</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditForm(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil size={13} />
                        Editar
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleArchive(m)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                        title="Excluir logicamente preservando o histórico"
                      >
                        <Archive size={13} />
                        Arquivar
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex w-full justify-end">
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleRestore(m)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      <RotateCcw size={13} />
                      Restaurar integrante
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Cadastro / Edição de Integrante */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-900/50 p-4">
          <div className="my-8 w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">
                {editingMember ? "Editar integrante" : "Cadastrar novo integrante"}
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <input type="hidden" name="id" value={editingMember?.id ?? ""} />

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Nome completo *
                  </label>
                  <input
                    name="full_name"
                    type="text"
                    required
                    minLength={2}
                    defaultValue={editingMember?.fullName ?? ""}
                    placeholder="Nome completo do integrante"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Telefone / WhatsApp (opcional)
                  </label>
                  <input
                    name="phone"
                    type="text"
                    defaultValue={editingMember?.phone ?? ""}
                    placeholder="(63) 99999-9999"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Situação *
                  </label>
                  <select
                    name="status"
                    defaultValue={editingMember?.status ?? "active"}
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  >
                    <option value="active">Ativo</option>
                    <option value="unavailable">Indisponível</option>
                    <option value="inactive">Inativo</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    E-mail (opcional)
                  </label>
                  <input
                    name="email"
                    type="email"
                    defaultValue={editingMember?.email ?? ""}
                    placeholder="integrante@exemplo.com"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Link da foto (opcional)
                  </label>
                  <input
                    name="photo_url"
                    type="url"
                    defaultValue={editingMember?.photoUrl ?? ""}
                    placeholder="https://..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                  />
                </div>
              </div>

              {/* Grupos */}
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Grupos de louvor (pode marcar um ou vários)
                </span>
                {groups.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-500">
                    Nenhum grupo ativo cadastrado.
                  </p>
                ) : (
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {groups.map((g) => (
                      <label
                        key={g.id}
                        className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50"
                      >
                        <input
                          type="checkbox"
                          name="group_ids"
                          value={g.id}
                          defaultChecked={editingMember?.groupIds.includes(g.id)}
                          className="h-4 w-4 rounded text-indigo-700"
                        />
                        <span>{g.name}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>

              {/* Funções e Instrumentos */}
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Funções e instrumentos (pode marcar um ou vários)
                </span>
                <div className="mt-2 grid max-h-44 grid-cols-2 gap-2 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-3">
                  {functions.map((fn) => {
                    const checked = selectedFunctions.includes(fn.id);
                    return (
                      <label
                        key={fn.id}
                        className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                          checked
                            ? "border-indigo-300 bg-indigo-50 font-semibold text-indigo-900"
                            : "border-slate-200 text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          name="function_ids"
                          value={fn.id}
                          checked={checked}
                          onChange={() => toggleFunctionChoice(fn.id)}
                          className="h-3.5 w-3.5 rounded text-indigo-700"
                        />
                        <span className="truncate">{fn.name}</span>
                      </label>
                    );
                  })}
                </div>

                {selectedFunctions.length > 1 && (
                  <div className="mt-2.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      Função principal
                    </label>
                    <select
                      name="primary_function_id"
                      value={primaryFunction}
                      onChange={(e) => setPrimaryFunction(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-600"
                    >
                      {functions
                        .filter((fn) => selectedFunctions.includes(fn.id))
                        .map((fn) => (
                          <option key={fn.id} value={fn.id}>
                            {fn.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Observações */}
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Observações (opcional)
                </label>
                <textarea
                  name="notes"
                  rows={2}
                  defaultValue={editingMember?.notes ?? ""}
                  placeholder="Ex.: Disponível apenas aos domingos à noite..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-indigo-700 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  {isPending ? "Salvando..." : "Salvar integrante"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}