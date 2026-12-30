// @vitest-environment node
import sharp from 'sharp'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { guardarImagen } from './imagen.ts'

const { getUser, upload } = vi.hoisted(() => ({ getUser: vi.fn(), upload: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser }, storage: { from: () => ({ upload }) } }),
}))

const tienda = vi.fn()
const FOTO = 'https://tienda.es/1.jpg'

const crear = (ancho: number, alto: number) =>
  sharp({ create: { width: ancho, height: alto, channels: 4, background: '#f008' } })

function guardar(url: unknown = FOTO) {
  const body = JSON.stringify({ url })
  return guardarImagen(new Request('https://visteme.test', { method: 'POST', body }))
}

async function noSeCopia(url?: string) {
  const r = await guardar(url)
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({})
  expect(upload).not.toHaveBeenCalled()
}

beforeEach(async () => {
  vi.resetAllMocks()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co')
  vi.stubEnv('VITE_SUPABASE_CLAVE_PUBLICABLE', 'publica')
  vi.stubGlobal('fetch', tienda)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
  getUser.mockResolvedValue({ data: { user: { id: 'ana' } }, error: null })
  upload.mockResolvedValue({ error: null })
  const foto = new Uint8Array(await crear(1600, 1200).png().toBuffer())
  tienda.mockImplementation(async () => new Response(foto))
})
afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

test('copia la foto reducida en la carpeta de la persona', async () => {
  const { imagen } = await (await guardar()).json()
  expect(imagen).toMatch(/^ana\/[\w-]+\.webp$/)
  const [ruta, datos] = upload.mock.calls[0]
  expect(ruta).toBe(imagen)
  expect(await sharp(datos).metadata()).toMatchObject({ format: 'webp', width: 800, height: 600 })
})

test('quita los márgenes vacíos de la foto', async () => {
  const conMargen = await sharp({
    create: { width: 600, height: 500, channels: 3, background: '#fff' },
  })
    .composite([{ input: await crear(100, 200).png().toBuffer(), left: 300, top: 50 }])
    .png()
    .toBuffer()
  tienda.mockResolvedValue(new Response(new Uint8Array(conMargen)))
  await guardar()
  expect(await sharp(upload.mock.calls[0][1]).metadata()).toMatchObject({ width: 100, height: 200 })
})

test.each([
  'http://tienda.es/1.jpg',
  'https://127.0.0.1/1.jpg',
  'https://2130706433/1.jpg',
  'https://[::1]/1.jpg',
  'https://localhost/1.jpg',
  'https://algo.internal/1.jpg',
  'https://tienda.es:8443/1.jpg',
])('no descarga de %s, ni directamente ni por una redirección', async (url) => {
  await noSeCopia(url)
  expect(tienda).not.toHaveBeenCalled()

  tienda.mockResolvedValue(new Response(null, { status: 302, headers: { Location: url } }))
  await noSeCopia()
  expect(tienda).toHaveBeenCalledTimes(1)
})

test('sigue las redirecciones normales', async () => {
  tienda.mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: '/2.jpg' } }))
  await guardar()
  expect(String(tienda.mock.calls[1][0])).toBe('https://tienda.es/2.jpg')
  expect(upload).toHaveBeenCalled()
})

test.each([
  ['la tienda no la da', new Response('no', { status: 403 })],
  ['no es una foto', new Response('<html>')],
  ['es un SVG', new Response('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')],
  ['pesa demasiado', new Response(new Uint8Array(10_000_001))],
])('si %s, responde sin imagen', async (_caso, respuesta) => {
  tienda.mockResolvedValue(respuesta)
  await noSeCopia()
})

test('sin sesión o sin enlace no descarga nada', async () => {
  expect((await guardar('hola')).status).toBe(400)
  getUser.mockResolvedValue({ data: { user: null }, error: new Error('no') })
  expect((await guardar()).status).toBe(401)
  expect(tienda).not.toHaveBeenCalled()
})

test('si el almacén falla, lo dice', async () => {
  upload.mockResolvedValue({ error: new Error('lleno') })
  expect((await guardar()).status).toBe(502)
})
