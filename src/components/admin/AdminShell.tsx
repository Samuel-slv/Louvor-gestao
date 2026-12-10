"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  LayoutDashboard,
  CalendarDays,
  ClipboardList,
  Users,
  UserCheck,
  Guitar,
  Music2,
  Wand2,
  ArrowLeftRight,
  Ban,
  History,
  Shield,
  Settings,
  Menu,
  X,
  LogOut,
  ExternalLink,
  ShieldCheck,
  AlertTriangle
} from "lucide-react";
import { logoutAction } from "@/app/login/actions";
import type { UserProfile } from "@/lib/auth/server";

type MenuItem = {
  number: string;
  label: string;
  href: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  permission?: string;
};

const MENU_ITEMS: MenuItem[] = [
  { number: "01", label: "Visão geral", href: "/admin", icon: LayoutDashboard },
  { number: "02", label: "Calendário", href: "/admin/calendario", icon: CalendarDays, permission: "manage_schedules" },
  { number: "03", label: "Escalas", href: "/admin/escalas", icon: ClipboardList, permission: "manage_schedules" },
  { number: "04", label: "Grupos", href: "/admin/grupos", icon: Users, permission: "manage_groups" },
  { number: "05", label: "Integrantes", href: "/admin/integrantes", icon: UserCheck, permission: "manage_members" },
  { number: "06", label: "Instrumentos e funções", href: "/admin/funcoes", icon: Guitar, permission: "manage_functions" },
  { number: "07", label: "Hinos", href: "/admin/hinos", icon: Music2, permission: "manage_hymns" },
  { number: "08", label: "Gerar escalas", href: "/admin/gerar-escalas", icon: Wand2, permission: "manage_schedules" },
  { number: "09", label: "Substituições", href: "/admin/substituicoes", icon: ArrowLeftRight, permission: "manage_substitutions" },
  { number: "10", label: "Cancelamentos", href: "/admin/cancelamentos", icon: Ban, permission: "manage_cancellations" },
  { number: "11", label: "Histórico", href: "/admin/historico", icon: History },
  { number: "12", label: "Usuários e permissões", href: "/admin/usuarios", icon: Shield, permission: "manage_users" },
  { number: "13", label: "Configurações", href: "/admin/configuracoes", icon: Settings, permission: "manage_settings" }
];

function PermissionBanner() {
  const searchParams = useSearchParams();
  const erro = searchParams.get("erro");

  if (erro !== "sem_permissao") return null;

  return (
    <div className="mb-6 flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <AlertTriangle size={18} className="shrink-0 text-amber-600" />
      <span>
        Seu perfil atual não possui permissão para acessar o módulo solicitado.
      </span>
    </div>
  );
}

export function AdminShell({
  user,
  permissions,
  isAdmin,
  children
}: {
  user: UserProfile;
  permissions: Record<string, boolean>;
  isAdmin: boolean;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  const visibleItems = MENU_ITEMS.filter((item) => {
    if (!item.permission) return true;
    if (isAdmin) return true;
    return Boolean(permissions[item.permission]);
  });

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="space-y-1 px-3 py-4" aria-label="Menu administrativo">
      {visibleItems.map((item) => {
        const Icon = item.icon;
        const isActive =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              isActive
                ? "bg-indigo-700 text-white shadow-sm"
                : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
            }`}
          >
            <span
              className={`w-5 text-xs font-semibold ${
                isActive ? "text-indigo-200" : "text-slate-400"
              }`}
            >
              {item.number}
            </span>
            <Icon
              size={18}
              className={isActive ? "text-white" : "text-slate-500"}
            />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Menu lateral Desktop */}
      <aside className="hidden w-72 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-3 border-b border-slate-200 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-700 text-white">
            <Music2 size={20} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              Gestão de Louvor
            </p>
            <p className="truncate text-xs text-slate-500">
              Painel Administrativo
            </p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>

        <div className="border-t border-slate-200 p-4">
          <Link
            href="/escalas"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <ExternalLink size={14} />
            Área dos Membros
          </Link>
        </div>
      </aside>

      {/* Menu gaveta Mobile / Tablet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-700 text-white">
                  <Music2 size={18} />
                </div>
                <span className="text-sm font-bold text-slate-900">
                  Gestão de Louvor
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Fechar menu"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setMobileMenuOpen(false))}
            </div>

            <div className="border-t border-slate-200 p-4">
              <Link
                href="/escalas"
                onClick={() => setMobileMenuOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
              >
                <ExternalLink size={14} />
                Área dos Membros
              </Link>
            </div>
          </aside>
        </div>
      )}

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu size={20} />
            </button>
            <Link
              href="/"
              className="text-xs font-medium text-slate-500 hover:text-indigo-700 sm:text-sm"
            >
              Início
            </Link>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-semibold text-slate-800 sm:text-sm">
              Administração
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-950">
              <ShieldCheck size={15} className="shrink-0 text-indigo-700" />
              <span className="max-w-[110px] truncate sm:max-w-[180px]">
                {user.full_name}
              </span>
              <span className="hidden rounded-full bg-indigo-700 px-2 py-0.5 text-[11px] font-semibold text-white sm:inline">
                {user.role_name}
              </span>
            </div>

            <form action={logoutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                <LogOut size={14} />
                <span>Sair</span>
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          <Suspense fallback={null}>
            <PermissionBanner />
          </Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}