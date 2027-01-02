// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { outfits } from './outfits.ts'

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

const prenda = (id: string, tipo: string, mas = {}) => ({
  id,
  tipo,
  color: 'azul',
  color_secundario: null,
  marca: null,
  modelo: null,
  detalle: 'lisa',
  temporadas: ['verano'],
  estilos: ['casual'],
  valoracion: null,
  nota: null,
  usos: [],
  ...mas,
})
const ARMARIO = [
  prenda('c1', 'camisa', { valoracion: 2, nota: 'larga de mangas' }),
  prenda('c2', 'polo'),
  prenda('v', 'vaquero'),
  prenda('z', 'zapatillas'),
]

let armario: object[]
const getUser = vi.fn()
const insert = vi.fn()
const groq = vi.fn()
const filtros: unknown[][] = []

const usuario = {
  auth: { getUser },
  from: (tabla: string) => ({
    select: () =>
      tabla === 'perfiles'
        ? { maybeSingle: async () => ({ data: { altura: 178, ajuste: 'ancha' }, error: null }) }
        : {
            eq: (...a: unknown[]) => {
              filtros.push(a)
              return {
                not: (...b: unknown[]) => {
                  filtros.push(b)
                  return { overrideTypes: async () => ({ data: armario, error: null }) }
                },
              }
            },
          },
  }),
}

const responder = (...propuestos: number[][]) =>
  groq.mockImplementation(async () =>
    Response.json({
      choices: [
        {
          message: {
            content: JSON.stringify({
              outfits: propuestos.map((prendas) => ({ prendas, motivo: ' Pega. ' })),
            }),
          },
        },
      ],
      usage: { total_tokens: 1500 },
    }),
  )

const pedir = (cuerpo: object = {}) =>
  outfits(new Request('https://visteme.test', { method: 'POST', body: JSON.stringify(cuerpo) }))
const enviado = () => JSON.parse(groq.mock.calls[0][1].body)

