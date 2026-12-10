"use client";

import { useState, useTransition } from "react";
import {
  Users,
  Plus,
  Pencil,
  Power,
  Trash2,
  Guitar,
  UserPlus,
  UserMinus,
  CheckCircle2,
  AlertCircle,
  X,
  ChevronDown,
  ChevronUp
} from "lucide-react";
import {
  createGroupAction,
  updateGroupAction,
  toggleGroupActiveAction,
  deleteGroupAction,
  saveGroupRequirementAction,
  removeGroupRequirementAction,
  linkMemberToGroupAction,
  unlinkMemberFromGroupAction
} from "./actions";

export type GroupRequirementItem = {
  id: string;
  functionId: string;
  functionName: string;
  requiredCount: number;
  optional: boolean;
};

export type GroupMemberItem = {
  memberId: string;
  fullName: string;
  status: string;
  functions: string[];
};

export type GroupDetail = {
  id: string;
  name: string;
  description: string | null;
  active: boolean;
  requirements: GroupRequirementItem[];
  members: GroupMemberItem[];
};

export type OptionItem = {
  id: string;
  name: string;
};

export function GroupsClient({
  groups,
  availableFunctions,
  availableMembers
}: {
  groups: GroupDetail[];
  availableFunctions: OptionItem[];
  availableMembers: OptionItem[];
}) {
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(
    groups[0]?.id ?? null
  );
  const [editingGroup, setEditingGroup] = useState<GroupDetail | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleCreateGroup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await createGroupAction(formData);
      setFeedback(res);
      if (res.ok) form.reset();
    });
  }

  function handleUpdateGroup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await updateGroupAction(formData);
      setFeedback(res);
      if (res.ok) setEditingGroup(null);
    });
  }

  function handleToggleGroup(group: GroupDetail) {
    startTransition(async () => {
      const res = await toggleGroupActiveAction(group.id, group.name, !group.active);
      setFeedback(res);
    });
  }

  function handleDeleteGroup(group: GroupDetail) {
    if (!window.confirm(`Deseja realmente excluir o grupo "${group.name}"?`)) return;
    startTransition(async () => {
      const res = await deleteGroupAction(group.id, group.name);
      setFeedback(res);
    });
  }

  function handleAddRequirement(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await saveGroupRequirementAction(formData);
      setFeedback(res);
      if (res.ok) form.reset();
    });
  }

  function handleRemoveRequirement(reqId: string) {
    startTransition(async () => {
      const res = await removeGroupRequirementAction(reqId);
      setFeedback(res);
    });
  }

  function handleLinkMember(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const res = await linkMemberToGroupAction(formData);
      setFeedback(res);
      if (res.ok) form.reset();
    });
  }

  function handleUnlinkMember(groupId: string, memberId: string, memberName: string) {
    if (!window.confirm(`Remover "${memberName}" deste grupo? Ele continuará no cadastro geral.`)) {
      return;
    }
    startTransition(async () => {
      const res = await unlinkMemberFromGroupAction(groupId, memberId);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Grupos de Louvor
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Crie quantos grupos precisar, defina quantas pessoas são necessárias por
          função em cada grupo e gerencie os integrantes vinculados.
        </p>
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

      {/* Formulário para Criar Novo Grupo */}
      <form
        onSubmit={handleCreateGroup}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Plus size={18} className="text-indigo-700" />
          Criar novo grupo de louvor
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nome do grupo *
            </label>
            <input
              name="name"
              type="text"
              required
              minLength={2}
              placeholder="Ex.: Grupo 3, Equipe Sede..."
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Descrição / observação (opcional)
            </label>
            <input
              name="description"
              type="text"
              placeholder="Ex.: Equipe dos cultos de domingo à noite"
              className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600 focus:ring-2 focus:ring-indigo-100"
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
            {isPending ? "Criando..." : "Criar grupo"}
          </button>
        </div>
      </form>

      {/* Lista de Grupos */}
      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-10 text-center">
          <Users className="mx-auto text-slate-400" size={32} />
          <p className="mt-2 text-sm font-medium text-slate-700">
            Nenhum grupo cadastrado ainda.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map((group) => {
            const isExpanded = expandedGroupId === group.id;
            const linkedIds = new Set(group.members.map((m) => m.memberId));
            const unlinkedMembers = availableMembers.filter(
              (m) => !linkedIds.has(m.id)
            );

            return (
              <div
                key={group.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
              >
                {/* Cabeçalho do Grupo */}
                <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h3 className="text-lg font-bold text-slate-900">
                        {group.name}
                      </h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          group.active
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-slate-200 text-slate-700"
                        }`}
                      >
                        {group.active ? "Ativo" : "Inativo"}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {group.members.length} integrante(s)
                      </span>
                    </div>

                    {group.description && (
                      <p className="mt-1 text-sm text-slate-600">
                        {group.description}
                      </p>
                    )}

                    {group.requirements.length > 0 && (
                      <p className="mt-2 text-xs text-slate-500">
                        <strong>Formação configurada:</strong>{" "}
                        {group.requirements
                          .map(
                            (r) =>
                              `${r.requiredCount}x ${r.functionName}${
                                r.optional ? " (opcional)" : ""
                              }`
                          )
                          .join(" • ")}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingGroup(group)}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Pencil size={13} />
                      Editar
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleToggleGroup(group)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                        group.active
                          ? "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
                          : "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                      }`}
                    >
                      <Power size={13} />
                      {group.active ? "Desativar" : "Ativar"}
                    </button>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleDeleteGroup(group)}
                      className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      <Trash2 size={13} />
                      Excluir
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedGroupId(isExpanded ? null : group.id)
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-200"
                    >
                      {isExpanded ? (
                        <>
                          Ocultar detalhes <ChevronUp size={15} />
                        </>
                      ) : (
                        <>
                          Funções e integrantes <ChevronDown size={15} />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Detalhes Expansíveis: Requisitos de Funções + Integrantes */}
                {isExpanded && (
                  <div className="grid gap-6 border-t border-slate-200 bg-slate-50/70 p-5 lg:grid-cols-2">
                    {/* Coluna 1: Quantidade por Função no Grupo */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Guitar size={16} className="text-indigo-700" />
                        Quantidades por função neste grupo
                      </h4>
                      <p className="mt-1 text-xs text-slate-500">
                        Defina quantos músicos ou vocalistas são necessários por
                        culto (opcional e configurável por grupo).
                      </p>

                      <form
                        onSubmit={handleAddRequirement}
                        className="mt-3 flex flex-wrap items-end gap-2"
                      >
                        <input type="hidden" name="group_id" value={group.id} />
                        <div className="min-w-[150px] flex-1">
                          <label className="block text-[11px] font-semibold text-slate-600">
                            Função
                          </label>
                          <select
                            name="function_id"
                            required
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-600"
                          >
                            <option value="">Selecione...</option>
                            {availableFunctions.map((fn) => (
                              <option key={fn.id} value={fn.id}>
                                {fn.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="w-20">
                          <label className="block text-[11px] font-semibold text-slate-600">
                            Qtd.
                          </label>
                          <input
                            name="required_count"
                            type="number"
                            min={0}
                            max={50}
                            defaultValue={1}
                            required
                            className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-600"
                          />
                        </div>

                        <div className="w-28">
                          <label className="block text-[11px] font-semibold text-slate-600">
                            Tipo
                          </label>
                          <select
                            name="optional"
                            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-indigo-600"
                          >
                            <option value="false">Obrigatória</option>
                            <option value="true">Opcional</option>
                          </select>
                        </div>

                        <button
                          type="submit"
                          disabled={isPending}
                          className="rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                        >
                          Salvar
                        </button>
                      </form>

                      {group.requirements.length === 0 ? (
                        <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                          Nenhuma quantidade fixa configurada para este grupo.
                        </p>
                      ) : (
                        <ul className="mt-4 divide-y divide-slate-100">
                          {group.requirements.map((req) => (
                            <li
                              key={req.id}
                              className="flex items-center justify-between py-2 text-xs"
                            >
                              <div>
                                <span className="font-semibold text-slate-800">
                                  {req.requiredCount}x {req.functionName}
                                </span>
                                {req.optional && (
                                  <span className="ml-2 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                                    Opcional
                                  </span>
                                )}
                              </div>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() => handleRemoveRequirement(req.id)}
                                className="text-red-600 hover:underline"
                              >
                                Remover
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Coluna 2: Integrantes do Grupo */}
                    <div className="rounded-xl border border-slate-200 bg-white p-4">
                      <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Users size={16} className="text-indigo-700" />
                        Integrantes deste grupo
                      </h4>
                      <p className="mt-1 text-xs text-slate-500">
                        Um integrante pode participar de mais de um grupo se
                        necessário.
                      </p>

                      <form
                        onSubmit={handleLinkMember}
                        className="mt-3 flex items-end gap-2"
                      >
                        <input type="hidden" name="group_id" value={group.id} />
                        <div className="flex-1">
                          <select
                            name="member_id"
                            required
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-indigo-600"
                          >
                            <option value="">
                              {unlinkedMembers.length === 0
                                ? "Todos os integrantes já estão neste grupo"
                                : "Selecionar integrante cadastrado..."}
                            </option>
                            {unlinkedMembers.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          type="submit"
                          disabled={isPending || unlinkedMembers.length === 0}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-50"
                        >
                          <UserPlus size={13} />
                          Adicionar
                        </button>
                      </form>

                      {group.members.length === 0 ? (
                        <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-500">
                          Nenhum integrante vinculado a este grupo ainda.
                        </p>
                      ) : (
                        <ul className="mt-4 divide-y divide-slate-100">
                          {group.members.map((m) => (
                            <li
                              key={m.memberId}
                              className="flex items-center justify-between gap-2 py-2 text-xs"
                            >
                              <div>
                                <p className="font-semibold text-slate-800">
                                  {m.fullName}
                                  {m.status !== "active" && (
                                    <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] text-amber-800">
                                      {m.status === "unavailable"
                                        ? "Indisponível"
                                        : "Inativo"}
                                    </span>
                                  )}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  {m.functions.length > 0
                                    ? m.functions.join(", ")
                                    : "Sem função atribuída"}
                                </p>
                              </div>
                              <button
                                type="button"
                                disabled={isPending}
                                onClick={() =>
                                  handleUnlinkMember(
                                    group.id,
                                    m.memberId,
                                    m.fullName
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-red-600 hover:bg-red-50"
                                title="Desvincular deste grupo"
                              >
                                <UserMinus size={13} />
                                Desvincular
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal de Edição de Grupo */}
      {editingGroup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Editar grupo de louvor
              </h3>
              <button
                type="button"
                onClick={() => setEditingGroup(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleUpdateGroup} className="mt-4 space-y-4">
              <input type="hidden" name="id" value={editingGroup.id} />

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Nome do grupo *
                </label>
                <input
                  name="name"
                  type="text"
                  required
                  minLength={2}
                  defaultValue={editingGroup.name}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Descrição
                </label>
                <input
                  name="description"
                  type="text"
                  defaultValue={editingGroup.description ?? ""}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-indigo-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingGroup(null)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="rounded-xl bg-indigo-700 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
                >
                  {isPending ? "Salvando..." : "Salvar alterações"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}