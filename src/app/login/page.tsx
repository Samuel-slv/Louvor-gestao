import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Music2 } from "lucide-react";
import { getCurrentAuthContext } from "@/lib/auth/server";
import { LoginForm } from "./LoginForm";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string; erro?: string }>;
}) {
  const auth = await getCurrentAuthContext();
  if (auth?.isStaff) {
    redirect("/admin");
  }

  const params = await searchParams;

  return (
    <main className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10">
      <div className="mx-auto w-full max-w-md">
        <Link
          href="/"
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-indigo-700 hover:text-indigo-800"
        >
          <ArrowLeft size={16} />
          Voltar ao início
        </Link>

        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-700 text-white shadow-sm">
            <Music2 size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Área Administrativa</h1>
            <p className="text-sm text-slate-600">Acesso restrito à liderança autorizada</p>
          </div>
        </div>

        {params.erro === "link_invalido" && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
            O link de recuperação de senha expirou ou é inválido. Solicite um novo link na aba &ldquo;Alterar senha&rdquo;.
          </div>
        )}

        <LoginForm nextPath={params.next} />

        <p className="mt-6 text-center text-xs text-slate-500">
          Para apenas consultar as escalas publicadas, não é necessário login:{" "}
          <Link href="/escalas" className="font-semibold text-indigo-700 underline">
            Ver escalas publicadas
          </Link>
          .
        </p>
      </div>
    </main>
  );
}