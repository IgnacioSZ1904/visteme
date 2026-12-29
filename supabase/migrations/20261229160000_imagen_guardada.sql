-- La app vuelve a guardar la imagen de cada prenda, con o sin fondo. Análisis de la T7.
-- Archivo en el almacén: <user_id>/<archivo>. Sin valor, se enseña la de foto_url.
alter table public.prendas
  add column imagen text check (imagen like user_id::text || '/%' and char_length(imagen) <= 200);

-- El almacén puede existir de antes o haberse borrado desde el panel.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/webp'])
on conflict (id) do update
  set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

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
