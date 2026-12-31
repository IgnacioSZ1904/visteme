// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cupo, cupoDe } from './cupo.ts'
import { MODELO, MODELO_OUTFITS } from './groq.ts'

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

const AHORA = Date.parse('2026-12-31T12:00:00Z')
const HORA = 60 * 60 * 1000
const gasto = (horas: number, tokens: number, user_id = 'ana', modelo = MODELO_OUTFITS) => ({
  creada: new Date(AHORA - horas * HORA).toISOString(),
  user_id,
  modelo,
  tokens,
})
const calcular = (...gastos: ReturnType<typeof gasto>[]) =>
  cupoDe(MODELO_OUTFITS, gastos, 'ana', AHORA)

test('sin gastos está entero', () => {
  expect(calcular()).toEqual({
    quedan: 66,
    parte: 1,
    tokens: { quedan: 200_000, total: 200_000, tuyos: 0 },
  })
})

test('descuenta lo gastado por todos y separa lo mío', () => {
  const { quedan, tokens } = calcular(
    gasto(0, 4000, 'luis'),
    gasto(0, 6000),
    gasto(0, 9000, 'ana', MODELO),
  )
  expect(tokens).toEqual({ quedan: 190_000, total: 200_000, tuyos: 6000 })
  expect(quedan).toBe(38) // A 5.000 por petición.
})

test('se recupera poco a poco, no a medianoche', () => {
  expect(calcular(gasto(12, 200_000)).tokens?.quedan).toBe(100_000)
  expect(calcular(gasto(6, 200_000)).tokens?.quedan).toBe(50_000)
  // Lo recuperado de más no se acumula, y lo de hace más de un día ya no es de hoy.
  expect(calcular(gasto(40, 5000), gasto(0, 5000)).tokens).toEqual({
    quedan: 195_000,
    total: 200_000,
    tuyos: 5000,
  })
})

test('también se acaba por número de peticiones', () => {
  const cien = Array.from({ length: 100 }, () => gasto(0, 500))
  const { quedan, parte, espera } = calcular(...cien)
  expect({ quedan, parte }).toEqual({ quedan: 0, parte: 0 })
  expect(espera).toBe(864) // Una cada 14 minutos y pico.
})

const getUser = vi.fn()
const leidos = vi.fn()
const tavily = vi.fn()
const pedir = () => cupo(new Request('https://visteme.test', { method: 'POST' }))

beforeEach(() => {
  vi.resetAllMocks()
  vi.useFakeTimers({ now: AHORA, toFake: ['Date'] })
  vi.spyOn(console, 'error').mockImplementation(() => {})
  for (const v of [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_CLAVE_PUBLICABLE',
    'SUPABASE_SECRET_KEY',
    'TAVILY_API_KEY',
  ]) {
    vi.stubEnv(v, v)
  }
  vi.stubGlobal('fetch', tavily)
  getUser.mockResolvedValue({ data: { user: { id: 'ana' } }, error: null })
  createClient.mockImplementation((_url, clave) =>
    clave === 'SUPABASE_SECRET_KEY'
      ? {
          from: () => ({
            select: () => ({ gte: () => ({ order: () => ({ overrideTypes: leidos }) }) }),
          }),
        }
      : { auth: { getUser } },
  )
  leidos.mockResolvedValue({ data: [gasto(0, 4000, 'luis')], error: null })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('sin sesión no dice nada', async () => {
  getUser.mockResolvedValue({ data: {}, error: new Error() })
  expect((await pedir()).status).toBe(401)
  expect(leidos).not.toHaveBeenCalled()
})

test('si no se sabe un cupo, devuelve los demás', async () => {
  tavily.mockResolvedValue(new Response('', { status: 500 }))
  expect(Object.keys(await (await pedir()).json())).toEqual(['outfits', 'prendas'])

  leidos.mockResolvedValue({ data: null, error: new Error('red') })
  expect(await (await pedir()).json()).toEqual({})
})

test('da los tres cupos sin decir quién ha gastado, y no pregunta a Tavily cada vez', async () => {
  tavily.mockResolvedValue(Response.json({ account: { plan_usage: 250, plan_limit: 1000 } }))
  const texto = await (await pedir()).text()
  expect(texto).not.toContain('luis')
  expect(JSON.parse(texto)).toMatchObject({
    outfits: { quedan: 49, tokens: { quedan: 196_000, tuyos: 0 } },
    prendas: { quedan: 100, parte: 1 },
    busquedas: { quedan: 750, parte: 0.75 },
  })
  await pedir()
  expect(tavily).toHaveBeenCalledTimes(1)
})
