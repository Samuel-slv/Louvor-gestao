import Link from "next/link";
import { Calendar, Lock, Music2, ArrowRight, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const { data } = await supabase.from("system_settings").select("*").limit(1);
  const row = (data?.[0] as Record<string, unknown> | undefined) ?? {};
  const ministryName = String(
    row.ministry_name ?? row.church_name ?? "Ministério de Louvor"
  );

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#0f172a] text-white">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-500 text-white shadow-md">
            <Music2 size={20} />
          </div>
          <div>
            <p className="text-sm font-extrabold tracking-wide uppercase">
              {ministryName}
            </p>
            <p className="text-xs text-sky-300">Portal de Escalas e Repertório</p>
          </div>
        </div>

        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
        >
          <Lock size={14} />
          <span className="hidden sm:inline">Acesso da </span>Liderança
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-8 sm:px-6 sm:py-10">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 px-3.5 py-1 text-xs font-bold text-sky-300 ring-1 ring-sky-400/30">
            <Users size={14} />
            Organização simples para toda a equipe
          </span>

          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Consulte as escalas e os hinos de cada culto em segundos.
          </h1>

          <p className="mt-4 text-sm leading-6 text-slate-300 sm:text-base">
            Escolha abaixo o que você deseja fazer: consultar a programação
            publicada (sem precisar de senha) ou entrar no painel para
            organizar as equipes.
          </p>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2">
          <Link
            href="/escalas"
            className="group rounded-2xl bg-gradient-to-br from-sky-500 to-cyan-600 p-6 text-white shadow-lg transition hover:scale-[1.01]"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/20">
                <Calendar size={24} />
              </div>
              <ArrowRight
                size={22}
                className="transition group-hover:translate-x-1"
              />
            </div>
            <h2 className="mt-4 text-xl font-extrabold">
              Ver Escalas Publicadas
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-sky-50">
              Para músicos, cantores e toda a igreja. Filtre pelo seu nome,
              veja os hinos com tom e copie para o WhatsApp.
            </p>
          </Link>

          <Link
            href="/admin"
            className="group rounded-2xl border border-white/15 bg-white/10 p-6 text-white backdrop-blur-xs transition hover:bg-white/15"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500 text-white">
                <Lock size={24} />
              </div>
              <ArrowRight
                size={22}
                className="transition group-hover:translate-x-1"
              />
            </div>
            <h2 className="mt-4 text-xl font-extrabold">
              Painel administrativo
            </h2>
            <p className="mt-1.5 text-sm leading-6 text-slate-300">
              Para líderes e responsáveis: cadastrar grupos, integrantes,
              gerar escalas e registrar substituições.
            </p>
          </Link>
        </div>
      </main>
    </div>
  );
}