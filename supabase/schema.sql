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

-- =====================================================================
-- Assinaturas, teste grátis, convites e painel do dono do sistema
-- (seguro rodar de novo: tudo usa "if not exists" / "or replace")
-- =====================================================================

-- Quem administra o Conexão Segura (você). Depois de criar sua conta no app, rode:
--   insert into public.platform_admins (user_id) select id from auth.users where email = 'SEU-EMAIL';
create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

-- Assinatura de cada conta (dono = quem criou as empresas)
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'profissional' check (plan in ('essencial', 'profissional', 'empresarial', 'consultoria')),
  status text not null default 'trial' check (status in ('trial', 'ativa', 'cancelada')),
  trial_ends date not null default (current_date + 7),
  paid_until date,
  extra_units int not null default 0,
  extra_companies int not null default 0,
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Convites de usuários para uma empresa
create table if not exists public.invites (
  company_id uuid references public.companies(id) on delete cascade,
  email text not null,
  role text not null default 'tecnico' check (role in ('admin', 'gestor', 'tecnico', 'leitura')),
  created_at timestamptz default now(),
  primary key (company_id, email)
);

create or replace function public.is_platform_admin() returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid())
$$;

-- Assinatura em dia? (teste dentro do prazo ou paga até a data + 5 dias de tolerância)
create or replace function public.sub_ok(owner uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select coalesce((
    select (s.status = 'trial' and s.trial_ends >= current_date)
        or (s.status = 'ativa' and (s.paid_until is null or s.paid_until + 5 >= current_date))
    from subscriptions s where s.user_id = owner
  ), true)
$$;

create or replace function public.company_owner(cid uuid) returns uuid
language sql security definer stable set search_path = public as $$
  select created_by from companies where id = cid
$$;

-- Gravar só com assinatura em dia. Ler continua liberado (modo consulta).
create or replace function public.can_write(cid uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from memberships where company_id = cid and user_id = auth.uid() and role <> 'leitura')
     and public.sub_ok(public.company_owner(cid))
$$;

-- Limites por plano
create or replace function public.plan_limit(p text, what text) returns int
language sql immutable as $$
  select case what
    when 'companies' then case p when 'consultoria' then 10 else 1 end
    when 'units' then case p when 'essencial' then 1 when 'profissional' then 3 when 'empresarial' then 10 else 10 end
    when 'employees' then case p when 'essencial' then 50 when 'profissional' then 200 when 'empresarial' then 500 else 1000 end
    when 'users' then case p when 'essencial' then 2 when 'profissional' then 5 else 1000 end
  end
$$;

-- Assinatura da empresa aberta no app (para membros verem o status do dono)
create or replace function public.company_subscription(cid uuid)
returns table (plan text, status text, trial_ends date, paid_until date, extra_units int, extra_companies int, ok boolean, owner_companies int, is_owner boolean)
language sql security definer stable set search_path = public as $$
  select s.plan, s.status, s.trial_ends, s.paid_until, s.extra_units, s.extra_companies, public.sub_ok(c.created_by),
         (select count(*)::int from companies c2 where c2.created_by = c.created_by), c.created_by = auth.uid()
  from companies c left join subscriptions s on s.user_id = c.created_by
  where c.id = cid and public.is_member(cid)
$$;

-- Criar empresa: começa o teste grátis na primeira e respeita o limite de empresas do plano
create or replace function public.create_company(p_id uuid, p_name text, p_cnpj text, p_cnae text, p_rat numeric)
returns void language plpgsql security definer set search_path = public as $$
declare s subscriptions; n int;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  insert into subscriptions (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  select * into s from subscriptions where user_id = auth.uid();
  select count(*) into n from companies where created_by = auth.uid();
  if n >= public.plan_limit(s.plan, 'companies') + s.extra_companies then
    raise exception 'Limite de empresas do plano atingido. Fale conosco para ampliar.';
  end if;
  insert into companies (id, name, cnpj, cnae, rat, created_by) values (p_id, p_name, p_cnpj, p_cnae, p_rat, auth.uid());
  insert into memberships (company_id, user_id, role) values (p_id, auth.uid(), 'admin');
end $$;

-- Convidar usuário (admin da empresa), respeitando o limite de usuários
create or replace function public.invite_user(cid uuid, p_email text, p_role text)
returns void language plpgsql security definer set search_path = public as $$
declare s subscriptions; n int;
begin
  if not exists (select 1 from memberships where company_id = cid and user_id = auth.uid() and role = 'admin') then
    raise exception 'Somente administradores podem convidar.';
  end if;
  select * into s from subscriptions where user_id = public.company_owner(cid);
  select (select count(*) from memberships where company_id = cid) + (select count(*) from invites where company_id = cid) into n;
  if n >= public.plan_limit(coalesce(s.plan, 'profissional'), 'users') then
    raise exception 'Limite de usuários do plano atingido.';
  end if;
  insert into invites (company_id, email, role) values (cid, lower(trim(p_email)), p_role)
  on conflict (company_id, email) do update set role = excluded.role;
end $$;

-- Ao entrar, o usuário aceita os convites feitos para o e-mail dele
create or replace function public.accept_invites() returns int
language plpgsql security definer set search_path = public as $$
declare e text; n int;
begin
  select lower(email) into e from auth.users where id = auth.uid();
  insert into memberships (company_id, user_id, role)
    select company_id, auth.uid(), role from invites where email = e
  on conflict (company_id, user_id) do nothing;
  get diagnostics n = row_count;
  delete from invites where email = e;
  return n;
end $$;

-- Lista os usuários e convites de uma empresa (para o admin)
create or replace function public.company_users(cid uuid)
returns table (email text, role text, pending boolean)
language sql security definer stable set search_path = public as $$
  select u.email::text, m.role, false from memberships m join auth.users u on u.id = m.user_id where m.company_id = cid and public.is_member(cid)
  union all
  select i.email, i.role, true from invites i where i.company_id = cid and public.is_member(cid)
$$;

create or replace function public.remove_user(cid uuid, p_email text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from memberships where company_id = cid and user_id = auth.uid() and role = 'admin') then
    raise exception 'Somente administradores podem remover.';
  end if;
  delete from invites where company_id = cid and email = lower(p_email);
  delete from memberships where company_id = cid and user_id = (select id from auth.users where lower(email) = lower(p_email)) and user_id <> auth.uid();
end $$;

-- Painel do dono do sistema
drop function if exists public.admin_accounts();
create or replace function public.admin_accounts()
returns table (user_id uuid, email text, plan text, status text, trial_ends date, paid_until date, extra_units int, extra_companies int, notes text, created_at timestamptz, companies int, units int, employees int, ok boolean, last_sign_in timestamptz)
language plpgsql security definer stable set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'acesso negado'; end if;
  return query
  select s.user_id, u.email::text, s.plan, s.status, s.trial_ends, s.paid_until, s.extra_units, s.extra_companies, s.notes, s.created_at,
         (select count(*)::int from companies c where c.created_by = s.user_id),
         (select count(*)::int from records r join companies c on c.id = r.company_id where c.created_by = s.user_id and r.collection = 'units'),
         (select count(*)::int from records r join companies c on c.id = r.company_id where c.created_by = s.user_id and r.collection = 'employees' and coalesce(r.data->>'status', '') <> 'desligado'),
         public.sub_ok(s.user_id),
         u.last_sign_in_at
  from subscriptions s join auth.users u on u.id = s.user_id
  order by s.created_at desc;
end $$;

create or replace function public.admin_set_subscription(p_user uuid, p_plan text, p_status text, p_trial_ends date, p_paid_until date, p_extra_units int, p_extra_companies int, p_notes text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_platform_admin() then raise exception 'acesso negado'; end if;
  update subscriptions set plan = p_plan, status = p_status, trial_ends = p_trial_ends, paid_until = p_paid_until,
    extra_units = p_extra_units, extra_companies = p_extra_companies, notes = p_notes, updated_at = now()
  where user_id = p_user;
end $$;

alter table public.platform_admins enable row level security;
alter table public.subscriptions enable row level security;
alter table public.invites enable row level security;

drop policy if exists subscriptions_select on public.subscriptions;
create policy subscriptions_select on public.subscriptions for select using (user_id = auth.uid() or public.is_platform_admin());
drop policy if exists platform_admins_select on public.platform_admins;
create policy platform_admins_select on public.platform_admins for select using (user_id = auth.uid());
-- invites e escrita em subscriptions: só pelas funções acima (sem políticas de escrita direta)

-- Empresas antigas (criadas antes deste bloco) ganham uma assinatura em teste
insert into public.subscriptions (user_id)
  select distinct created_by from public.companies where created_by is not null
on conflict (user_id) do nothing;

-- ---------------------------------------------------------------- Cobrança automática (Asaas)
alter table public.subscriptions add column if not exists asaas_customer_id text;
alter table public.subscriptions add column if not exists asaas_subscription_id text;
alter table public.subscriptions add column if not exists pending_plan text;
create index if not exists subscriptions_asaas_sub on public.subscriptions (asaas_subscription_id);

-- Histórico dos avisos do Asaas (só o dono da plataforma lê; quem grava é a função do webhook)
create table if not exists public.billing_events (
  id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  event text not null,
  payment_id text,
  value numeric,
  due_date date,
  billing_type text,
  created_at timestamptz default now()
);
alter table public.billing_events enable row level security;
drop policy if exists billing_events_admin on public.billing_events;
create policy billing_events_admin on public.billing_events for select using (public.is_platform_admin());

