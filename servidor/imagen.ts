import { isIP } from 'node:net'
import sharp from 'sharp'
import { esRecorte, type Recorte } from '../src/recorte.js'
import { error, identificar } from './comun.js'

const LADO = 800
const MAXIMO_DESCARGA = 10_000_000
const MAXIMO_PIXELES = 50_000_000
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

async function recortar(datos: Uint8Array, { x, y, ancho, alto }: Recorte): Promise<Buffer> {
  const imagen = sharp(datos, { limitInputPixels: MAXIMO_PIXELES })
  const { width, height } = (await imagen.metadata()).autoOrient // Como se ve, ya girada.
  const left = Math.floor(x * width)
  const top = Math.floor(y * height)
  return imagen
    .rotate()
    .extract({
      left,
      top,
      width: Math.max(1, Math.min(Math.round(ancho * width), width - left)),
      height: Math.max(1, Math.min(Math.round(alto * height), height - top)),
    })
    .png()
    .toBuffer()
}

async function aWebp(datos: Uint8Array, recorte?: Recorte): Promise<Buffer> {
  const { format } = await sharp(datos, { limitInputPixels: MAXIMO_PIXELES }).metadata()
  if (!FORMATOS.includes(format)) throw new Error(`Formato no permitido: ${format}`)
  return sharp(recorte ? await recortar(datos, recorte) : datos, {
    limitInputPixels: MAXIMO_PIXELES,
  })
    .rotate()
    .trim() // Sin los márgenes lisos, para que las prendas salgan a tamaños parecidos.
    .resize(LADO, LADO, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer()
}

// Copia la foto de una tienda en la carpeta de la persona y devuelve dónde ha quedado.
// Si la tienda no la da, responde sin imagen: la prenda se guarda solo con el enlace.
export async function guardarImagen(request: Request): Promise<Response> {
  const { url, recorte } = ((await request.json().catch(() => null)) ?? {}) as {
    url?: unknown
    recorte?: unknown
  }
  if (typeof url !== 'string' || url.length > 2000 || !URL.canParse(url)) {
    return error(400, 'Falta el enlace de la foto')
  }
  if (recorte !== undefined && !esRecorte(recorte)) return error(400, 'El recorte no vale')
  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  let webp: Buffer
  try {
    webp = await aWebp(await descargar(url), recorte)
  } catch (e) {
    console.warn('No se ha podido copiar la foto:', e)
    return Response.json({})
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
