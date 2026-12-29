// @vitest-environment node
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, describe, expect, test } from 'vitest'

const migraciones = import.meta.glob<string>('../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// Lo mínimo de Supabase que usan las migraciones: roles, usuarios y almacén.
const SUPABASE = `
  create role anon;
  create role authenticated;
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable
    as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (
    id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable
    as $$ select (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
  grant usage on schema auth, storage, public to anon, authenticated;
  grant all on storage.objects to anon, authenticated;
`

const ANA = '00000000-0000-0000-0000-00000000000a'
const LUIS = '00000000-0000-0000-0000-00000000000b'

const db = new PGlite()

async function como(usuario: string | null, sql: string) {
  await db.exec(`
    set request.jwt.claim.sub = '${usuario ?? ''}';
    set role ${usuario ? 'authenticated' : 'anon'};
  `)
  try {
    return await db.query(sql)
  } finally {
    await db.exec('reset role')
  }
}

beforeAll(async () => {
  await db.exec(SUPABASE)
  for (const ruta of Object.keys(migraciones).sort()) await db.exec(migraciones[ruta])
  await db.exec(`insert into auth.users values ('${ANA}'), ('${LUIS}')`)
}, 30_000)

beforeEach(async () => {
  await db.exec('delete from public.prendas; delete from storage.objects')
  await como(ANA, "insert into prendas (talla, modelo, color) values ('M', 'Levis 501', 'azul')")
  await como(ANA, `insert into storage.objects values ('fotos', '${ANA}/1.jpg')`)
})

describe.each([
  ['prendas', "update prendas set talla = 'L'", 'delete from prendas'],
  [
    'storage.objects',
    `update storage.objects set name = '${LUIS}/1.jpg'`,
    'delete from storage.objects',
  ],
])('%s', (tabla, cambiar, borrar) => {
  test('su dueño la ve', async () => {
    expect((await como(ANA, `select * from ${tabla}`)).rows).toHaveLength(1)
  })

  test('otro usuario no la ve, ni la cambia, ni la borra', async () => {
    expect((await como(LUIS, `select * from ${tabla}`)).rows).toHaveLength(0)
    expect((await como(LUIS, cambiar)).affectedRows).toBe(0)
    expect((await como(LUIS, borrar)).affectedRows).toBe(0)
    expect((await como(ANA, `select * from ${tabla}`)).rows).toHaveLength(1)
  })
})

test('sin sesión no se ve ninguna prenda ni foto', async () => {
  await expect(como(null, 'select * from prendas')).rejects.toThrow('permission denied')
  expect((await como(null, 'select * from storage.objects')).rows).toHaveLength(0)
})

test('nadie puede guardar una prenda ni una foto a nombre de otro', async () => {
  await expect(
    como(LUIS, `insert into prendas (user_id, talla, foto) values ('${ANA}', 'M', 'x.jpg')`),
  ).rejects.toThrow('row-level security')
  await expect(como(ANA, `update prendas set user_id = '${LUIS}'`)).rejects.toThrow(
    'row-level security',
  )
  await expect(
    como(LUIS, `insert into storage.objects values ('fotos', '${ANA}/2.jpg')`),
  ).rejects.toThrow('row-level security')
})

test('el almacén de fotos es privado', async () => {
  expect((await db.query('select public from storage.buckets')).rows).toEqual([{ public: false }])
})

test.each([
  ['sin talla', "insert into prendas (foto) values ('x.jpg')"],
  ['con la talla en blanco', "insert into prendas (talla, foto) values (' ', 'x.jpg')"],
  ['sin foto ni color', "insert into prendas (talla, modelo) values ('M', 'Levis 501')"],
])('rechaza una prenda %s', async (_caso, sql) => {
  await expect(como(ANA, sql)).rejects.toThrow('violates')
})
