// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { sugerencias } from './sugerencias.ts'

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

const prenda = (id: string, tipo: string, mas = {}) => ({
  id,
  tipo,
  para: 'hombre',
  color: 'azul',
  color_secundario: null,
  marca: null,
  modelo: null,
  detalle: 'lisa',
  temporadas: ['invierno'],
  estilos: ['casual'],
  valoracion: null,
  nota: null,
  usos: [],
  ...mas,
})
const idea = (tipo: string, combina: number[], mas = {}) => ({
  tipo,
  color: 'gris',
  detalle: 'de lana',
  motivo: ' Abriga. ',
  combina,
  ...mas,
})
const pagina = (url: string, mas = {}) => ({
  title: `Prenda ${url}`,
  url,
  content: 'Añadir a la cesta',
  images: [`https://fotos.es/${url.split('/').at(-1)}.jpg`],
  ...mas,
})
const ZARA = 'https://www.zara.com/es/es/jersey-p02971397.html'
const SILBON = 'https://www.silbonshop.com/products/jersey-de-lana'

let armario: object[]
let ideas: object[]
let elegidas: object[]
let paginas: object[]
const getUser = vi.fn()
const insert = vi.fn()
const red = vi.fn()

const usuario = {
  auth: { getUser },
  from: (tabla: string) => ({
    select: () =>
      tabla === 'perfiles'
        ? { maybeSingle: async () => ({ data: { altura: 178, ajuste: 'ancha' }, error: null }) }
        : {
            eq: () => ({
              not: () => ({ overrideTypes: async () => ({ data: armario, error: null }) }),
            }),
          },
  }),
}

const pedir = (cuerpo: object = {}) =>
  sugerencias(new Request('https://visteme.test', { method: 'POST', body: JSON.stringify(cuerpo) }))
const enviados = (servicio: string) =>
  red.mock.calls.filter(([url]) => url.includes(servicio)).map(([, { body }]) => JSON.parse(body))

