-- Tokens que gasta cada petición al LLM. Solo escribe el servidor, con la clave secreta.
create table public.uso_llm (
  id bigint generated always as identity primary key,
  creada timestamptz not null default now(),
  user_id uuid references auth.users on delete set null,
  modelo text not null,
  tokens integer not null check (tokens >= 0)
);

create index uso_llm_creada on public.uso_llm (creada);

alter table public.uso_llm enable row level security;

revoke all on public.uso_llm from anon, authenticated;
grant select, insert on public.uso_llm to service_role;
