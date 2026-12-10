"use client";

import { useState, useTransition } from "react";
import {
  Shield,
  UserCog,
  CheckCircle2,
  AlertCircle,
  Save,
  X,
  Info
} from "lucide-react";
import { updateUserAccessAction } from "./actions";

export type ManagedUserItem = {
  id: string;
  fullName: string;
  email: string;
  role: "admin" | "leader" | "scheduler" | "member";
  active: boolean;
  permissions: string[];
};

const ROLE_OPTIONS: Array<{
  value: ManagedUserItem["role"];
  label: string;
  description: string;
  defaults: string[];
}> = [
  {
    value: "admin",
    label: "Administrador",
    description: "Acesso total ao sistema, usuários, configurações e escalas.",
    defaults: [
      "manage_schedules",
      "publish_schedules",
      "manage_substitutions",
      "manage_cancellations",
      "manage_members",
      "manage_groups",
      "manage_hymns",
      "manage_calendar",
      "manage_users",
      "manage_settings"
    ]
  },
  {
    value: "leader",
    label: "Líder de Louvor",
    description:
      "Gerencia e publica escalas, substituições, cancelamentos, integrantes, grupos e hinos.",
    defaults: [
      "manage_schedules",
      "publish_schedules",
      "manage_substitutions",
      "manage_cancellations",
      "manage_members",
      "manage_groups",
      "manage_hymns",
      "manage_calendar"
    ]
  },
  {
    value: "scheduler",
    label: "Responsável por Escalas",
    description:
      "Monta rascunhos de escalas, registra substituições rápidas e organiza hinos.",
    defaults: [
      "manage_schedules",
      "manage_substitutions",
      "manage_hymns"
    ]
  },
  {
    value: "member",
    label: "Sem acesso administrativo",
    description: "Consulta apenas a página pública de escalas.",
    defaults: []
  }
];

const ALL_PERMISSIONS = [
  { key: "manage_schedules", label: "Criar e editar escalas" },
  { key: "publish_schedules", label: "Publicar escalas" },
  { key: "manage_substitutions", label: "Registrar substituições" },
  { key: "manage_cancellations", label: "Cancelar e restaurar cultos" },
  { key: "manage_members", label: "Gerenciar integrantes e indisponibilidades" },
  { key: "manage_groups", label: "Gerenciar grupos" },
  { key: "manage_hymns", label: "Gerenciar catálogo de hinos" },
  { key: "manage_calendar", label: "Gerenciar calendário de cultos" },
  { key: "manage_users", label: "Gerenciar usuários e permissões" },
  { key: "manage_settings", label: "Alterar configurações do sistema" }
];

function UserAccessCard({
  user,
  isCurrentUser,
  onFeedback
}: {
  user: ManagedUserItem;
  isCurrentUser: boolean;
  onFeedback: (res: { ok: boolean; message: string }) => void;
}) {
  const [role, setRole] = useState<ManagedUserItem["role"]>(user.role);
  const [active, setActive] = useState<boolean>(user.active);
  const [permissions, setPermissions] = useState<string[]>(user.permissions);
  const [isPending, startTransition] = useTransition();

  function handleRoleChange(nextRole: ManagedUserItem["role"]) {
    setRole(nextRole);
    const preset = ROLE_OPTIONS.find((r) => r.value === nextRole);
    if (preset) {
      setPermissions(preset.defaults);
    }
  }

  function togglePermission(permKey: string) {
    setPermissions((prev) =>
      prev.includes(permKey)
        ? prev.filter((p) => p !== permKey)
        : [...prev, permKey]
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        startTransition(async () => {
          const res = await updateUserAccessAction(fd);
          onFeedback(res);
        });
      }}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <input type="hidden" name="user_id" value={user.id} />
      <input type="hidden" name="active" value={active ? "true" : "false"} />

      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="grid flex-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Nome de exibição
            </label>
            <input
              name="full_name"
              type="text"
              defaultValue={user.fullName}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-600"
            />
            {user.email && (
              <p className="mt-1 text-[11px] text-slate-500">{user.email}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Perfil de acesso
            </label>
            <select
              name="role"
              value={role}
              disabled={isCurrentUser}
              onChange={(e) =>
                handleRoleChange(e.target.value as ManagedUserItem["role"])
              }
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-600 disabled:bg-slate-100"
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {isCurrentUser && (
              <input type="hidden" name="role" value={role} />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Status da conta
            </label>
            <div className="mt-1 flex items-center gap-2">
              <button
                type="button"
                disabled={isCurrentUser}
                onClick={() => setActive((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-800"
                } disabled:opacity-60`}
              >
                {active ? "Conta Ativa" : "Conta Desativada"}
              </button>
              {isCurrentUser && (
                <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800">
                  Você
                </span>
              )}
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 disabled:opacity-60"
        >
          <Save size={14} />
          {isPending ? "Salvando..." : "Salvar perfil"}
        </button>
      </div>

      {/* Matriz de Permissões */}
      <div className="mt-4">
        <p className="text-xs font-semibold text-slate-700">
          Permissões habilitadas para este usuário:
        </p>

        {role === "member" ? (
          <p className="mt-1.5 text-xs text-slate-500">
            Usuários sem perfil administrativo acessam apenas a página pública
            em <code>/escalas</code>.
          </p>
        ) : (
          <div className="mt-2.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {ALL_PERMISSIONS.map((perm) => {
              const checked =
                role === "admin" || permissions.includes(perm.key);
              const disabled = role === "admin";

              return (
                <label
                  key={perm.key}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition ${
                    checked
                      ? "border-indigo-200 bg-indigo-50/70 font-medium text-indigo-950"
                      : "border-slate-200 bg-slate-50/50 text-slate-600"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="permissions"
                    value={perm.key}
                    checked={checked}
                    disabled={disabled}
                    onChange={() => togglePermission(perm.key)}
                    className="rounded border-slate-300 text-indigo-700 focus:ring-indigo-600"
                  />
                  {checked && disabled && (
                    <input
                      type="hidden"
                      name="permissions"
                      value={perm.key}
                    />
                  )}
                  <span>{perm.label}</span>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </form>
  );
}

export function UsuariosClient({
  users,
  currentUserId
}: {
  users: ManagedUserItem[];
  currentUserId: string;
}) {
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">
          Usuários e Permissões
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Defina quem pode acessar o painel administrativo e o que cada líder ou
          responsável pode alterar.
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

      {/* Guia de Perfis */}
      <div className="grid gap-3 sm:grid-cols-3">
        {ROLE_OPTIONS.filter((r) => r.value !== "member").map((r) => (
          <div
            key={r.value}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex items-center gap-2 text-xs font-bold text-indigo-800">
              <Shield size={14} />
              {r.label}
            </div>
            <p className="mt-1.5 text-xs leading-5 text-slate-600">
              {r.description}
            </p>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
        <Info size={16} className="mt-0.5 shrink-0 text-indigo-700" />
        <p>
          Para dar acesso a um novo líder: peça para ele criar a conta na tela de
          login (ou cadastre no Authentication do Supabase) e depois selecione o
          perfil dele na lista abaixo.
        </p>
      </div>

      {/* Lista de Usuários */}
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <UserCog size={18} className="text-indigo-700" />
          Contas Cadastradas ({users.length})
        </h2>

        {users.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
            Nenhum perfil de usuário encontrado na tabela <code>profiles</code>.
          </p>
        ) : (
          users.map((u) => (
            <UserAccessCard
              key={u.id}
              user={u}
              isCurrentUser={u.id === currentUserId}
              onFeedback={setFeedback}
            />
          ))
        )}
      </div>
    </div>
  );
}