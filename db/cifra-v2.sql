-- Cifra App v2 — migração aditiva (não apaga nem altera dados existentes).
-- Execute uma vez no editor SQL do seu banco. Pode ser executada de novo sem problema.

-- 1. Perfil do usuário
create table if not exists public.perfis (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  apelido text not null,
  data_nascimento date not null,
  idioma text not null default 'pt' check (idioma in ('pt','en','es')),
  gastos_mensais jsonb,
  categorias_iniciadas boolean not null default false,
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.perfis to authenticated;
grant all on public.perfis to service_role;
alter table public.perfis enable row level security;
drop policy if exists "perfis_dono" on public.perfis;
create policy "perfis_dono" on public.perfis for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create or replace function public.perfis_checa_idade() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.data_nascimento > (current_date - interval '18 years')::date then
    raise exception 'menor_de_idade';
  end if;
  return new;
end $$;
drop trigger if exists perfis_checa_idade on public.perfis;
create trigger perfis_checa_idade before insert or update of data_nascimento on public.perfis
  for each row execute function public.perfis_checa_idade();

-- 2. Tópicos de compromissos
create table if not exists public.topicos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.topicos to authenticated;
grant all on public.topicos to service_role;
alter table public.topicos enable row level security;
drop policy if exists "topicos_dono" on public.topicos;
create policy "topicos_dono" on public.topicos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index if not exists topicos_user_idx on public.topicos(user_id);

alter table public.compromissos add column if not exists topico_id uuid references public.topicos(id) on delete set null;

-- Compromissos existentes vão para o tópico "Geral" de cada usuário.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='compromissos' and column_name='user_id') then
    insert into public.topicos (user_id, nome)
      select distinct c.user_id, 'Geral' from public.compromissos c
      where c.topico_id is null and c.user_id is not null
        and not exists (select 1 from public.topicos t where t.user_id = c.user_id and t.nome = 'Geral');
    update public.compromissos c set topico_id = t.id from public.topicos t
      where c.topico_id is null and t.user_id = c.user_id and t.nome = 'Geral';
  end if;
end $$;

-- 3. Categorias
create table if not exists public.categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text,
  chave text,
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.categorias to authenticated;
grant all on public.categorias to service_role;
alter table public.categorias enable row level security;
drop policy if exists "categorias_dono" on public.categorias;
create policy "categorias_dono" on public.categorias for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- 4. Gastos diários
create table if not exists public.gastos_diarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  valor numeric(12,2) not null check (valor > 0),
  data date not null default current_date,
  categoria_id uuid references public.categorias(id) on delete set null,
  descricao text,
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.gastos_diarios to authenticated;
grant all on public.gastos_diarios to service_role;
alter table public.gastos_diarios enable row level security;
drop policy if exists "gastos_dono" on public.gastos_diarios;
create policy "gastos_dono" on public.gastos_diarios for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index if not exists gastos_user_data_idx on public.gastos_diarios(user_id, data);

-- 5. Pagamentos avulsos
create table if not exists public.avulsos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  descricao text not null,
  valor numeric(12,2) not null check (valor > 0),
  data date not null default current_date,
  categoria_id uuid references public.categorias(id) on delete set null,
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.avulsos to authenticated;
grant all on public.avulsos to service_role;
alter table public.avulsos enable row level security;
drop policy if exists "avulsos_dono" on public.avulsos;
create policy "avulsos_dono" on public.avulsos for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index if not exists avulsos_user_data_idx on public.avulsos(user_id, data);

-- 6. Reservas
create table if not exists public.reservas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nome text not null,
  meta numeric(12,2) not null default 0 check (meta >= 0),
  guardado numeric(12,2) not null default 0,
  sugestao_mensal numeric(12,2),
  criado_em timestamptz not null default now()
);
grant select, insert, update, delete on public.reservas to authenticated;
grant all on public.reservas to service_role;
alter table public.reservas enable row level security;
drop policy if exists "reservas_dono" on public.reservas;
create policy "reservas_dono" on public.reservas for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
