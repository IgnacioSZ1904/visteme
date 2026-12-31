// @vitest-environment node
import { PGlite } from '@electric-sql/pglite'
import { beforeAll, beforeEach, expect, test } from 'vitest'

const migraciones = import.meta.glob<string>('../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
})

// Lo mínimo de Supabase que usan las migraciones: roles, usuarios y almacén.
const SUPABASE = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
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
  grant usage on schema auth, storage, public to anon, authenticated, service_role;
  grant all on storage.objects to anon, authenticated;
`

const ANA = '00000000-0000-0000-0000-00000000000a'
const LUIS = '00000000-0000-0000-0000-00000000000b'

const PRENDAS_ANTERIORES = `
  insert into prendas (user_id, talla, foto) values ('${ANA}', 'M', '${ANA}/1.jpg');
  insert into prendas (user_id, talla, modelo, color) values ('${ANA}', '42', 'Levis 501', 'azul');
`

const db = new PGlite()
let anteriores: unknown[]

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
  await db.exec(`insert into auth.users values ('${ANA}'), ('${LUIS}')`)
  for (const ruta of Object.keys(migraciones).sort()) {
    if (ruta.includes('sin_foto_propia')) await db.exec(PRENDAS_ANTERIORES)
    await db.exec(migraciones[ruta])
  }
  anteriores = (await db.query('select modelo from prendas')).rows
}, 30_000)

beforeEach(async () => {
  await db.exec(
    'delete from public.prendas; delete from public.perfiles; delete from storage.objects',
  )
  await como(ANA, "insert into prendas (talla, modelo, color) values ('M', 'Levis 501', 'azul')")
  await db.exec(`insert into storage.objects values ('fotos', '${ANA}/1.jpg')`)
})

test('al dejar las fotos propias solo se borran las prendas que tenían una', () => {
  expect(anteriores).toEqual([{ modelo: 'Levis 501' }])
})

test('su dueño ve la prenda', async () => {
  expect((await como(ANA, 'select * from prendas')).rows).toHaveLength(1)
})

test('otro usuario no la ve, ni la cambia, ni la borra', async () => {
  expect((await como(LUIS, 'select * from prendas')).rows).toHaveLength(0)
  expect((await como(LUIS, "update prendas set talla = 'L'")).affectedRows).toBe(0)
  expect((await como(LUIS, 'delete from prendas')).affectedRows).toBe(0)
  expect((await como(ANA, 'select * from prendas')).rows).toHaveLength(1)
})

test('su dueño la archiva y otro no', async () => {
  expect((await como(LUIS, 'update prendas set archivada = true')).affectedRows).toBe(0)
  expect((await como(ANA, 'select archivada from prendas')).rows).toEqual([{ archivada: false }])
  expect((await como(ANA, 'update prendas set archivada = true')).affectedRows).toBe(1)
})

test('sin sesión no se ve ninguna prenda', async () => {
  await expect(como(null, 'select * from prendas')).rejects.toThrow('permission denied')
})

test('nadie puede guardar una prenda a nombre de otro', async () => {
  await expect(
    como(
      LUIS,
      `insert into prendas (user_id, talla, tipo, color) values ('${ANA}', 'M', 'polo', 'azul')`,
    ),
  ).rejects.toThrow('row-level security')
  await expect(como(ANA, `update prendas set user_id = '${LUIS}'`)).rejects.toThrow(
    'row-level security',
  )
})

test('cada uno ve, sube y borra solo sus imágenes', async () => {
  expect((await como(ANA, 'select * from storage.objects')).rows).toHaveLength(1)
  expect((await como(LUIS, 'select * from storage.objects')).rows).toHaveLength(0)
  expect((await como(null, 'select * from storage.objects')).rows).toHaveLength(0)
  expect((await como(LUIS, 'delete from storage.objects')).affectedRows).toBe(0)
  await expect(
    como(LUIS, `insert into storage.objects values ('fotos', '${ANA}/2.webp')`),
  ).rejects.toThrow('row-level security')

  await como(ANA, `insert into storage.objects values ('fotos', '${ANA}/2.webp')`)
  expect((await como(ANA, 'delete from storage.objects')).affectedRows).toBe(2)
})

test('el almacén es privado', async () => {
  expect((await db.query('select id, public from storage.buckets')).rows).toEqual([
    { id: 'fotos', public: false },
  ])
})

test('acepta una prenda sin modelo si tiene tipo', async () => {
  await como(ANA, "insert into prendas (talla, tipo, color) values ('M', 'polo', 'azul')")
})

test.each([
  ['sin talla', "insert into prendas (tipo, color) values ('polo', 'azul')"],
  ['con la talla en blanco', "insert into prendas (talla, tipo, color) values (' ', 'polo', 'azul')"],
  ['sin color', "insert into prendas (talla, tipo) values ('M', 'polo')"],
  [
    'para alguien que no existe',
    "insert into prendas (talla, tipo, color, para) values ('M', 'polo', 'azul', 'perro')",
  ],
  ['sin modelo ni tipo', "insert into prendas (talla, color) values ('M', 'azul')"],
  ['con una foto sin https', "update prendas set foto_url = 'javascript:alert(1)'"],
  ['con la imagen de otro', `update prendas set imagen = '${LUIS}/1.webp'`],
  ['con seis estrellas', 'update prendas set valoracion = 6'],
  ['con un modelo larguísimo', "update prendas set modelo = repeat('x', 81)"],
])('rechaza una prenda %s', async (_caso, sql) => {
  await expect(como(ANA, sql)).rejects.toThrow('violates')
})

test('cada uno ve y cambia solo su perfil', async () => {
  await como(ANA, 'insert into perfiles (altura) values (170)')
  await como(LUIS, 'insert into perfiles (altura) values (180)')
  expect((await como(ANA, 'select altura from perfiles')).rows).toEqual([{ altura: 170 }])
  expect((await como(ANA, "update perfiles set ajuste = 'ancha'")).affectedRows).toBe(1)
  await expect(como(ANA, `update perfiles set user_id = '${LUIS}'`)).rejects.toThrow()
  await expect(como(null, 'select * from perfiles')).rejects.toThrow('permission denied')
  await expect(como(ANA, 'update perfiles set altura = 20')).rejects.toThrow('violates')
})

test('al borrar la cuenta se borra su perfil', async () => {
  const EVA = '00000000-0000-0000-0000-00000000000e'
  await db.exec(`insert into auth.users values ('${EVA}')`)
  await como(EVA, 'insert into perfiles (altura) values (165)')
  await db.exec(`delete from auth.users where id = '${EVA}'`)
  expect((await db.query(`select * from perfiles where user_id = '${EVA}'`)).rows).toEqual([])
})

test('cada uno ve, apunta y borra solo los usos de sus prendas', async () => {
  const apuntar = `insert into usos select id, '2026-12-30' from prendas on conflict do nothing`
  expect((await como(ANA, apuntar)).affectedRows).toBe(1)
  expect((await como(ANA, apuntar)).affectedRows).toBe(0) // Dos veces el mismo día es una.

  const { id } = (await db.query<{ id: string }>('select id from prendas')).rows[0]
  await expect(como(LUIS, `insert into usos values ('${id}', '2026-12-29')`)).rejects.toThrow(
    'row-level security',
  )
  expect((await como(LUIS, 'select * from usos')).rows).toHaveLength(0)
  expect((await como(LUIS, 'delete from usos')).affectedRows).toBe(0)
  await expect(como(null, 'select * from usos')).rejects.toThrow('permission denied')
  expect((await como(ANA, 'delete from usos')).affectedRows).toBe(1)
})

test('al borrar la prenda se borran sus usos', async () => {
  await como(ANA, `insert into usos select id, '2026-12-30' from prendas`)
  await como(ANA, 'delete from prendas')
  expect((await db.query('select * from usos')).rows).toHaveLength(0)
})

test('desde la app nadie puede ver ni cambiar los tokens gastados', async () => {
  for (const sql of [
    'select * from uso_llm',
    "insert into uso_llm (modelo, tokens) values ('m', 1)",
    'update uso_llm set tokens = 0',
    'delete from uso_llm',
  ]) {
    await expect(como(ANA, sql)).rejects.toThrow('permission denied')
    await expect(como(null, sql)).rejects.toThrow('permission denied')
  }
})

test('el servidor puede apuntar los tokens gastados', async () => {
  await db.exec('set role service_role')
  try {
    await db.query(`insert into uso_llm (user_id, modelo, tokens) values ('${ANA}', 'm', 2900)`)
    expect((await db.query('select tokens from uso_llm')).rows).toEqual([{ tokens: 2900 }])
  } finally {
    await db.exec('reset role')
  }
})

test('al recuperar una copia, el id de una prenda de otra cuenta da error de repetido', async () => {
  const [{ id }] = (await como(ANA, 'select id from prendas')).rows as { id: string }[]
  await expect(
    como(LUIS, `insert into prendas (id, talla, tipo, color) values ('${id}', 'M', 'polo', 'azul')`),
  ).rejects.toMatchObject({ code: '23505' })
})

test('al borrar la cuenta se borra lo suyo, y su gasto se queda sin dueño', async () => {
  const EVA = '00000000-0000-0000-0000-00000000000f'
  await db.exec(`insert into auth.users values ('${EVA}')`)
  await como(EVA, "insert into prendas (talla, tipo, color) values ('M', 'polo', 'azul')")
  await como(EVA, "insert into usos select id, '2026-12-30' from prendas")
  await db.exec(`insert into uso_llm (user_id, modelo, tokens) values ('${EVA}', 'eva', 700)`)

  await db.exec(`delete from auth.users where id = '${EVA}'`)
  expect((await db.query('select user_id from prendas')).rows).toEqual([{ user_id: ANA }])
  expect((await db.query('select * from usos')).rows).toEqual([])
  expect((await db.query("select user_id, tokens from uso_llm where modelo = 'eva'")).rows).toEqual([
    { user_id: null, tokens: 700 },
  ])
})
