-- Cómo le queda cada prenda y sus tallas. Análisis de la T9.
alter table public.prendas
  add column valoracion smallint check (valoracion between 1 and 5),
  add column nota text check (char_length(nota) <= 200);

-- Un perfil por persona, con todo opcional. Se borra con su cuenta.
create table public.perfiles (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  altura smallint check (altura between 100 and 230),
  talla_arriba text check (char_length(talla_arriba) <= 20),
  talla_abajo text check (char_length(talla_abajo) <= 20),
  talla_calzado text check (char_length(talla_calzado) <= 20),
  ajuste text check (ajuste in ('ajustada', 'normal', 'ancha'))
);

alter table public.perfiles enable row level security;

revoke all on public.perfiles from anon, authenticated;
grant select, insert, update, delete on public.perfiles to authenticated;

create policy "Cada usuario gestiona su perfil" on public.perfiles
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
