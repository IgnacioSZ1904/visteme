// Todo lo que depende del buscador está en este archivo.
const URL_TAVILY = 'https://api.tavily.com/search'
const MAXIMO = 12

// Fotos hechas por particulares: ni son de catálogo ni conviene enlazarlas.
const SEGUNDA_MANO = ['vinted.es', 'vinted.com', 'wallapop.com', 'ebay.es', 'ebay.com', 'depop.com']
const SERVIDORES_SEGUNDA_MANO = /(^|\.)(vinted\.\w+|wallapop\.com|ebayimg\.com|depop\.com)$/
// Logotipos, iconos y otros adornos de las tiendas.
const ADORNO = /\.svg$|(^|[/_-])(logo|icons?|favicon|placeholder|bann(er)?|sprite|qrcode)([/_.-]|$)/i

export class BusquedasAgotadas extends Error {}

export async function buscar(consulta: string, clave: string): Promise<string[]> {
  const r = await fetch(URL_TAVILY, {
    method: 'POST',
    headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(20_000),
    body: JSON.stringify({
      query: consulta,
      search_depth: 'basic', // Gasta un crédito; «advanced», dos.
      topic: 'general',
      country: 'spain',
      include_images: true,
      exclude_domains: SEGUNDA_MANO,
    }),
  })
  // 429: demasiadas seguidas. 432 y 433: se ha gastado el cupo.
  if ([429, 432, 433].includes(r.status)) throw new BusquedasAgotadas()
  if (!r.ok) throw new Error(`Tavily ha respondido ${r.status}: ${await r.text()}`)

  type Imagen = string | { url: string }
  const { images = [], results = [] } = (await r.json()) as {
    images?: Imagen[]
    results?: { images?: Imagen[] }[]
  }
  const enlaces = [...images, ...results.flatMap((resultado) => resultado.images ?? [])]
    .map((imagen) => (typeof imagen === 'string' ? imagen : imagen.url))
    .filter(esFotoDePrenda)
  return [...new Set(enlaces)].slice(0, MAXIMO)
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
