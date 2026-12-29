// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { analizar } from './analizar.ts'

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

const VALIDO = {
  tipo: 'camisa',
  color: 'blanco',
  colorSecundario: null,
  temporadas: ['verano'],
  estilos: ['elegante'],
}

let prenda: { foto: string | null; color: string | null; tipo: string | null } | null
const getUser = vi.fn()
const download = vi.fn()
const update = vi.fn()
const insert = vi.fn()
const groq = vi.fn()

const usuario = {
  auth: { getUser },
  storage: { from: () => ({ download }) },
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: prenda }) }) }),
    update,
  }),
}
const servidor = { from: () => ({ insert }) }

function respuestaGroq(contenido: unknown) {
  return Response.json({
    choices: [{ message: { content: JSON.stringify(contenido) } }],
    usage: { total_tokens: 2900 },
  })
}

function pedir(cuerpo: object = { id: 'p1' }) {
  return analizar(
    new Request('https://visteme.test/api/analizar', {
      method: 'POST',
      headers: { Authorization: 'Bearer token-de-ana' },
      body: JSON.stringify(cuerpo),
    }),
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co')
  vi.stubEnv('VITE_SUPABASE_CLAVE_PUBLICABLE', 'publica')
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secreta')
  vi.stubEnv('GROQ_API_KEY', 'groq')
  vi.stubGlobal('fetch', groq)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  createClient.mockImplementation((_url, clave) => (clave === 'secreta' ? servidor : usuario))
  prenda = { foto: 'ana/1.jpg', color: null, tipo: null }
  getUser.mockResolvedValue({ data: { user: { id: 'ana' } }, error: null })
  download.mockResolvedValue({ data: new Blob(['foto'], { type: 'image/jpeg' }) })
  update.mockReturnValue({ eq: async () => ({ error: null }) })
  insert.mockResolvedValue({ error: null })
  groq.mockImplementation(async () => respuestaGroq(VALIDO))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('completa la prenda y apunta los tokens', async () => {
  expect((await pedir()).status).toBe(200)
  expect(update).toHaveBeenCalledWith({
    tipo: 'camisa',
    color: 'blanco',
    color_secundario: null,
    temporadas: ['verano'],
    estilos: ['elegante'],
  })
  expect(insert).toHaveBeenCalledWith({ user_id: 'ana', modelo: 'qwen/qwen3.8-27b', tokens: 2900 })
})

test('lee la prenda y la foto con la sesión de la persona, no con la clave secreta', async () => {
  await pedir()
  expect(createClient).toHaveBeenCalledWith(
    'https://x.supabase.co',
    'publica',
    expect.objectContaining({ global: { headers: { Authorization: 'Bearer token-de-ana' } } }),
  )
  expect(download).toHaveBeenCalledWith('ana/1.jpg')
})

test('no cambia el color que indicó la persona', async () => {
  prenda = { foto: 'ana/1.jpg', color: 'beige', tipo: null }
  await pedir()
  expect(update).toHaveBeenCalledWith(expect.objectContaining({ color: 'beige' }))
})

test('sin sesión no llama a Groq', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: new Error('no') })
  expect((await pedir()).status).toBe(401)
  expect(groq).not.toHaveBeenCalled()
})

test.each([
  ['la prenda es de otra persona', () => (prenda = null), 404],
  ['la foto es de otra persona', () => download.mockResolvedValue({ data: null }), 404],
  ['ya está analizada', () => (prenda = { foto: 'a', color: null, tipo: 'polo' }), 409],
])('no llama a Groq si %s', async (_caso, preparar, estado) => {
  preparar()
  expect((await pedir()).status).toBe(estado)
  expect(groq).not.toHaveBeenCalled()
})

test('si no llega la prenda, lo dice', async () => {
  expect((await pedir({})).status).toBe(400)
})

test.each([
  ['Groq se agota', async () => new Response('', { status: 429 }), 429],
  ['Groq falla', async () => new Response('', { status: 500 }), 502],
  ['no hay conexión con Groq', async () => Promise.reject(new Error('red')), 502],
])('si %s, la prenda sigue pendiente', async (_caso, responder, estado) => {
  groq.mockImplementation(responder)
  expect((await pedir()).status).toBe(estado)
  expect(update).not.toHaveBeenCalled()
})

test('si la respuesta no vale, apunta los tokens y no cambia la prenda', async () => {
  groq.mockImplementation(async () => respuestaGroq({ ...VALIDO, tipo: 'paraguas' }))
  expect((await pedir()).status).toBe(502)
  expect(insert).toHaveBeenCalled()
  expect(update).not.toHaveBeenCalled()
})
