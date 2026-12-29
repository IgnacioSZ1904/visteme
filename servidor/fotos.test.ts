// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { fotos } from './fotos.ts'

const { getUser } = vi.hoisted(() => ({ getUser: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient: () => ({ auth: { getUser } }) }))

const tavily = vi.fn()

function pedir(cuerpo: object = { marca: "Levi's", modelo: '501', color: 'azul' }) {
  return fotos(
    new Request('https://visteme.test/api/fotos', {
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
  vi.stubEnv('TAVILY_API_KEY', 'tavily')
  vi.stubGlobal('fetch', tavily)
  vi.spyOn(console, 'error').mockImplementation(() => {})
  getUser.mockResolvedValue({ data: { user: { id: 'ana' } }, error: null })
  tavily.mockImplementation(async () => Response.json({ images: ['https://a.es/1.jpg'] }))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('busca por marca, modelo y color con una búsqueda de un solo crédito', async () => {
  const r = await pedir()
  expect(await r.json()).toEqual({ fotos: ['https://a.es/1.jpg'] })
  const [, { headers, body }] = tavily.mock.calls[0]
  expect(headers.Authorization).toBe('Bearer tavily')
  expect(JSON.parse(body)).toMatchObject({ query: "Levi's 501 azul", search_depth: 'basic' })
})

test('descarta repetidas, adornos, enlaces sin https y webs de segunda mano', async () => {
  const buenas = ['https://a.es/img/p/501-iconic.jpg?w=400', 'https://a.es/2.jpg']
  tavily.mockImplementation(async () =>
    Response.json({
      images: [buenas[0], { url: buenas[0] }, 'http://a.es/3.jpg', 'no es un enlace'],
      results: [
        {
          images: [
            'https://a.es/images/logo.svg',
            'https://a.es/images/placeholder.jpg',
            'https://a.es/button-qrcode.png?v=1',
            'https://a.es/street/BANN-MENU.jpg',
            'https://images1.vinted.net/t/1.webp',
            buenas[1],
          ],
        },
        {},
      ],
    }),
  )
  expect(await (await pedir()).json()).toEqual({ fotos: buenas })
})

test('sin sesión no busca', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: new Error('no') })
  expect((await pedir()).status).toBe(401)
  expect(tavily).not.toHaveBeenCalled()
})

test.each([
  {},
  { marca: ' ', modelo: '501', color: 'azul' },
  { marca: 'x'.repeat(81), modelo: '501', color: 'azul' },
])('no busca si faltan datos o son demasiado largos', async (cuerpo) => {
  expect((await pedir(cuerpo)).status).toBe(400)
  expect(tavily).not.toHaveBeenCalled()
})

test.each([
  ['se agota el cupo', async () => new Response('', { status: 432 }), 429],
  ['Tavily falla', async () => new Response('', { status: 500 }), 502],
  ['no hay conexión', async () => Promise.reject(new Error('red')), 502],
])('si %s, lo dice', async (_caso, responder, estado) => {
  tavily.mockImplementation(responder)
  expect((await pedir()).status).toBe(estado)
})
