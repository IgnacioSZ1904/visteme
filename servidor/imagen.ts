import { isIP } from 'node:net'
import sharp from 'sharp'
import { error, identificar } from './comun.js'

const LADO = 800
const MAXIMO_DESCARGA = 10_000_000
const MAXIMO_SUBIDA = 4_000_000
const FORMATOS = ['jpeg', 'png', 'webp', 'heif', 'gif']

// Solo direcciones públicas por https, para que nadie use el servidor para llegar a otros sitios.
function esPublica(url: URL): boolean {
  return (
    url.protocol === 'https:' &&
    !url.port &&
    !isIP(url.hostname.replace(/^\[|\]$/g, '')) &&
    /\.[a-z][a-z0-9-]+$/i.test(url.hostname) &&
    !/\.(local|internal|localhost)$/i.test(url.hostname)
  )
}

async function descargar(enlace: string): Promise<Buffer> {
  const signal = AbortSignal.timeout(10_000)
  let url = new URL(enlace)
  for (let saltos = 0; saltos < 4; saltos++) {
    if (!esPublica(url)) throw new Error('Dirección no permitida')
    const r = await fetch(url, { redirect: 'manual', signal, headers: { Accept: 'image/*' } })
    const destino = r.headers.get('location')
    if (r.status >= 300 && r.status < 400 && destino) {
      url = new URL(destino, url)
      continue
    }
    if (!r.ok || !r.body) throw new Error(`La tienda responde ${r.status}`)
    const trozos: Uint8Array[] = []
    let total = 0
    for await (const trozo of r.body) {
      total += trozo.length
      if (total > MAXIMO_DESCARGA) throw new Error('La foto pesa demasiado')
      trozos.push(trozo)
    }
    return Buffer.concat(trozos)
  }
  throw new Error('Demasiadas redirecciones')
}

async function aWebp(datos: Uint8Array): Promise<Buffer> {
  const imagen = sharp(datos, { limitInputPixels: 50_000_000 })
  const { format } = await imagen.metadata()
  if (!FORMATOS.includes(format)) throw new Error(`Formato no permitido: ${format}`)
  return imagen
    .rotate()
    .resize(LADO, LADO, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer()
}

// Devuelve la foto de una tienda, porque el navegador no puede leer las de otras webs.
export async function descargarFoto(request: Request): Promise<Response> {
  const { url } = ((await request.json().catch(() => null)) ?? {}) as { url?: unknown }
  if (typeof url !== 'string' || url.length > 2000 || !URL.canParse(url)) {
    return error(400, 'Falta el enlace de la foto')
  }
  if (!(await identificar(request))) return error(401, 'Hay que iniciar sesión')

  try {
    const foto = await aWebp(await descargar(url))
    return new Response(new Uint8Array(foto), { headers: { 'Content-Type': 'image/webp' } })
  } catch (e) {
    console.error(e)
    return error(502, 'La tienda no deja descargar esta foto.')
  }
}

// Guarda la imagen elegida en la carpeta de la persona y devuelve dónde ha quedado.
export async function guardarImagen(request: Request): Promise<Response> {
  const datos = new Uint8Array(await request.arrayBuffer())
  if (datos.length === 0 || datos.length > MAXIMO_SUBIDA) {
    return error(400, 'Falta la imagen o pesa demasiado')
  }
  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  let webp: Buffer
  try {
    webp = await aWebp(datos)
  } catch (e) {
    console.error(e)
    return error(400, 'La imagen no vale')
  }
  const imagen = `${persona.id}/${crypto.randomUUID()}.webp`
  const { error: fallo } = await persona.cliente.storage
    .from('fotos')
    .upload(imagen, webp, { contentType: 'image/webp', cacheControl: '31536000' })
  if (fallo) {
    console.error(fallo)
    return error(502, 'No se ha podido guardar la imagen')
  }
  return Response.json({ imagen })
}
