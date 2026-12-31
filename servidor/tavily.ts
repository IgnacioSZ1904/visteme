import type { Cupo } from '../src/cupo.js'
import { TIENDAS, tiendaDe } from './tiendas.js'

// Todo lo que depende del buscador está en este archivo.
const URL_TAVILY = 'https://api.tavily.com'
const MAXIMO = 12

// Fotos hechas por particulares: ni son de catálogo ni conviene enlazarlas.
const SEGUNDA_MANO = ['vinted.es', 'vinted.com', 'wallapop.com', 'ebay.es', 'ebay.com', 'depop.com']
const SERVIDORES_SEGUNDA_MANO = /(^|\.)(vinted\.\w+|wallapop\.com|ebayimg\.com|depop\.com)$/
// Logotipos, iconos y otros adornos de las tiendas.
const ADORNO = /\.svg$|(^|[/_-])(logo|nav|customer-service|route|swatch|icons?|favicon|placeholder|bann(er)?|sprite|qrcode)([/_.-]|$)/i

export class BusquedasAgotadas extends Error {}

type Imagen = string | { url: string }
type Resultado = { title?: string; url?: string; content?: string; images?: Imagen[] }

async function preguntar(clave: string, busqueda: object) {
  const r = await fetch(`${URL_TAVILY}/search`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      search_depth: 'basic', // Gasta un crédito; «advanced», dos.
      topic: 'general',
      country: 'spain',
      include_images: true,
      ...busqueda,
    }),
  })
  // 429: demasiadas seguidas. 432 y 433: se ha gastado el cupo.
  if ([429, 432, 433].includes(r.status)) throw new BusquedasAgotadas()
  if (!r.ok) throw new Error(`Tavily ha respondido ${r.status}: ${await r.text()}`)

  const { images = [], results = [] } = (await r.json()) as {
    images?: Imagen[]
    results?: Resultado[]
  }
  return { images, results }
}

const enlaceDe = (imagen: Imagen) => (typeof imagen === 'string' ? imagen : imagen.url)

export async function buscar(consulta: string, clave: string): Promise<string[]> {
  const { images, results } = await preguntar(clave, {
    query: consulta,
    exclude_domains: SEGUNDA_MANO,
  })
  const enlaces = [...images, ...results.flatMap((resultado) => resultado.images ?? [])]
    .map(enlaceDe)
    .filter(esFotoDePrenda)
  return [...new Set(enlaces)].slice(0, MAXIMO)
}

export type EnVenta = { titulo: string; tienda: string; enlace: string; foto: string; texto: string }

const MAXIMO_EN_VENTA = 8
const MAXIMO_POR_TIENDA = 2 // Para que haya variedad.

// Con frases propias de la página de una prenda salen muchos menos listados.
const FRASES_DE_FICHA = 'selecciona tu talla, añadir a la cesta, composición y referencia'

// Las páginas de una prenda llevan su referencia en la dirección; los listados, no.
const REFERENCIA =
  /\d{6}|(?<![A-Za-z0-9])(?=[A-Z]*\d)(?=\d*[A-Z])[A-Z0-9]{6,}|-[a-z0-9]{9}-[a-z0-9]{3}\.html$|\/(products|prd|pd)\//
const NO_SE_VENDE = /segunda mano|(art[íi]culo|producto) (ya no est[áa]|no) disponible|producto agotado/i

// Prendas concretas en tiendas de la lista.
export async function buscarEnTiendas(prenda: string, clave: string): Promise<EnVenta[]> {
  const { results } = await preguntar(clave, {
    query: `${prenda}, ${FRASES_DE_FICHA}`,
    max_results: 20,
    include_domains: TIENDAS.map(({ sitio }) => sitio),
  })
  const porTienda = new Map<string, number>()
  const titulos = new Set<string>()

  return results
    .flatMap(({ title = '', url = '', content = '', images = [] }) => {
      const pagina = URL.parse(url)
      if (pagina?.protocol !== 'https:' || !REFERENCIA.test(pagina.pathname)) return []
      if (pagina.pathname.endsWith('/reviews') || NO_SE_VENDE.test(title + content)) return []
      const tienda = tiendaDe(pagina)
      const referencias = pagina.pathname.match(/\w*\d\w{5,}/g) ?? []
      const fotos = images
        .map((imagen) => enlaceDe(imagen).replace(/^http:/, 'https:'))
        .filter(esFotoDePrenda)
      const foto = fotos.find((f) => referencias.some((r) => f.includes(r))) ?? fotos[0]
      const cuantas = porTienda.get(tienda ?? '') ?? 0
      if (!tienda || !foto || cuantas === MAXIMO_POR_TIENDA || titulos.has(title)) return []
      porTienda.set(tienda, cuantas + 1)
      titulos.add(title)
      return [{ titulo: title.trim(), tienda, enlace: url, foto, texto: content }]
    })
    .slice(0, MAXIMO_EN_VENTA)
}

function esFotoDePrenda(enlace: string): boolean {
  const url = URL.parse(enlace)
  return (
    url?.protocol === 'https:' &&
    enlace.length <= 2000 &&
    !SERVIDORES_SEGUNDA_MANO.test(url.hostname) &&
    !ADORNO.test(url.pathname)
  )
}

const RATO = 5 * 60 * 1000
let ultimo: { cupo: Cupo; cuando: number } | undefined

// Lo que queda del cupo del mes. Se guarda un rato, porque Tavily limita también esta consulta.
export async function busquedasDelMes(clave: string): Promise<Cupo | undefined> {
  if (ultimo && Date.now() - ultimo.cuando < RATO) return ultimo.cupo
  try {
    const r = await fetch(`${URL_TAVILY}/usage`, {
      headers: { Authorization: `Bearer ${clave}` },
      signal: AbortSignal.timeout(5_000),
    })
    if (!r.ok) throw new Error(`Tavily ha respondido ${r.status}`)
    const { account } = (await r.json()) as {
      account?: { plan_usage?: number; plan_limit?: number | null }
    }
    if (!account?.plan_limit) return undefined
    const quedan = Math.max(0, account.plan_limit - (account.plan_usage ?? 0))
    ultimo = { cupo: { quedan, parte: quedan / account.plan_limit }, cuando: Date.now() }
    return ultimo.cupo
  } catch (e) {
    console.error('No se sabe cuántas búsquedas quedan', e)
    return undefined
  }
}
