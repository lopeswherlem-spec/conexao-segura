-- Conexão Segura · esquema do banco (Supabase / Postgres)
-- Rode este arquivo no SQL Editor do Supabase uma única vez.

create table if not exists public.companies (
  id uuid primary key,
  name text not null,
  cnpj text,
  cnae text,
  rat numeric,
  created_by uuid references auth.users(id) default auth.uid(),
  created_at timestamptz default now()
);

create table if not exists public.memberships (
  company_id uuid references public.companies(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  role text not null default 'admin' check (role in ('admin', 'gestor', 'tecnico', 'leitura')),
  created_at timestamptz default now(),
  primary key (company_id, user_id)
);

-- Todos os cadastros (colaboradores, efetivo, DDS, EPI...) ficam aqui, separados por empresa.
create table if not exists public.records (
  id text primary key,
  company_id uuid not null references public.companies(id) on delete cascade,
  collection text not null,
  data jsonb not null,
  updated_at timestamptz default now()
);
create index if not exists records_company_collection on public.records (company_id, collection);

create or replace function public.is_member(cid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from memberships where company_id = cid and user_id = auth.uid())
$$;

create or replace function public.can_write(cid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from memberships where company_id = cid and user_id = auth.uid() and role <> 'leitura')
$$;

-- Cria a empresa e torna quem criou administrador dela.
create or replace function public.create_company(p_id uuid, p_name text, p_cnpj text, p_cnae text, p_rat numeric)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into companies (id, name, cnpj, cnae, rat, created_by) values (p_id, p_name, p_cnpj, p_cnae, p_rat, auth.uid());
  insert into memberships (company_id, user_id, role) values (p_id, auth.uid(), 'admin');
end $$;

alter table public.companies enable row level security;
alter table public.memberships enable row level security;
alter table public.records enable row level security;

drop policy if exists companies_select on public.companies;
create policy companies_select on public.companies for select using (public.is_member(id));
drop policy if exists companies_update on public.companies;
create policy companies_update on public.companies for update using (
  exists (select 1 from public.memberships m where m.company_id = id and m.user_id = auth.uid() and m.role = 'admin')
);

drop policy if exists memberships_select on public.memberships;
create policy memberships_select on public.memberships for select using (user_id = auth.uid() or public.is_member(company_id));

drop policy if exists records_select on public.records;
create policy records_select on public.records for select using (public.is_member(company_id));
drop policy if exists records_insert on public.records;
create policy records_insert on public.records for insert with check (public.can_write(company_id));
drop policy if exists records_update on public.records;
create policy records_update on public.records for update using (public.can_write(company_id)) with check (public.can_write(company_id));
drop policy if exists records_delete on public.records;
create policy records_delete on public.records for delete using (public.can_write(company_id));
