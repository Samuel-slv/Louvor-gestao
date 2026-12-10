# Gestão de Escalas de Louvor

Aplicação web em Next.js + Tailwind CSS + Supabase, preparada para desenvolvimento local e futura publicação na Vercel.

## Requisitos
- Node.js 20.9 ou superior
- npm
- Conta gratuita no Supabase (quando formos conectar o banco)

## Rodar localmente
1. Extraia o ZIP.
2. Abra a pasta no VS Code.
3. No terminal, execute `npm install`.
4. Copie `.env.example` para `.env.local`.
5. Quando criar o projeto Supabase, preencha `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
6. Execute `npm run dev` e abra http://localhost:3000.

A página inicial pode ser visualizada mesmo antes de conectar o Supabase; as telas de dados ainda são apenas a estrutura inicial.

## Segurança
- Não envie `.env.local` para o GitHub.
- Nunca exponha a chave `service_role` no navegador.
- A proteção de rotas administrativas e as políticas RLS precisam estar configuradas antes de usar dados reais.
- Não use este esqueleto em produção antes de concluir autenticação, autorização e testes.

## Próximas etapas
1. Criar o projeto Supabase e aplicar `supabase/schema.sql`.
2. Implementar login e papéis (administrador, líder e membro).
3. Construir cadastros com operações reais no banco.
4. Implementar regras e gerador de escalas.
5. Criar fluxo de revisão/publicação e histórico.
6. Configurar backups e publicar na Vercel.
