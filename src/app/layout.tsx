import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Louvor — Gestão de Escalas",
  description: "Sistema completo de gestão de escalas de louvor da igreja."
};

export default function RootLayout({
  children
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="bg-slate-50 text-slate-900 antialiased">{children}</body>
    </html>
  );
}