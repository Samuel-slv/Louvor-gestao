-- ============================================================================
-- HINOS: LINK + ESTILO MUSICAL
-- Rode este arquivo inteiro no Supabase > SQL Editor.
--
-- O que faz (não apaga nada e não altera hinos que já existem):
-- 1) Cria o campo "link_url" (link do YouTube, Spotify etc.) nos hinos.
-- 2) Cria o campo "music_style" (ex.: Forró, Rock), usado quando a categoria é "Outro".
-- 3) Deixa a tela pública ler os hinos ATIVOS, para mostrar a categoria colorida
--    e o botão "Ouvir" nas escalas. Os hinos não têm dados pessoais.
-- ============================================================================
alter table public.hymns add column if not exists link_url text;
alter table public.hymns add column if not exists music_style text;

drop policy if exists "public_read_active_hymns" on public.hymns;
create policy "public_read_active_hymns" on public.hymns
  for select using (active = true);