beforeEach(() => {
  vi.resetAllMocks()
  for (const v of [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_CLAVE_PUBLICABLE',
    'GROQ_API_KEY',
    'TAVILY_API_KEY',
  ]) {
    vi.stubEnv(v, 'x')
  }
  vi.stubEnv('SUPABASE_SECRET_KEY', 'secreta')
  vi.stubGlobal('fetch', red)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  createClient.mockImplementation((_url, clave) =>
    clave === 'secreta' ? { from: () => ({ insert }) } : usuario,
  )
  armario = [prenda('v', 'vaquero'), prenda('c', 'camisa'), prenda('z', 'zapatillas')]
  ideas = [idea('jersey', [1, 3])]
  elegidas = [{ idea: 1, prenda: 2, nombre: 'Jersey de lana Silbon' }]
  paginas = [pagina(ZARA), pagina(SILBON)]
  getUser.mockResolvedValue({
    data: { user: { id: 'ana', email: 'ana@correo.es', user_metadata: { name: 'Ana' } } },
    error: null,
  })
  insert.mockResolvedValue({ error: null })
  red.mockImplementation(async (url: string, { body }: { body: string }) => {
    if (url.includes('tavily')) return Response.json({ results: paginas })
    const content = body.includes('"compras"') ? { ideas } : { elegidas }
    return Response.json({
      choices: [{ message: { content: JSON.stringify(content) } }],
      usage: { total_tokens: 1000 },
    })
  })
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('devuelve la prenda elegida con su enlace, su foto y con qué combina', async () => {
  expect(await (await pedir()).json()).toEqual({
    sugerencias: [
      {
        tipo: 'jersey',
        nombre: 'Jersey de lana Silbon',
        tienda: 'Silbon',
        enlace: SILBON,
        foto: 'https://fotos.es/jersey-de-lana.jpg',
        motivo: 'Abriga.',
        combina: ['v', 'z'],
      },
    ],
  })
  expect(insert.mock.calls.map(([fila]) => fila.modelo)).toEqual([
    'openai/gpt-oss-120b',
    'qwen/qwen3.8-27b',
  ])
  const [busqueda] = enviados('tavily')
  expect(busqueda.query).toMatch(/^jersey de lana gris de hombre, /)
  expect(busqueda).toMatchObject({ search_depth: 'basic' })
  expect(busqueda.include_domains).toContain('zara.com/es/es')
})

test('los LLM reciben gustos y resultados, pero no el nombre ni el correo', async () => {
  await pedir({ tipo: 'jersey' })
  const [compras, eleccion] = enviados('groq')
  expect(compras.messages[1].content).toMatch(
    /Tipo de prenda que pide: jersey\nRopa de: hombre\nAltura: 178 cm\nLe gusta la ropa: ancha\nPrendas:\n1 \| vaquero/,
  )
  expect(compras.response_format.json_schema.schema.properties.ideas.items.properties.tipo.enum).toEqual(
    ['jersey'],
  )
  expect(eleccion.messages[1].content).toContain('Idea 1: jersey de lana, color gris, de hombre\n1 | Zara | ')
  expect(JSON.stringify([compras, eleccion])).not.toMatch(/ana@correo|"Ana"/)
})

test('solo busca ideas válidas: sin repetir tipo y con algo suyo que se pueda llevar a la vez', async () => {
  ideas = [
    idea('jersey', [2]), // Solo combina con una camisa, que va en el mismo lugar.
    idea('abrigo', [99]),
    idea('botas', [3, 2, 2, 1]),
    idea('botas', [1]),
    idea('capa', [1]),
  ]
  elegidas = [{ idea: 1, prenda: 1, nombre: 'Botas' }]
  const { sugerencias } = await (await pedir()).json()
  expect(enviados('tavily')).toHaveLength(1)
  expect(sugerencias).toMatchObject([{ tipo: 'botas', combina: ['c', 'v'] }])
})

test('descarta listados, otras webs, otros países, lo agotado y lo que no tiene foto', async () => {
  paginas = [
    pagina('https://www.zara.com/es/es/hombre-punto-gris-l4554.html'),
    pagina('https://www.zara.com/us/es/jersey-p02971397.html'),
    pagina('https://shop.mango.com/bz/es/p/hombre/jersey_27031249'),
    pagina('https://falsozara.com/es/es/jersey-p02971397.html'),
    pagina('https://www.zalando.es/ropa-hombre-jerseis-punto/_gris'),
    pagina('https://www.zalando.es/selected-jersey-grey-zir03ze1y-001.html', {
      content: 'Este artículo ya no está disponible',
    }),
    pagina('https://www.superdry.es/hombre/jerseis/jersey-265135.html', {
      images: ['https://www.superdry.es/images/superdry-logo.svg'],
    }),
    pagina('https://www.geox.com/es-ES/jersey-gris_hombre-D16QRA00043C9999.html', {
      images: [
        'https://www.geox.com/customer-service/shoes.png',
        'https://cdn.com/otra.jpg',
        'http://cdn.com/EC_D16QRA00043C9999_100/1.jpg',
      ],
    }),
  ]
  elegidas = [{ idea: 1, prenda: 1, nombre: '' }]
  const { sugerencias } = await (await pedir()).json()
  expect(sugerencias).toMatchObject([
    { tienda: 'Geox', foto: 'https://cdn.com/EC_D16QRA00043C9999_100/1.jpg', nombre: /^Prenda/ },
  ].map((s) => ({ ...s, nombre: expect.stringMatching(s.nombre) })))
  expect(enviados('groq')[1].messages[1].content.split('\n')).toHaveLength(2)
})

test('de cada tienda llegan dos como mucho', async () => {
  paginas = [1, 2, 3].map((n) => pagina(`https://www.superdry.es/jersey-26513${n}.html`))
  await pedir()
  expect(enviados('groq')[1].messages[1].content.match(/Superdry/g)).toHaveLength(2)
})

test.each([
  ['no se encuentra nada', () => (paginas = [])],
  ['el LLM elige una que no existe', () => (elegidas = [{ idea: 1, prenda: 9, nombre: 'x' }])],
  ['ninguna idea vale', () => (ideas = [])],
])('si %s, lo dice', async (_caso, preparar) => {
  preparar()
  const r = await pedir()
  expect(r.status).toBe(502)
  expect((await r.json()).error).toMatch(/No he encontrado nada/)
})

test.each([
  ['las búsquedas', 'tavily', 432, /búsquedas en tiendas/],
  ['la IA', 'groq', 429, /IA gratuita de hoy/],
])('si se agotan %s, lo explica', async (_caso, servicio, status, mensaje) => {
  const normal = red.getMockImplementation()!
  red.mockImplementation(async (url, opciones) =>
    url.includes(servicio) ? new Response('', { status }) : normal(url, opciones),
  )
  const r = await pedir()
  expect(r.status).toBe(429)
  expect((await r.json()).error).toMatch(mensaje)
})

test('sin sesión, sin ropa o con un tipo raro no gasta nada', async () => {
  expect((await pedir({ tipo: 'toString' })).status).toBe(400)
  armario = []
  expect((await pedir()).status).toBe(422)
  getUser.mockResolvedValue({ data: { user: null }, error: new Error('no') })
  expect((await pedir()).status).toBe(401)
  expect(red).not.toHaveBeenCalled()
})
