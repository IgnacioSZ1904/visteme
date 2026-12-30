-- Qué día se puso cada prenda, una vez por día. Análisis de la T14.
-- Se borra con la prenda, y por tanto también con la cuenta.
create table public.usos (
  prenda uuid not null references public.prendas on delete cascade,
  dia date not null,
  primary key (prenda, dia)
);

alter table public.usos enable row level security;

revoke all on public.usos from anon, authenticated;
grant select, insert, delete on public.usos to authenticated;

-- De quién es un uso lo dice su prenda.
create policy "Cada usuario gestiona los usos de sus prendas" on public.usos
  for all to authenticated
  using (prenda in (select id from public.prendas where user_id = (select auth.uid())))
  with check (prenda in (select id from public.prendas where user_id = (select auth.uid())));
