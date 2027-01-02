// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { borrarCuenta } from './cuenta.ts'

const { createClient } = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({ createClient }))

const getUser = vi.fn()
const deleteUser = vi.fn()
const remove = vi.fn()
let fotos: string[]

const pedir = (cuerpo: object = { confirmacion: 'ELIMINAR' }) =>
  borrarCuenta(
    new Request('https://visteme.test', { method: 'POST', body: JSON.stringify(cuerpo) }),
  )

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  for (const v of ['VITE_SUPABASE_URL', 'VITE_SUPABASE_CLAVE_PUBLICABLE', 'SUPABASE_SECRET_KEY']) {
    vi.stubEnv(v, v)
  }
  fotos = [...Array.from({ length: 1200 }, (_, i) => `ana/${i}.webp`), 'luis/1.webp']
  getUser.mockResolvedValue({ data: { user: { id: 'ana' } }, error: null })
  remove.mockImplementation(async (rutas: string[]) => {
    fotos = fotos.filter((f) => !rutas.includes(f))
    return { error: null }
  })
  // Como Supabase: no borra a quien tiene archivos.
  deleteUser.mockImplementation(async (id: string) => ({
    error: fotos.some((f) => f.startsWith(`${id}/`)) ? new Error('tiene archivos') : null,
  }))
  const list = async (carpeta: string, { limit }: { limit: number }) => ({
    data: fotos
      .filter((f) => f.startsWith(`${carpeta}/`))
      .slice(0, limit)
      .map((f) => ({ name: f.split('/')[1] })),
    error: null,
  })
  createClient.mockImplementation((_url, clave) =>
    clave === 'SUPABASE_SECRET_KEY'
      ? { storage: { from: () => ({ list, remove }) }, auth: { admin: { deleteUser } } }
      : { auth: { getUser } },
  )
})
afterEach(() => vi.unstubAllEnvs())

test('borra todas mis fotos y después mi cuenta, y nada de otra persona', async () => {
  expect((await pedir({ confirmacion: 'ELIMINAR', id: 'luis' })).status).toBe(200)
  expect(fotos).toEqual(['luis/1.webp'])
  expect(deleteUser.mock.calls).toEqual([['ana']])
})

test('sin confirmar o sin sesión no borra nada', async () => {
  expect((await pedir({})).status).toBe(400)
  getUser.mockResolvedValue({ data: {}, error: new Error() })
  expect((await pedir()).status).toBe(401)
  expect(remove).not.toHaveBeenCalled()
  expect(deleteUser).not.toHaveBeenCalled()
})

test('si fallan las fotos no borra la cuenta, y se puede repetir', async () => {
  remove.mockResolvedValueOnce({ error: new Error('red') })
  const r = await pedir()
  expect(r.status).toBe(500)
  expect((await r.json()).error).toMatch(/Prueba otra vez/)
  expect(deleteUser).not.toHaveBeenCalled()
  expect((await pedir()).status).toBe(200)
})
