// @vitest-environment node
import sharp from 'sharp'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { descargarFoto, guardarImagen } from './imagen.ts'

const { getUser, upload } = vi.hoisted(() => ({ getUser: vi.fn(), upload: vi.fn() }))
vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({ auth: { getUser }, storage: { from: () => ({ upload }) } }),
}))

const tienda = vi.fn()
const FOTO = 'https://tienda.es/1.jpg'

const crear = (ancho: number, alto: number) =>
  sharp({ create: { width: ancho, height: alto, channels: 4, background: '#f008' } })

const peticion = (body: BodyInit) => new Request('https://visteme.test', { method: 'POST', body })
const descargar = (url: unknown = FOTO) => descargarFoto(peticion(JSON.stringify({ url })))

beforeEach(async () => {
  vi.resetAllMocks()
  vi.stubEnv('VITE_SUPABASE_URL', 'https://x.supabase.co')
  vi.stubEnv('VITE_SUPABASE_CLAVE_PUBLICABLE', 'publica')
  vi.stubGlobal('fetch', tienda)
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

test('descarga la foto y la devuelve reducida', async () => {
  const r = await descargar()
  expect(r.status).toBe(200)
  const { format, width, height } = await sharp(await r.arrayBuffer()).metadata()
  expect({ format, width, height }).toEqual({ format: 'webp', width: 800, height: 600 })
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
  expect((await descargar(url)).status).toBe(502)
  expect(tienda).not.toHaveBeenCalled()

  tienda.mockResolvedValue(new Response(null, { status: 302, headers: { Location: url } }))
  expect((await descargar()).status).toBe(502)
  expect(tienda).toHaveBeenCalledTimes(1)
})

test('sigue las redirecciones normales', async () => {
  tienda.mockResolvedValueOnce(new Response(null, { status: 301, headers: { Location: '/2.jpg' } }))
  expect((await descargar()).status).toBe(200)
  expect(String(tienda.mock.calls[1][0])).toBe('https://tienda.es/2.jpg')
})

test('si la tienda no la da o no es una foto, lo dice', async () => {
  tienda.mockResolvedValueOnce(new Response('no', { status: 403 }))
  expect((await descargar()).status).toBe(502)
  tienda.mockResolvedValueOnce(new Response('<html>'))
  expect((await descargar()).status).toBe(502)
  tienda.mockResolvedValueOnce(new Response('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'))
  expect((await descargar()).status).toBe(502)
})

test('corta las descargas enormes', async () => {
  tienda.mockResolvedValue(new Response(new Uint8Array(10_000_001)))
  expect((await descargar()).status).toBe(502)
})

test('sin sesión ni descarga ni guarda', async () => {
  getUser.mockResolvedValue({ data: { user: null }, error: new Error('no') })
  expect((await descargar()).status).toBe(401)
  expect((await guardarImagen(peticion('algo'))).status).toBe(401)
  expect(tienda).not.toHaveBeenCalled()
  expect(upload).not.toHaveBeenCalled()
})

test('guarda la imagen en la carpeta de la persona, con su transparencia', async () => {
  const r = await guardarImagen(peticion(new Uint8Array(await crear(300, 400).png().toBuffer())))
  const { imagen } = await r.json()
  expect(imagen).toMatch(/^ana\/[\w-]+\.webp$/)
  const [ruta, datos] = upload.mock.calls[0]
  expect(ruta).toBe(imagen)
  expect(await sharp(datos).metadata()).toMatchObject({ format: 'webp', hasAlpha: true, width: 300 })
})

test('no guarda lo que no es una imagen, y avisa si el almacén falla', async () => {
  expect((await guardarImagen(peticion('hola'))).status).toBe(400)
  expect((await guardarImagen(peticion(''))).status).toBe(400)
  expect(upload).not.toHaveBeenCalled()

  upload.mockResolvedValue({ error: new Error('lleno') })
  const foto = new Uint8Array(await crear(10, 10).png().toBuffer())
  expect((await guardarImagen(peticion(foto))).status).toBe(502)
})
