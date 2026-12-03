-- Cifra App v3 — migração aditiva (não apaga nem altera dados existentes). Pode ser executada de novo.

-- 1. Movimentos confirmados: o saldo só muda com eles.
create table if not exists public.confirmacoes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('entrada','saida')),
  origem_id uuid not null,
  data date not null default current_date,
  valor numeric(12,2) not null check (valor > 0),
  criado_em timestamptz not null default now(),
  unique (user_id, origem_id, data)
);
grant select, insert, update, delete on public.confirmacoes to authenticated;
grant all on public.confirmacoes to service_role;
alter table public.confirmacoes enable row level security;
drop policy if exists "confirmacoes_dono" on public.confirmacoes;
create policy "confirmacoes_dono" on public.confirmacoes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index if not exists confirmacoes_user_idx on public.confirmacoes(user_id, data);

-- 2. Saldo total dos investimentos (editável na tela inicial).
alter table public.perfis add column if not exists investimentos numeric(14,2) not null default 0;
