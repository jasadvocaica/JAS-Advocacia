alter table public.profiles
  add column if not exists painel_operacional text null;

alter table public.profiles
  drop constraint if exists profiles_painel_operacional_check;

alter table public.profiles
  add constraint profiles_painel_operacional_check
  check (painel_operacional is null or painel_operacional in ('comercial', 'suporte', 'producao'));

comment on column public.profiles.painel_operacional is
  'Define explicitamente a experiência operacional inicial: comercial, suporte ou producao. Nulo usa o painel geral.';

update public.profiles
set painel_operacional = 'comercial',
    atualizado_em = now()
where lower(email) = 'juridico@julianaaraujoaadvocacia.com'
  and ativo = true
  and tipo_portal = 'interno'
  and painel_operacional is distinct from 'comercial';