beforeEach(() => {
  vi.resetAllMocks()
  filtros.length = 0
  for (const v of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_CLAVE_PUBLICABLE', 'GROQ_API_KEY']) {
    vi.stubEnv(v, 'x')
  }
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secreta')
  vi.stubGlobal('fetch', groq)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  createClient.mockImplementation((_url, clave) =>
    clave === 'secreta' ? { from: () => ({ insert }) } : usuario,
  )
  armario = ARMARIO
  getUser.mockResolvedValue({
    data: { user: { id: 'ana', email: 'ana@correo.es', user_metadata: { name: 'Ana' } } },
    error: null,
  })
  insert.mockResolvedValue({ error: null })
  responder([1, 3, 4], [2, 3, 4])
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('devuelve los conjuntos con las prendas de la persona y apunta los tokens', async () => {
  const r = await pedir({ plan: 'casual' })
  expect(await r.json()).toEqual({
    outfits: [
      { prendas: ['c1', 'v', 'z'], motivo: 'Pega.' },
      { prendas: ['c2', 'v', 'z'], motivo: 'Pega.' },
    ],
  })
  expect(insert).toHaveBeenCalledWith({
    user_id: 'ana',
    modelo: 'openai/gpt-oss-120b',
    tokens: 1500,
  })
  expect(filtros).toEqual([
    ['archivada', false],
    ['temporadas', 'is', null],
  ])
})

test('el LLM recibe el plan, los gustos y cómo queda cada prenda, sin nombre ni correo', async () => {
  await pedir({ plan: 'fiesta' })
  const texto = enviado().messages.at(-1).content
  expect(texto).toContain('Plan: fiesta')
  expect(texto).toContain('Altura: 178 cm')
  expect(texto).toContain('Le gusta la ropa: ancha')
  expect(texto).toContain('1 | camisa | azul | lisa | verano | casual | 2: larga de mangas | sin usar')
  expect(texto).toContain('2 | polo | azul | lisa | verano | casual | sin valorar | sin usar')
  expect(groq.mock.calls[0][1].body).not.toMatch(/ana@correo|"Ana"/)
})

test.each([
  ['2026-02-28T12:00:00Z', '28 de febrero', 'invierno'],
  ['2026-02-28T23:30:00Z', '1 de marzo', 'primavera'],
  ['2026-08-15T12:00:00Z', '15 de agosto', 'verano'],
  ['2026-11-30T12:00:00Z', '30 de noviembre', 'otoño'],
  ['2026-12-01T12:00:00Z', '1 de diciembre', 'invierno'],
])('con fecha %s en España es %s, %s', async (ahora, fecha, estacion) => {
  vi.setSystemTime(ahora)
  await pedir()
  vi.useRealTimers()
  expect(enviado().messages.at(-1).content).toContain(`Fecha: ${fecha}\nEstación: ${estacion}\n`)
})

test('el LLM sabe cuándo se puso cada prenda, con la fecha de España', async () => {
  vi.setSystemTime('2026-12-30T23:30:00Z') // En España ya es 31.
  armario = [
    prenda('c1', 'camisa', { usos: [{ dia: '2026-12-29' }, { dia: '2026-11-01' }] }),
    prenda('v', 'vaquero', { usos: [{ dia: '2026-12-31' }] }),
    prenda('z', 'zapatillas', { usos: [{ dia: '2026-12-30' }] }),
  ]
  await pedir()
  vi.useRealTimers()
  const texto = enviado().messages.at(-1).content
  expect(texto).toMatch(/camisa .* hace 2 días\n/)
  expect(texto).toMatch(/vaquero .* hoy\n/)
  expect(texto).toMatch(/zapatillas .* ayer$/)
})

test('descarta los conjuntos inventados, incompletos o repetidos', async () => {
  responder([9, 3, 4], [0, 3, 4], [1, 2, 3, 4], [1, 3], [1, 3, 4], [4, 3, 1])
  const { outfits } = await (await pedir()).json()
  expect(outfits).toEqual([{ prendas: ['c1', 'v', 'z'], motivo: 'Pega.' }])
})

test('si ninguno vale, lo dice y apunta los tokens', async () => {
  responder([1, 2])
  expect((await pedir()).status).toBe(502)
  expect(insert).toHaveBeenCalled()
})

test('de un armario enorme envía 80 prendas, con todas las zonas', async () => {
  armario = [...Array.from({ length: 200 }, (_, i) => prenda(`c${i}`, 'camisa')), ...ARMARIO.slice(2)]
  await pedir()
  const lineas = enviado().messages.at(-1).content.split('Prendas:\n')[1].split('\n')
  expect(lineas).toHaveLength(80)
  expect(lineas.join()).toMatch(/vaquero.*/)
  expect(lineas.join()).toMatch(/zapatillas/)
})

test('si falta ropa, pide más sin llamar al LLM', async () => {
  armario = [ARMARIO[0]]
  const r = await pedir()
  expect(r.status).toBe(422)
  expect((await r.json()).error).toMatch(/Añade más prendas/)
  expect(groq).not.toHaveBeenCalled()
})

test('sin sesión o con un plan raro no llama al LLM', async () => {
  expect((await pedir({ plan: 'boda' })).status).toBe(400)
  getUser.mockResolvedValue({ data: { user: null }, error: new Error('no') })
  expect((await pedir()).status).toBe(401)
  expect(groq).not.toHaveBeenCalled()
})

test.each([
  ['por minuto', { 'retry-after': '30' }, /Espera/],
  ['del día', { 'retry-after': '3600' }, /agotado la IA gratuita de hoy/],
])('distingue el límite %s', async (_caso, headers, mensaje) => {
  groq.mockResolvedValue(new Response('', { status: 429, headers }))
  const r = await pedir()
  expect(r.status).toBe(429)
  const { error, espera, cupo } = await r.json()
  expect(error).toMatch(mensaje)
  expect({ espera, cupo }).toEqual({ espera: Number(headers['retry-after']), cupo: 'outfits' })
})

test('con una prenda fijada, el LLM la recibe la primera y sin otras de su zona', async () => {
  armario = [...Array.from({ length: 200 }, (_, i) => prenda(`c${i}`, 'camisa')), ...ARMARIO.slice(2)]
  armario.push(prenda('v2', 'falda', { temporadas: ['invierno'] }))
  await pedir({ fija: 'v2' })

  const [antes, lista] = enviado().messages.at(-1).content.split('Prendas:\n')
  expect(antes).toContain('Prenda fijada: la 1')
  expect(lista.split('\n')).toHaveLength(80)
  expect(lista).toMatch(/^1 \| falda/)
  expect(lista).not.toContain('vaquero')
})

test('solo devuelve los conjuntos que llevan la prenda fijada', async () => {
  armario = [prenda('z', 'zapatillas'), prenda('b', 'botas'), ...ARMARIO.slice(0, 3)]
  // Quedan: 1 botas, y camisa, polo y vaquero en el mismo orden.
  responder([1, 2, 4], [2, 4], [1, 3, 4])
  const { outfits } = await (await pedir({ fija: 'b' })).json()
  expect(outfits.map((o: { prendas: string[] }) => o.prendas)).toEqual([
    ['b', 'c1', 'v'],
    ['b', 'c2', 'v'],
  ])
})

test.each([
  ['ya no está', 'otra', 404, /ya no está/],
  ['no se puede completar', 'c1', 422, /Añade más prendas/],
])('si la prenda fijada %s, lo dice sin llamar al LLM', async (_caso, fija, status, mensaje) => {
  armario = [ARMARIO[0], prenda('ve', 'vestido')]
  const r = await pedir({ fija })
  expect(r.status).toBe(status)
  expect((await r.json()).error).toMatch(mensaje)
  expect(groq).not.toHaveBeenCalled()
})
