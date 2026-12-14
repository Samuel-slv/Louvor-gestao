-- ============================================================================
-- PROTEÇÃO DOS DADOS
-- Rode este arquivo inteiro no Supabase > SQL Editor.
-- Não apaga nenhum dado. Só muda QUEM pode ver O QUÊ.
--
-- 1) Visitantes (sem login) veem SÓ O NOME dos integrantes.
--    Telefone, e-mail, foto e observações ficam só para a liderança.
-- 2) Culto cancelado que ainda era RASCUNHO não aparece mais para o público.
--    O público vê os publicados e os cancelados que já tinham sido publicados.
-- 3) Substituições (com o motivo da falta) e o histórico de cancelamentos
--    passam a ser vistos só pela liderança. A tela pública não usa essas tabelas.
-- 4) Histórico de ações: o autor é gravado pelo próprio banco
--    (ninguém consegue registrar uma ação no nome de outra pessoa).
-- ============================================================================

-- Regra única: o público só enxerga cultos publicados
-- ou cancelados que já tinham sido publicados antes.
create or replace function public.service_is_public(svc_status public.service_status, svc_published_at timestamptz)
returns boolean
language sql
immutable
as $$
  select svc_status = 'published'
      or (svc_status = 'cancelled' and svc_published_at is not null);
$$;

-- ---------------------------------------------------------------------------
-- 1) INTEGRANTES: visitante vê só id, nome e se está ativo
-- ---------------------------------------------------------------------------
drop policy if exists "public_read_members_in_published" on public.members;
drop policy if exists "anon_read_members_in_published" on public.members;
create policy "anon_read_members_in_published" on public.members
  for select to anon
  using (
    exists (
      select 1
      from public.service_assignments sa
      join public.services s on s.id = sa.service_id
      where (sa.member_id = members.id or sa.substituted_member_id = members.id)
        and public.service_is_public(s.status, s.published_at)
    )
  );

drop policy if exists "staff_read_members" on public.members;
create policy "staff_read_members" on public.members
  for select to authenticated
  using (public.is_active_staff());

-- Colunas: o visitante só pode pedir id, full_name e active
revoke select on public.members from anon;
grant select (id, full_name, active) on public.members to anon;

-- ---------------------------------------------------------------------------
-- 2) CULTOS, EQUIPES E HINOS: rascunho cancelado deixa de ser público
-- ---------------------------------------------------------------------------
drop policy if exists "public_read_published_services" on public.services;
create policy "public_read_published_services" on public.services
  for select using (
    public.service_is_public(status, published_at)
    or public.is_active_staff()
  );

drop policy if exists "public_read_published_assignments" on public.service_assignments;
create policy "public_read_published_assignments" on public.service_assignments
  for select using (
    public.is_active_staff()
    or exists (
      select 1 from public.services s
      where s.id = service_assignments.service_id
        and public.service_is_public(s.status, s.published_at)
    )
  );

drop policy if exists "public_read_published_hymns" on public.service_hymns;
create policy "public_read_published_hymns" on public.service_hymns
  for select using (
    public.is_active_staff()
    or exists (
      select 1 from public.services s
      where s.id = service_hymns.service_id
        and public.service_is_public(s.status, s.published_at)
    )
  );

-- ---------------------------------------------------------------------------
-- 3) SUBSTITUIÇÕES E HISTÓRICO DE CANCELAMENTOS: só a liderança
-- ---------------------------------------------------------------------------
drop policy if exists "public_read_published_substitutions" on public.substitutions;
drop policy if exists "staff_read_substitutions" on public.substitutions;
create policy "staff_read_substitutions" on public.substitutions
  for select to authenticated
  using (public.is_active_staff());

drop policy if exists "public_read_published_cancellations" on public.service_cancellations;
drop policy if exists "staff_read_cancellations" on public.service_cancellations;
create policy "staff_read_cancellations" on public.service_cancellations
  for select to authenticated
  using (public.is_active_staff());

-- ---------------------------------------------------------------------------
-- 4) HISTÓRICO DE AÇÕES: o banco grava quem fez, não o site
-- ---------------------------------------------------------------------------
create or replace function public.set_activity_log_actor()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null then
    new.actor_id := auth.uid();
    new.actor_name := coalesce(
      (select full_name from public.profiles where id = auth.uid()),
      new.actor_name
    );
  end if;
  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists activity_logs_set_actor on public.activity_logs;
create trigger activity_logs_set_actor
  before insert on public.activity_logs
  for each row execute function public.set_activity_log_actor();

-- Ninguém altera nem apaga o histórico pelo site
revoke update, delete on public.activity_logs from anon, authenticated;

-- Função antiga que não é usada pelo site: visitante não precisa dela
revoke execute on function public.has_any_admin() from public, anon;
