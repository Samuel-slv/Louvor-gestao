-- ============================================================================
-- SISTEMA COMPLETO DE GESTÃO DE ESCALAS DE LOUVOR
-- Schema PostgreSQL / Supabase (Migrations iniciais + Segurança RLS)
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. TIPOS ENUMERADOS
do $$ begin
  create type public.service_status as enum ('draft', 'published', 'cancelled');
exception
  when duplicate_object then null;
end $$;

-- 2. PERFIS E PERMISSÕES CONFIGURÁVEIS
create table if not exists public.roles (
  id text primary key,
  name text not null unique,
  description text,
  is_system boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.role_permissions (
  id uuid primary key default gen_random_uuid(),
  role_id text not null references public.roles(id) on delete cascade,
  permission_key text not null,
  allowed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (role_id, permission_key)
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text,
  role_id text not null default 'member' references public.roles(id),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. GRUPOS DE LOUVOR (QUANTIDADE ILIMITADA)
create table if not exists public.worship_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. INSTRUMENTOS E FUNÇÕES DINÂMICAS
create table if not exists public.functions (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  category text,
  description text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Quantidade necessária de cada função por grupo (configurável e opcional)
create table if not exists public.group_function_requirements (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.worship_groups(id) on delete cascade,
  function_id uuid not null references public.functions(id) on delete cascade,
  required_count integer not null default 1 check (required_count >= 0),
  optional boolean not null default false,
  unique (group_id, function_id)
);

-- 5. INTEGRANTES E VÍNCULOS
create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.profiles(id) on delete set null,
  full_name text not null,
  photo_url text,
  phone text,
  email text,
  status text not null default 'active' check (status in ('active', 'inactive', 'unavailable')),
  notes text,
  active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.worship_groups(id) on delete restrict,
  member_id uuid not null references public.members(id) on delete restrict,
  active boolean not null default true,
  joined_at date not null default current_date,
  unique (group_id, member_id)
);

create table if not exists public.member_functions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete restrict,
  function_id uuid not null references public.functions(id) on delete restrict,
  is_primary boolean not null default false,
  unique (member_id, function_id)
);

-- 6. CATÁLOGO DE HINOS
create table if not exists public.hymns (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  hymnal_number text,
  musical_key text,
  category text,
  notes text,
  active boolean not null default true,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. PROGRAMAÇÃO FLEXÍVEL DE CULTOS, RECORRÊNCIA E EXCEÇÕES
create table if not exists public.service_recurrence_rules (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Culto',
  day_of_week integer not null check (day_of_week between 0 and 6),
  nth_weekday integer check (nth_weekday is null or nth_weekday between 1 and 5),
  starts_at time not null default '19:30',
  default_group_id uuid references public.worship_groups(id) on delete set null,
  default_hymn_count integer not null default 2 check (default_hymn_count >= 0),
  active boolean not null default true,
  valid_from date,
  valid_until date,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.calendar_exceptions (
  id uuid primary key default gen_random_uuid(),
  recurrence_rule_id uuid references public.service_recurrence_rules(id) on delete set null,
  exception_date date not null,
  starts_at time,
  exception_type text not null check (exception_type in ('skip', 'special_service', 'reschedule')),
  title text,
  reason text,
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 8. CULTOS E ESCALAS (CADA ESCALA É INDEPENDENTE)
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  recurrence_rule_id uuid references public.service_recurrence_rules(id) on delete set null,
  service_date date not null,
  starts_at time,
  title text not null default 'Culto',
  group_id uuid references public.worship_groups(id) on delete set null,
  status public.service_status not null default 'draft',
  default_hymn_count integer not null default 2 check (default_hymn_count >= 0),
  rotation_mode text,
  notes text,
  cancellation_reason text,
  cancellation_details text,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancelled_at timestamptz,
  published_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists services_date_idx on public.services(service_date);
create index if not exists services_status_idx on public.services(status);

-- Participantes escalados em cada culto
create table if not exists public.service_assignments (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  member_id uuid references public.members(id) on delete restrict,
  function_id uuid references public.functions(id) on delete restrict,
  source_group_id uuid references public.worship_groups(id) on delete set null,
  assignment_label text,
  is_substitute boolean not null default false,
  substituted_member_id uuid references public.members(id) on delete restrict,
  status text not null default 'confirmed' check (status in ('confirmed', 'absent', 'substituted')),
  notes text,
  created_at timestamptz not null default now(),
  check (member_id is not null or assignment_label is not null)
);

create index if not exists service_assignments_service_idx on public.service_assignments(service_id);
create index if not exists service_assignments_member_idx on public.service_assignments(member_id);

-- Hinos de cada escala (com snapshot para preservar o histórico)
create table if not exists public.service_hymns (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  hymn_id uuid references public.hymns(id) on delete set null,
  position integer not null default 1,
  title_snapshot text not null,
  hymnal_number_snapshot text,
  key_snapshot text,
  notes text,
  unique (service_id, position)
);

create index if not exists service_hymns_service_idx on public.service_hymns(service_id);

-- 9. INDISPONIBILIDADES, FÉRIAS E FALTAS
create table if not exists public.member_unavailabilities (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete restrict,
  unavailability_type text not null default 'unavailable' check (unavailability_type in ('unavailable', 'vacation', 'absence')),
  start_date date not null,
  end_date date not null,
  service_id uuid references public.services(id) on delete set null,
  reason text,
  notes text,
  registered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create index if not exists member_unavailabilities_dates_idx on public.member_unavailabilities(member_id, start_date, end_date);

-- 10. SUBSTITUIÇÕES E EMPRÉSTIMOS ENTRE GRUPOS
create table if not exists public.substitutions (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  assignment_id uuid references public.service_assignments(id) on delete set null,
  substitution_type text not null default 'loan' check (substitution_type in ('loan', 'swap', 'direct')),
  absent_member_id uuid references public.members(id) on delete restrict,
  substitute_member_id uuid not null references public.members(id) on delete restrict,
  source_group_id uuid references public.worship_groups(id) on delete set null,
  served_group_id uuid references public.worship_groups(id) on delete set null,
  function_id uuid references public.functions(id) on delete restrict,
  reason text,
  notes text,
  registered_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (absent_member_id is null or absent_member_id <> substitute_member_id)
);

create index if not exists substitutions_service_idx on public.substitutions(service_id);

-- 11. HISTÓRICO DE CANCELAMENTOS E RESTAURAÇÕES
create table if not exists public.service_cancellations (
  id uuid primary key default gen_random_uuid(),
  service_id uuid not null references public.services(id) on delete cascade,
  category text not null default 'Outro',
  reason text not null,
  details text,
  cancelled_by uuid references public.profiles(id) on delete set null,
  cancelled_at timestamptz not null default now(),
  restored_at timestamptz,
  restored_by uuid references public.profiles(id) on delete set null
);

-- 12. CONFIGURAÇÕES GERAIS DO SISTEMA
create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- 13. AUDITORIA E HISTÓRICO DE ATIVIDADES (IMUTÁVEL)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  summary text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists activity_logs_created_idx on public.activity_logs(created_at desc);

-- 14. FUNÇÕES AUXILIARES DE SEGURANÇA E GATILHO DE NOVO USUÁRIO
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  total_profiles integer;
  assigned_role text;
begin
  select count(*) into total_profiles from public.profiles;
  if total_profiles = 0 then
    assigned_role := 'admin';
  else
    assigned_role := 'member';
  end if;

  insert into public.profiles (id, full_name, email, role_id, active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1), 'Usuário'),
    new.email,
    assigned_role,
    true
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.active = true
      and p.role_id in ('admin', 'leader', 'scheduler')
  );
$$;

create or replace function public.has_permission(perm_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    left join public.role_permissions rp
      on rp.role_id = p.role_id and rp.permission_key = perm_key
    where p.id = auth.uid()
      and p.active = true
      and (p.role_id = 'admin' or coalesce(rp.allowed, false) = true)
  );
$$;

-- 15. ATIVAÇÃO DE ROW LEVEL SECURITY (RLS) EM TODAS AS TABELAS
alter table public.roles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.profiles enable row level security;
alter table public.worship_groups enable row level security;
alter table public.functions enable row level security;
alter table public.group_function_requirements enable row level security;
alter table public.members enable row level security;
alter table public.group_members enable row level security;
alter table public.member_functions enable row level security;
alter table public.hymns enable row level security;
alter table public.service_recurrence_rules enable row level security;
alter table public.calendar_exceptions enable row level security;
alter table public.services enable row level security;
alter table public.service_assignments enable row level security;
alter table public.service_hymns enable row level security;
alter table public.member_unavailabilities enable row level security;
alter table public.substitutions enable row level security;
alter table public.service_cancellations enable row level security;
alter table public.system_settings enable row level security;
alter table public.activity_logs enable row level security;

-- POLÍTICAS DE LEITURA PARA ÁREA PÚBLICA / MEMBROS (APENAS ESCALAS PUBLICADAS OU CANCELADAS)
drop policy if exists "public_read_groups" on public.worship_groups;
create policy "public_read_groups" on public.worship_groups
  for select using (active = true or public.is_active_staff());

drop policy if exists "public_read_functions" on public.functions;
create policy "public_read_functions" on public.functions
  for select using (active = true or public.is_active_staff());

drop policy if exists "public_read_members_in_published" on public.members;
create policy "public_read_members_in_published" on public.members
  for select using (
    public.is_active_staff()
    or exists (
      select 1
      from public.service_assignments sa
      join public.services s on s.id = sa.service_id
      where (sa.member_id = members.id or sa.substituted_member_id = members.id)
        and s.status in ('published', 'cancelled')
    )
    or exists (
      select 1
      from public.substitutions sub
      join public.services s on s.id = sub.service_id
      where (sub.absent_member_id = members.id or sub.substitute_member_id = members.id)
        and s.status in ('published', 'cancelled')
    )
  );

drop policy if exists "public_read_published_services" on public.services;
create policy "public_read_published_services" on public.services
  for select using (
    status in ('published', 'cancelled')
    or public.is_active_staff()
  );

drop policy if exists "public_read_published_assignments" on public.service_assignments;
create policy "public_read_published_assignments" on public.service_assignments
  for select using (
    public.is_active_staff()
    or exists (
      select 1 from public.services s
      where s.id = service_assignments.service_id
        and s.status in ('published', 'cancelled')
    )
  );

drop policy if exists "public_read_published_hymns" on public.service_hymns;
create policy "public_read_published_hymns" on public.service_hymns
  for select using (
    public.is_active_staff()
    or exists (
      select 1 from public.services s
      where s.id = service_hymns.service_id
        and s.status in ('published', 'cancelled')
    )
  );

drop policy if exists "public_read_published_substitutions" on public.substitutions;
create policy "public_read_published_substitutions" on public.substitutions
  for select using (
    public.is_active_staff()
    or exists (
      select 1 from public.services s
      where s.id = substitutions.service_id
        and s.status in ('published', 'cancelled')
    )
  );

drop policy if exists "public_read_published_cancellations" on public.service_cancellations;
create policy "public_read_published_cancellations" on public.service_cancellations
  for select using (
    public.is_active_staff()
    or exists (
      select 1 from public.services s
      where s.id = service_cancellations.service_id
        and s.status in ('published', 'cancelled')
    )
  );

-- POLÍTICAS DE PERFIS E EQUIPES ADMINISTRATIVAS
drop policy if exists "profile_read_own_or_staff" on public.profiles;
create policy "profile_read_own_or_staff" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_active_staff());

drop policy if exists "admin_manage_profiles" on public.profiles;
create policy "admin_manage_profiles" on public.profiles
  for all to authenticated using (public.has_permission('manage_users')) with check (public.has_permission('manage_users'));

drop policy if exists "staff_read_roles" on public.roles;
create policy "staff_read_roles" on public.roles
  for select to authenticated using (true);

drop policy if exists "admin_manage_roles" on public.roles;
create policy "admin_manage_roles" on public.roles
  for all to authenticated using (public.has_permission('manage_users')) with check (public.has_permission('manage_users'));

drop policy if exists "staff_read_role_permissions" on public.role_permissions;
create policy "staff_read_role_permissions" on public.role_permissions
  for select to authenticated using (true);

drop policy if exists "admin_manage_role_permissions" on public.role_permissions;
create policy "admin_manage_role_permissions" on public.role_permissions
  for all to authenticated using (public.has_permission('manage_users')) with check (public.has_permission('manage_users'));

drop policy if exists "staff_manage_groups" on public.worship_groups;
create policy "staff_manage_groups" on public.worship_groups
  for all to authenticated using (public.has_permission('manage_groups')) with check (public.has_permission('manage_groups'));

drop policy if exists "staff_manage_functions" on public.functions;
create policy "staff_manage_functions" on public.functions
  for all to authenticated using (public.has_permission('manage_functions')) with check (public.has_permission('manage_functions'));

drop policy if exists "staff_read_group_reqs" on public.group_function_requirements;
create policy "staff_read_group_reqs" on public.group_function_requirements
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_group_reqs" on public.group_function_requirements;
create policy "staff_manage_group_reqs" on public.group_function_requirements
  for all to authenticated using (public.has_permission('manage_groups')) with check (public.has_permission('manage_groups'));

drop policy if exists "staff_manage_members" on public.members;
create policy "staff_manage_members" on public.members
  for all to authenticated using (public.has_permission('manage_members')) with check (public.has_permission('manage_members'));

drop policy if exists "staff_read_group_members" on public.group_members;
create policy "staff_read_group_members" on public.group_members
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_group_members" on public.group_members;
create policy "staff_manage_group_members" on public.group_members
  for all to authenticated using (public.has_permission('manage_members')) with check (public.has_permission('manage_members'));

drop policy if exists "staff_read_member_functions" on public.member_functions;
create policy "staff_read_member_functions" on public.member_functions
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_member_functions" on public.member_functions;
create policy "staff_manage_member_functions" on public.member_functions
  for all to authenticated using (public.has_permission('manage_members')) with check (public.has_permission('manage_members'));

drop policy if exists "staff_read_hymns" on public.hymns;
create policy "staff_read_hymns" on public.hymns
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_hymns" on public.hymns;
create policy "staff_manage_hymns" on public.hymns
  for all to authenticated using (public.has_permission('manage_hymns')) with check (public.has_permission('manage_hymns'));

drop policy if exists "staff_read_recurrence" on public.service_recurrence_rules;
create policy "staff_read_recurrence" on public.service_recurrence_rules
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_recurrence" on public.service_recurrence_rules;
create policy "staff_manage_recurrence" on public.service_recurrence_rules
  for all to authenticated using (public.has_permission('manage_schedules')) with check (public.has_permission('manage_schedules'));

drop policy if exists "staff_read_exceptions" on public.calendar_exceptions;
create policy "staff_read_exceptions" on public.calendar_exceptions
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_exceptions" on public.calendar_exceptions;
create policy "staff_manage_exceptions" on public.calendar_exceptions
  for all to authenticated using (public.has_permission('manage_schedules')) with check (public.has_permission('manage_schedules'));

drop policy if exists "staff_manage_services" on public.services;
create policy "staff_manage_services" on public.services
  for all to authenticated using (public.has_permission('manage_schedules')) with check (public.has_permission('manage_schedules'));

drop policy if exists "staff_manage_assignments" on public.service_assignments;
create policy "staff_manage_assignments" on public.service_assignments
  for all to authenticated using (public.has_permission('manage_schedules')) with check (public.has_permission('manage_schedules'));

drop policy if exists "staff_manage_service_hymns" on public.service_hymns;
create policy "staff_manage_service_hymns" on public.service_hymns
  for all to authenticated using (public.has_permission('manage_schedules')) with check (public.has_permission('manage_schedules'));

drop policy if exists "staff_read_unavailabilities" on public.member_unavailabilities;
create policy "staff_read_unavailabilities" on public.member_unavailabilities
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_unavailabilities" on public.member_unavailabilities;
create policy "staff_manage_unavailabilities" on public.member_unavailabilities
  for all to authenticated using (public.has_permission('manage_members')) with check (public.has_permission('manage_members'));

drop policy if exists "staff_manage_substitutions" on public.substitutions;
create policy "staff_manage_substitutions" on public.substitutions
  for all to authenticated using (public.has_permission('manage_substitutions')) with check (public.has_permission('manage_substitutions'));

drop policy if exists "staff_manage_cancellations" on public.service_cancellations;
create policy "staff_manage_cancellations" on public.service_cancellations
  for all to authenticated using (public.has_permission('manage_cancellations')) with check (public.has_permission('manage_cancellations'));

drop policy if exists "staff_read_settings" on public.system_settings;
create policy "staff_read_settings" on public.system_settings
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_manage_settings" on public.system_settings;
create policy "staff_manage_settings" on public.system_settings
  for all to authenticated using (public.has_permission('manage_settings')) with check (public.has_permission('manage_settings'));

drop policy if exists "staff_read_logs" on public.activity_logs;
create policy "staff_read_logs" on public.activity_logs
  for select to authenticated using (public.is_active_staff());

drop policy if exists "staff_insert_logs" on public.activity_logs;
create policy "staff_insert_logs" on public.activity_logs
  for insert to authenticated with check (public.is_active_staff());

-- 16. DADOS ESTRUTURAIS INICIAIS (EDITÁVEIS PELO ADMINISTRADOR)
insert into public.roles (id, name, description, is_system) values
  ('admin', 'Administrador', 'Acesso total a todas as configurações, usuários, escalas e histórico.', true),
  ('leader', 'Líder de louvor', 'Gerencia grupos, integrantes, hinos, escalas, substituições e cancelamentos.', true),
  ('scheduler', 'Responsável por escalas', 'Cria, gera, edita e publica escalas e registra substituições.', true),
  ('member', 'Membro', 'Acesso apenas para consulta de escalas publicadas.', true)
on conflict (id) do nothing;

insert into public.role_permissions (role_id, permission_key, allowed) values
  ('leader', 'manage_groups', true),
  ('leader', 'manage_members', true),
  ('leader', 'manage_functions', true),
  ('leader', 'manage_hymns', true),
  ('leader', 'manage_schedules', true),
  ('leader', 'publish_schedules', true),
  ('leader', 'manage_substitutions', true),
  ('leader', 'manage_cancellations', true),
  ('leader', 'manage_settings', false),
  ('leader', 'manage_users', false),
  ('scheduler', 'manage_groups', false),
  ('scheduler', 'manage_members', true),
  ('scheduler', 'manage_functions', false),
  ('scheduler', 'manage_hymns', true),
  ('scheduler', 'manage_schedules', true),
  ('scheduler', 'publish_schedules', true),
  ('scheduler', 'manage_substitutions', true),
  ('scheduler', 'manage_cancellations', false),
  ('scheduler', 'manage_settings', false),
  ('scheduler', 'manage_users', false)
on conflict (role_id, permission_key) do nothing;

insert into public.worship_groups (name, description, active) values
  ('Grupo 1', 'Equipe inicial de louvor 1 (editável)', true),
  ('Grupo 2', 'Equipe inicial de louvor 2 (editável)', true)
on conflict (name) do nothing;

insert into public.functions (name, category, active) values
  ('Vocalista', 'Voz', true),
  ('Segunda voz', 'Voz', true),
  ('Backing vocal', 'Voz', true),
  ('Violão', 'Cordas', true),
  ('Guitarra', 'Cordas', true),
  ('Baixo', 'Cordas', true),
  ('Teclado', 'Teclas', true),
  ('Bateria', 'Percussão', true),
  ('Cajón', 'Percussão', true),
  ('Percussão', 'Percussão', true),
  ('Violino', 'Cordas', true)
on conflict (name) do nothing;

insert into public.system_settings (key, value, description) values
  ('default_hymn_count', '2'::jsonb, 'Quantidade padrão de hinos por culto'),
  ('suggested_days', '[0, 3, 6]'::jsonb, 'Dias sugeridos inicialmente (0=Domingo, 3=Quarta, 6=Sábado)'),
  ('who_can_register_substitutions', '["admin", "leader", "scheduler"]'::jsonb, 'Perfis autorizados a registrar substituições'),
  ('allow_cross_group_loan', 'true'::jsonb, 'Permitir empréstimo de integrantes entre grupos'),
  ('prevent_time_conflicts', 'true'::jsonb, 'Bloquear escalação dupla no mesmo dia e horário')
on conflict (key) do nothing;
