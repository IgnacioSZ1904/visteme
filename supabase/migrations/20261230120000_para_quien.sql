-- Para quién es la prenda, para buscar mejor su foto. Sin valor en las ya guardadas.
alter table public.prendas
  add column para text check (para in ('hombre', 'mujer', 'niño', 'niña'));
