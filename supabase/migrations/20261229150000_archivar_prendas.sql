-- Una prenda archivada no sale en el armario, pero se puede recuperar.
alter table public.prendas add column archivada boolean not null default false;
