-- Prendas: los mismos campos que src/prenda.ts.
create table public.prendas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  creada timestamptz not null default now(),
  talla text not null check (trim(talla) <> ''),
  foto text,
  modelo text,
  color text,
  tipo text,
  color_secundario text,
  temporadas text[],
  estilos text[],
  constraint foto_o_modelo_y_color check (
    foto is not null or (modelo is not null and color is not null)
  )
);

create index prendas_user_id on public.prendas (user_id);

alter table public.prendas enable row level security;

revoke all on public.prendas from anon, authenticated;
grant select, insert, update, delete on public.prendas to authenticated;

create policy "Cada usuario gestiona sus prendas" on public.prendas
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Fotos: almacén privado. Cada usuario tiene una carpeta con su id: <user_id>/<archivo>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

create policy "Cada usuario gestiona sus fotos" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  )
  with check (
    bucket_id = 'fotos'
    and (storage.foldername(name))[1] = (select auth.uid()::text)
  );
