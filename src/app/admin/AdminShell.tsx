"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Calendar,
  CalendarPlus,
  Users,
  UserCheck,
  Music2,
  Sliders,
  ArrowLeftRight,
  CalendarX2,
  History,
  ShieldCheck,
  Settings,
  Search,
  ExternalLink,
  LogOut,
  Menu,
  X,
  ChevronRight
} from "lucide-react";
import { logoutAdminAction } from "./logout-action";

type NavItem = {
  href: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badgeColor?: string;
};

type NavGroup = {
  section: string;
  items: NavItem[];
};

const NAV_GROUPS: NavGroup[] = [
  {
    section: "Principal",
    items: [
      {
        href: "/admin",
        label: "Painel Geral",
        hint: "Resumo completo do ministério",
        icon: LayoutDashboard
      }
    ]
  },
  {
    section: "Dia a Dia das Escalas",
    items: [
      {
        href: "/admin/escalas",
        label: "Ver e Editar Escalas",
        hint: "Montar equipe, hinos e publicar",
        icon: Calendar
      },
      {
        href: "/admin/gerar-escalas",
        label: "Gerar Escalas Automáticas",
        hint: "Preencher o mês com 1 clique",
        icon: CalendarPlus
      },
      {
        href: "/admin/substituicoes",
        label: "Trocas e Faltas",
        hint: "Substituir quem não puder ir",
        icon: ArrowLeftRight
      },
      {
        href: "/admin/cancelamentos",
        label: "Cultos Cancelados",
        hint: "Cancelar ou restaurar um culto",
        icon: CalendarX2
      }
    ]
  },
  {
    section: "Cadastros do Ministério",
    items: [
      {
        href: "/admin/grupos",
        label: "Grupos de Louvor",
        hint: "Equipes / bandas do ministério",
        icon: Users
      },
      {
        href: "/admin/integrantes",
        label: "Integrantes",
        hint: "Cantores, músicos e sopro",
        icon: UserCheck
      },
      {
        href: "/admin/funcoes",
        label: "Instrumentos e Vocal",
        hint: "Lista de funções disponíveis",
        icon: Sliders
      },
      {
        href: "/admin/hinos",
        label: "Repertório de Hinos",
        hint: "Hinos, números e tons",
        icon: Music2
      },
      {
        href: "/admin/calendario",
        label: "Calendário de Cultos",
        hint: "Dias e horários fixos",
        icon: Calendar
      }
    ]
  },
  {
    section: "Controle e Sistema",
    items: [
      {
        href: "/admin/historico",
        label: "Histórico de Ações",
        hint: "Quem alterou cada escala",
        icon: History
      },
      {
        href: "/admin/usuarios",
        label: "Líderes e Acessos",
        hint: "Permissões de cada usuário",
        icon: ShieldCheck
      },
      {
        href: "/admin/configuracoes",
        label: "Configurações",
        hint: "Nome, avisos e regras",
        icon: Settings
      }
    ]
  }
];

function getCurrentPageMeta(pathname: string): { title: string; hint: string } {
  if (pathname.startsWith("/admin/escalas/")) {
    return {
      title: "Detalhes da Escala do Culto",
      hint: "Escolha os músicos, defina os hinos e clique em Publicar"
    };
  }
  for (const grp of NAV_GROUPS) {
    for (const item of grp.items) {
      if (item.href === pathname) {
        return { title: item.label, hint: item.hint };
      }
    }
  }
  return {
    title: "Painel Administrativo",
    hint: "Gerenciamento do Ministério de Louvor"
  };
}

export function AdminShell({
  children,
  ministryName,
  userEmail
}: {
  children: React.ReactNode;
  ministryName: string;
  userEmail: string;
}) {
  const pathname = usePathname();
  const [menuFilter, setMenuFilter] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const pageMeta = getCurrentPageMeta(pathname);

  const filteredGroups = NAV_GROUPS.map((grp) => ({
    ...grp,
    items: grp.items.filter((item) => {
      const q = menuFilter.trim().toLowerCase();
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q)
      );
    })
  })).filter((grp) => grp.items.length > 0);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#0f172a] via-[#172554] to-[#0f172a] text-slate-200">
      {/* Marca / Cabeçalho da Barra Lateral */}
      <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
        <Link
          href="/admin"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-3"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-white shadow-md">
            <Music2 size={20} />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-extrabold tracking-wide text-white uppercase">
              {ministryName}
            </p>
            <p className="text-[11px] font-medium text-sky-300">
              Gestão de Escalas
            </p>
          </div>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* Campo de Busca no Menu (igual à referência) */}
      <div className="px-3.5 pt-3.5 pb-2">
        <div className="relative">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={menuFilter}
            onChange={(e) => setMenuFilter(e.target.value)}
            placeholder="Procurar opção do menu..."
            className="w-full rounded-xl border border-white/10 bg-white/10 py-2 pr-3 pl-8 text-xs text-white placeholder-slate-400 outline-none focus:border-sky-400 focus:bg-white/15"
          />
        </div>
      </div>

      {/* Lista de Navegação */}
      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-2">
        {filteredGroups.map((grp) => (
          <div key={grp.section}>
            <p className="px-2.5 pb-1.5 text-[10px] font-bold tracking-wider text-sky-300/80 uppercase">
              {grp.section}
            </p>
            <div className="space-y-1">
              {grp.items.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/admin"
                    ? pathname === "/admin"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-xs transition ${
                      isActive
                        ? "bg-white font-bold text-slate-900 shadow-sm"
                        : "font-medium text-slate-200 hover:bg-white/10 hover:text-white"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        size={16}
                        className={
                          isActive
                            ? "shrink-0 text-indigo-700"
                            : "shrink-0 text-sky-300 group-hover:text-white"
                        }
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {isActive && (
                      <ChevronRight
                        size={14}
                        className="shrink-0 text-indigo-700"
                      />
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Rodapé da Barra Lateral */}
      <div className="space-y-2 border-t border-white/10 p-3.5">
        <Link
          href="/escalas"
          target="_blank"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-3 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-sky-400"
        >
          <ExternalLink size={14} />
          Abrir Escala Pública
        </Link>

        <form action={logoutAdminAction}>
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-rose-500/20 hover:text-rose-200"
          >
            <LogOut size={14} />
            Sair da conta
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="relative flex min-h-screen text-slate-900">
      <div className="app-backdrop" aria-hidden />
      {/* Sidebar Desktop Fixa */}
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</div>
        </div>
      )}

      {/* Área Principal */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Barra Superior Limpa */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-white/60 bg-white/80 px-4 py-3 shadow-[0_1px_0_rgba(15,23,42,0.04)] backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
              aria-label="Abrir menu"
            >
              <Menu size={18} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 ring-4 ring-violet-100" />
                <h2 className="truncate text-sm font-bold text-slate-900 sm:text-base">
                  {pageMeta.title}
                </h2>
              </div>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {pageMeta.hint}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/escalas"
              target="_blank"
              className="hidden items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-800 hover:bg-sky-100 sm:inline-flex"
            >
              <ExternalLink size={13} />
              Ver como a igreja vê
            </Link>

            {userEmail && (
              <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-700 text-[11px] font-bold text-white uppercase">
                  {userEmail.slice(0, 1)}
                </span>
                <span className="hidden max-w-[160px] truncate md:inline">
                  {userEmail}
                </span>
              </div>
            )}
          </div>
        </header>

        {/* Conteúdo da Página */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
          {children}
        </main>
      </div>
    </div>
  );
}