// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { analizar } from './analizar.ts'

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

const VALIDO = {
  tipo: 'camisa',
  temporadas: ['verano'],
  estilos: ['elegante'],
}

const OXFORD = {
  marca: 'Alvaro Moreno',
  modelo: 'Oxford Solid',
  color: 'blanco',
  tipo: null as string | null,
  detalle: null,
  temporadas: null as string[] | null,
}

let prenda: typeof OXFORD | null
const getUser = vi.fn()
const update = vi.fn()
const insert = vi.fn()
const groq = vi.fn()

const usuario = {
  auth: { getUser },
  from: () => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: prenda }) }) }),
    update,
  }),
}
const servidor = { from: () => ({ insert }) }

function respuestaGroq(contenido: unknown) {
  return Response.json({
    choices: [{ message: { content: JSON.stringify(contenido) } }],
    usage: { total_tokens: 290 },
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
  prenda = OXFORD
  getUser.mockResolvedValue({ data: { user: { id: 'ana' } }, error: null })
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
    temporadas: ['verano'],
    estilos: ['elegante'],
  })
  expect(insert).toHaveBeenCalledWith({ user_id: 'ana', modelo: 'qwen/qwen3.8-27b', tokens: 290 })
})

test('lee la prenda con la sesión de la persona, no con la clave secreta', async () => {
  await pedir()
  expect(createClient).toHaveBeenCalledWith(
    'https://x.supabase.co',
    'publica',
    expect.objectContaining({ global: { headers: { Authorization: 'Bearer token-de-ana' } } }),
  )
})

test('envía a Groq los datos de la prenda, sin imágenes', async () => {
  await pedir()
  const { messages } = JSON.parse(groq.mock.calls[0][1].body)
  const { temporadas: _, ...descripcion } = OXFORD
  expect(JSON.parse(messages.at(-1).content)).toEqual(descripcion)
})

test('no cambia lo que indicó la persona', async () => {
  prenda = { ...OXFORD, tipo: 'polo' }
  await pedir()
  const cambios = update.mock.calls[0][0]
  expect(cambios.tipo).toBe('polo')
  expect(Object.keys(cambios)).toEqual(['tipo', 'temporadas', 'estilos'])
})

test('quita lo que no pega con el tipo que indicó la persona', async () => {
  prenda = { ...OXFORD, tipo: 'abrigo' }
  groq.mockImplementation(async () =>
    respuestaGroq({ tipo: 'camiseta', temporadas: ['verano', 'invierno'], estilos: ['deporte'] }),
  )
  await pedir()
  expect(update).toHaveBeenCalledWith({
    tipo: 'abrigo',
    temporadas: ['invierno'],
    estilos: ['casual'],
  })
})

test('sin sesión no llama a Groq', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: new Error('no') })
  expect((await pedir()).status).toBe(401)
  expect(groq).not.toHaveBeenCalled()
})

test.each([
  ['la prenda es de otra persona', () => (prenda = null), 404],
  ['ya está completa', () => (prenda = { ...OXFORD, temporadas: ['verano'] }), 409],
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
