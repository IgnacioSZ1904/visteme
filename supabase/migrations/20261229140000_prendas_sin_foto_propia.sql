-- La foto deja de ser del usuario: se guarda solo el enlace a una de internet.

-- Las prendas con foto propia eran de prueba. Decidido en el análisis de la T8.
delete from public.prendas where foto is not null;

alter table public.prendas drop constraint foto_o_modelo_y_color;
alter table public.prendas drop column foto;

alter table public.prendas
  alter column color set not null,
  add column marca text check (char_length(marca) <= 80),
  add column detalle text check (char_length(detalle) <= 200),
  add column foto_url text check (foto_url like 'https://%' and char_length(foto_url) <= 2000),
  add constraint modelo_corto check (char_length(modelo) <= 80),
  add constraint modelo_o_tipo check (modelo is not null or tipo is not null);

-- Nadie puede ver ni subir fotos ya. El almacén se borra desde el panel de Supabase.
drop policy "Cada usuario gestiona sus fotos" on storage.objects;
