import Link from "next/link";
import {
  Calendar,
  CheckCircle2,
  Users,
  AlertCircle,
  ArrowRight,
  CalendarPlus,
  Share2,
  Music2,
  Clock,
  Sparkles,
  UserCheck,
  ArrowLeftRight,
  BarChart3,
  History
} from "lucide-react";
import { requireStaff } from "@/lib/auth/server";
import { createClient } from "@/lib/supabase/server";
import {
  formatDateBR,
  getWeekdayNameFromIso,
  normalizeTimeHHMM,
  toIsoDateUTC
} from "@/lib/calendar/recurrence";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireStaff();
  const supabase = await createClient();

  const now = new Date();
  const todayIso = toIsoDateUTC(
    new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
  );

  const [
    servicesRes,
    membersRes,
    groupsRes,
    functionsRes,
    memberFuncsRes,
    logsRes
  ] = await Promise.all([
    supabase
      .from("services")
      .select(
        "id, service_date, starts_at, title, status, worship_groups(name), service_assignments(id, status), service_hymns(id)"
      )
      .gte("service_date", todayIso)
      .order("service_date", { ascending: true })
      .order("starts_at", { ascending: true }),
    supabase
      .from("members")
      .select("id, full_name, status, active")
      .eq("active", true)
      .order("full_name", { ascending: true }),
    supabase
      .from("worship_groups")
      .select("id, name")
      .eq("active", true),
    supabase
      .from("functions")
      .select("id, name")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase
      .from("member_functions")
      .select("member_id, function_id"),
    supabase
      .from("activity_logs")
      .select("id, summary, created_at")
      .order("created_at", { ascending: false })
      .limit(6)
  ]);

  const allUpcoming = (servicesRes.data ?? []) as Array<Record<string, unknown>>;
  const activeServices = allUpcoming.filter((s) => s.status !== "cancelled");
  const publishedServices = activeServices.filter(
    (s) => s.status === "published"
  );
  const draftServices = activeServices.filter((s) => s.status === "draft");

  const members = membersRes.data ?? [];
  const availableMembers = members.filter((m) => m.status === "active");
  const unavailableMembers = members.filter((m) => m.status === "unavailable");
  const groupsCount = (groupsRes.data ?? []).length;

  // Contagem de membros por função/instrumento para o gráfico de barras
  const activeMemberIds = new Set(members.map((m) => m.id));
  const countByFnId = new Map<string, number>();
  for (const mf of memberFuncsRes.data ?? []) {
    if (!activeMemberIds.has(mf.member_id)) continue;
    countByFnId.set(mf.function_id, (countByFnId.get(mf.function_id) ?? 0) + 1);
  }

  const functionStats = (functionsRes.data ?? [])
    .map((fn) => ({
      id: fn.id,
      name: fn.name,
      count: countByFnId.get(fn.id) ?? 0
    }))
    .sort((a, b) => b.count - a.count);

  const maxFnCount = Math.max(1, ...functionStats.map((f) => f.count));

  // Funil de preparo dos próximos cultos
  const totalActiveServices = activeServices.length;
  const servicesWithTeam = activeServices.filter((s) => {
    const assigns = Array.isArray(s.service_assignments)
      ? (s.service_assignments as Array<{ status?: string }>)
      : [];
    return assigns.some((a) => a.status !== "substituted");
  }).length;

  const servicesWithHymns = activeServices.filter((s) => {
    const hymns = Array.isArray(s.service_hymns) ? s.service_hymns : [];
    return hymns.length > 0;
  }).length;

  const publishedCount = publishedServices.length;

  const BAR_COLORS = [
    "bg-sky-500",
    "bg-indigo-600",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-violet-600",
    "bg-cyan-600",
    "bg-rose-500"
  ];

  return (
    <div className="space-y-6">
      {/* =====================================================================
          1. QUATRO CARTÕES KPI COLORIDOS (Estilo de leitura imediata)
      ===================================================================== */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Azul / Ciano */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 text-white shadow-sm">
          <div className="flex items-start justify-between p-5">
            <div>
              <p className="text-3xl font-extrabold tracking-tight">
                {totalActiveServices}
              </p>
              <p className="mt-1 text-sm font-bold text-white/95">
                Próximos Cultos
              </p>
              <p className="mt-0.5 text-xs text-sky-100">
                Programados no calendário
              </p>
            </div>
            <Calendar size={44} className="text-white/25" />
          </div>
          <Link
            href="/admin/calendario"
            className="flex items-center justify-between bg-black/15 px-5 py-2 text-xs font-semibold text-white transition hover:bg-black/25"
          >
            <span>Ver calendário</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* Card 2: Laranja / Âmbar */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-sm">
          <div className="flex items-start justify-between p-5">
            <div>
              <p className="text-3xl font-extrabold tracking-tight">
                {publishedCount}
              </p>
              <p className="mt-1 text-sm font-bold text-white/95">
                Escalas Publicadas
              </p>
              <p className="mt-0.5 text-xs text-amber-100">
                Visíveis para toda a equipe
              </p>
            </div>
            <CheckCircle2 size={44} className="text-white/25" />
          </div>
          <Link
            href="/admin/escalas"
            className="flex items-center justify-between bg-black/15 px-5 py-2 text-xs font-semibold text-white transition hover:bg-black/25"
          >
            <span>Abrir escalas</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* Card 3: Verde Esmeralda */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-sm">
          <div className="flex items-start justify-between p-5">
            <div>
              <p className="text-3xl font-extrabold tracking-tight">
                {availableMembers.length}
              </p>
              <p className="mt-1 text-sm font-bold text-white/95">
                Integrantes Ativos
              </p>
              <p className="mt-0.5 text-xs text-emerald-100">
                Distribuídos em {groupsCount} grupo(s)
              </p>
            </div>
            <Users size={44} className="text-white/25" />
          </div>
          <Link
            href="/admin/integrantes"
            className="flex items-center justify-between bg-black/15 px-5 py-2 text-xs font-semibold text-white transition hover:bg-black/25"
          >
            <span>Gerenciar equipe</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {/* Card 4: Vermelho / Coral */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-sm">
          <div className="flex items-start justify-between p-5">
            <div>
              <p className="text-3xl font-extrabold tracking-tight">
                {draftServices.length}
              </p>
              <p className="mt-1 text-sm font-bold text-white/95">
                Aguardando Publicação
              </p>
              <p className="mt-0.5 text-xs text-rose-100">
                {unavailableMembers.length} integrante(s) afastado(s)
              </p>
            </div>
            <AlertCircle size={44} className="text-white/25" />
          </div>
          <Link
            href="/admin/escalas"
            className="flex items-center justify-between bg-black/15 px-5 py-2 text-xs font-semibold text-white transition hover:bg-black/25"
          >
            <span>Revisar rascunhos</span>
            <ArrowRight size={14} />
          </Link>
        </div>
      </div>

      {/* =====================================================================
          2. GUIA VISUAL PARA INICIANTES ("Por onde começar?")
      ===================================================================== */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">
              Passo a passo rápido para montar a escala
            </h2>
          </div>
          <span className="text-xs text-slate-500">
            Clique em qualquer etapa abaixo para abrir direto
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            href="/admin/grupos"
            className="group flex items-center gap-3 rounded-xl border border-sky-100 bg-sky-50/70 p-3 transition hover:border-sky-300 hover:bg-sky-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-xs font-extrabold text-white">
              1
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-sky-800">
                Cadastrar Grupos
              </p>
              <p className="text-[11px] text-slate-600">
                Crie os grupos ou equipes
              </p>
            </div>
          </Link>

          <Link
            href="/admin/integrantes"
            className="group flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-3 transition hover:border-emerald-300 hover:bg-emerald-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-xs font-extrabold text-white">
              2
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-800">
                Cadastrar Pessoas
              </p>
              <p className="text-[11px] text-slate-600">
                Marque vocal, instrumentos e sopro
              </p>
            </div>
          </Link>

          <Link
            href="/admin/gerar-escalas"
            className="group flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/70 p-3 transition hover:border-amber-300 hover:bg-amber-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-500 text-xs font-extrabold text-white">
              3
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-amber-800">
                Gerar Escalas
              </p>
              <p className="text-[11px] text-slate-600">
                Distribui a equipe nos dias
              </p>
            </div>
          </Link>

          <Link
            href="/admin/escalas"
            className="group flex items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/70 p-3 transition hover:border-indigo-300 hover:bg-indigo-50"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-extrabold text-white">
              4
            </span>
            <div>
              <p className="text-xs font-bold text-slate-900 group-hover:text-indigo-800">
                Publicar e Enviar
              </p>
              <p className="text-[11px] text-slate-600">
                Libera no link público e WhatsApp
              </p>
            </div>
          </Link>
        </div>
      </div>

      {/* =====================================================================
          3. LINHA CENTRAL (3 Colunas: Lista de Cultos | Gráfico | Ação Rápida)
      ===================================================================== */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Coluna Esquerda (4 cols): Próximos Cultos e Status */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xs lg:col-span-4">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <h3 className="text-sm font-bold text-slate-900">
              Próximos Cultos
            </h3>
            <Link
              href="/admin/escalas"
              className="text-xs font-bold text-indigo-700 hover:underline"
            >
              Ver todos
            </Link>
          </div>

          <div className="flex-1 divide-y divide-slate-100 px-5 py-2">
            {activeServices.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-xs font-semibold text-slate-700">
                  Nenhum culto futuro cadastrado
                </p>
                <Link
                  href="/admin/calendario"
                  className="mt-2 inline-block rounded-lg bg-indigo-700 px-3 py-1.5 text-xs font-semibold text-white"
                >
                  Configurar calendário
                </Link>
              </div>
            ) : (
              activeServices.slice(0, 7).map((s) => {
                const grpRaw = s.worship_groups;
                const grpObj = Array.isArray(grpRaw)
                  ? (grpRaw[0] as { name?: string } | undefined)
                  : (grpRaw as { name?: string } | null);

                const isPublished = s.status === "published";
                const dateIso = String(s.service_date);

                return (
                  <Link
                    key={String(s.id)}
                    href={`/admin/escalas/${s.id}`}
                    className="flex items-center justify-between gap-2 py-2.5 transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {formatDateBR(dateIso)} •{" "}
                        {getWeekdayNameFromIso(dateIso)}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">
                        {String(s.title)}
                        {s.starts_at
                          ? ` (${normalizeTimeHHMM(String(s.starts_at))})`
                          : ""}
                        {grpObj?.name ? ` • ${grpObj.name}` : ""}
                      </p>
                    </div>

                    <span
                      className={`shrink-0 rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                        isPublished
                          ? "bg-emerald-500 text-white"
                          : "bg-amber-400 text-slate-950"
                      }`}
                    >
                      {isPublished ? "Publicada" : "Rascunho"}
                    </span>
                  </Link>
                );
              })
            )}
          </div>
        </div>

        {/* Coluna Central (5 cols): Gráfico de Barras da Equipe */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-2xs lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <BarChart3 size={16} className="text-sky-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Pessoas por Instrumento / Vocal
              </h3>
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Equipe ativa
            </span>
          </div>

          <div className="flex-1 space-y-3 p-5">
            {functionStats.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Cadastre os integrantes para visualizar o gráfico da equipe.
              </p>
            ) : (
              functionStats.map((fn, idx) => {
                const widthPct = Math.max(
                  8,
                  Math.round((fn.count / maxFnCount) * 100)
                );
                const colorClass = BAR_COLORS[idx % BAR_COLORS.length];

                return (
                  <div key={fn.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-800">
                        {fn.name}
                      </span>
                      <span className="font-bold text-slate-900">
                        {fn.count} {fn.count === 1 ? "pessoa" : "pessoas"}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full transition-all ${colorClass}`}
                        style={{ width: `${fn.count === 0 ? 4 : widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Coluna Direita (3 cols): Painel de Ação / Compartilhamento */}
        <div className="flex flex-col justify-between rounded-2xl border border-indigo-200 bg-gradient-to-b from-indigo-50/90 via-white to-sky-50/70 p-5 shadow-2xs lg:col-span-3">
          <div className="space-y-3 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-700 text-white shadow-sm">
              <Share2 size={22} />
            </div>

            <h3 className="text-sm font-extrabold text-slate-900">
              Escala Pronta para a Igreja
            </h3>

            <p className="text-xs leading-5 text-slate-600">
              Os integrantes não precisam de senha para ver quando vão tocar.
              Basta enviar o link público ou copiar para o WhatsApp.
            </p>
          </div>

          <div className="mt-5 space-y-2">
            <Link
              href="/escalas"
              target="_blank"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-700 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-indigo-800"
            >
              <Music2 size={14} />
              Abrir Página Pública
            </Link>

            <Link
              href="/admin/gerar-escalas"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <CalendarPlus size={14} />
              Gerar Novas Escalas
            </Link>

            <Link
              href="/admin/substituicoes"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <ArrowLeftRight size={14} />
              Registrar Troca Rápida
            </Link>
          </div>
        </div>
      </div>

      {/* =====================================================================
          4. LINHA INFERIOR (Cards com abas coloridas no topo, como na imagem)
      ===================================================================== */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Card Inferior Esquerdo: Aba Laranja (Progresso de Preparo) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="border-b border-slate-100 bg-slate-50/70 px-5 pt-3">
            <span className="inline-block rounded-t-lg bg-orange-500 px-3.5 py-1.5 text-xs font-bold text-white">
              Preparo das Próximas Escalas
            </span>
          </div>

          <div className="space-y-4 p-5">
            <p className="text-xs text-slate-600">
              Acompanhe quantos cultos futuros já estão com equipe definida,
              hinos escolhidos e liberados para o público:
            </p>

            {[
              {
                label: "1. Cultos programados",
                value: totalActiveServices,
                total: Math.max(1, totalActiveServices),
                color: "bg-sky-500"
              },
              {
                label: "2. Com integrantes escalados",
                value: servicesWithTeam,
                total: Math.max(1, totalActiveServices),
                color: "bg-indigo-600"
              },
              {
                label: "3. Com hinos escolhidos",
                value: servicesWithHymns,
                total: Math.max(1, totalActiveServices),
                color: "bg-amber-500"
              },
              {
                label: "4. Publicadas para a igreja",
                value: publishedCount,
                total: Math.max(1, totalActiveServices),
                color: "bg-emerald-500"
              }
            ].map((step) => {
              const pct =
                totalActiveServices === 0
                  ? 0
                  : Math.round((step.value / step.total) * 100);
              return (
                <div key={step.label} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">
                      {step.label}
                    </span>
                    <span className="font-bold text-slate-900">
                      {step.value} de {totalActiveServices} ({pct}%)
                    </span>
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${step.color}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Card Inferior Direito: Aba Azul-Ciano (Últimas Movimentações) */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 pt-3">
            <span className="inline-block rounded-t-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-white">
              Últimas Atividades e Avisos
            </span>
            <Link
              href="/admin/historico"
              className="pb-1.5 text-xs font-bold text-sky-700 hover:underline"
            >
              Histórico completo
            </Link>
          </div>

          <div className="divide-y divide-slate-100 p-5">
            {unavailableMembers.length > 0 && (
              <div className="mb-3 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                <span className="flex items-center gap-2 font-semibold">
                  <UserCheck size={15} className="text-amber-700" />
                  Indisponíveis no momento:{" "}
                  {unavailableMembers.map((m) => m.full_name).join(", ")}
                </span>
                <Link
                  href="/admin/integrantes"
                  className="font-bold underline"
                >
                  Ver
                </Link>
              </div>
            )}

            {(logsRes.data ?? []).length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                Nenhuma atividade recente registrada.
              </p>
            ) : (
              (logsRes.data ?? []).map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0 text-xs"
                >
                  <History
                    size={14}
                    className="mt-0.5 shrink-0 text-indigo-600"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-slate-800">{log.summary}</p>
                    <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-400">
                      <Clock size={11} />
                      {new Date(log.created_at).toLocaleDateString("pt-BR")}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}