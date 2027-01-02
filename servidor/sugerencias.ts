import { compatibles } from '../src/outfit.js'
import { COLORES, type Color, PUBLICOS, type Tipo, TIPOS } from '../src/prenda.js'
import { SUGERENCIAS, type Sugerencia } from '../src/sugerencia.js'
import { type Elegible, leerArmario, MAXIMO, repartir } from './armario.js'
import { error, identificar, variable } from './comun.js'
import { errorDeLimite } from './cupo.js'
import {
  elegirEnTiendas,
  LimiteAgotado,
  MODELO,
  MODELO_OUTFITS,
  proponerCompras,
} from './groq.js'
import { BusquedasAgotadas, buscarEnTiendas, type EnVenta } from './tavily.js'
import { apuntarTokens } from './uso.js'

type Idea = { tipo: Tipo; color: Color; detalle: string; motivo: string; combina: string[] }

// Propone prendas a la venta que combinan con las de la persona.
export async function sugerencias(request: Request): Promise<Response> {
  const { tipo } = ((await request.json().catch(() => null)) ?? {}) as { tipo?: unknown }
  if (tipo !== undefined && !(typeof tipo === 'string' && Object.hasOwn(TIPOS, tipo))) {
    return error(400, 'El tipo de prenda no vale')
  }
  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  const armario = await leerArmario(persona.cliente)
  if (!armario) return error(500, 'No se ha podido leer tu armario. Prueba más tarde.')
  if (armario.prendas.length === 0) return error(422, 'Primero añade alguna prenda a tu armario.')

  const prendas = repartir(armario.prendas, MAXIMO)
  const para = paraQuien(armario.prendas)
  const clave = variable('GROQ_API_KEY')
  try {
    const propuesta = await proponerCompras(
      prendas,
      { tipo: tipo as Tipo | undefined, para, altura: armario.altura, ajuste: armario.ajuste },
      clave,
    )
    await apuntarTokens(persona.id, MODELO_OUTFITS, propuesta.tokens)
    const ideas = leerIdeas(propuesta.respuesta, prendas, tipo as Tipo | undefined)

    const buscadas = await Promise.all(
      ideas.map(async (idea) => {
        const busqueda = [idea.tipo, idea.detalle, idea.color, para && `de ${para}`]
        const enVenta = await buscarEnTiendas(
          busqueda.filter(Boolean).join(' '),
          variable('TAVILY_API_KEY'),
        )
        return { ...idea, enVenta }
      }),
    )
    const encontradas = buscadas.filter(({ enVenta }) => enVenta.length > 0)
    if (encontradas.length > 0) {
      const eleccion = await elegirEnTiendas(encontradas, para, clave)
      await apuntarTokens(persona.id, MODELO, eleccion.tokens)
      const elegidas = leerEleccion(eleccion.respuesta, encontradas)
      if (elegidas.length > 0) return Response.json({ sugerencias: elegidas })
    }
    console.error('Ninguna sugerencia vale', JSON.stringify(propuesta.respuesta))
    return error(502, 'No he encontrado nada que te encaje. Prueba otra vez.')
  } catch (e) {
    if (e instanceof LimiteAgotado) return errorDeLimite(e)
    if (e instanceof BusquedasAgotadas) {
      return error(429, 'Se han agotado las búsquedas en tiendas. Prueba más tarde.')
    }
    console.error(e)
    return error(502, 'No se han podido buscar recomendaciones. Prueba más tarde.')
  }
}

// Para quién es la mayoría de su ropa.
function paraQuien(prendas: Elegible[]) {
  const cuantas = (publico: string) => prendas.filter((p) => p.para === publico).length
  const [primero] = PUBLICOS.toSorted((a, b) => cuantas(b) - cuantas(a))
  return cuantas(primero) > 0 ? primero : undefined
}

// Fuera las ideas repetidas, de otro tipo o que no se pueden llevar con nada suyo.
function leerIdeas(respuesta: unknown, prendas: Elegible[], pedido?: Tipo): Idea[] {
  const { ideas = [] } = (respuesta ?? {}) as { ideas?: (Omit<Idea, 'combina'> & { combina: number[] })[] }
  const vistas = new Set<string>()
  return ideas
    .flatMap(({ tipo, color, detalle, motivo, combina }) => {
      const vista = pedido ? `${color} ${detalle}` : tipo
      if (!Object.hasOwn(TIPOS, tipo) || !COLORES.includes(color) || vistas.has(vista)) return []
      if (pedido && tipo !== pedido) return []
      const nueva = { tipo }
      const suyas = [...new Set(combina)].flatMap((n) => prendas[n - 1] ?? [])
      const ids = compatibles<{ tipo?: Tipo; id?: string }>([nueva, ...suyas], nueva).flatMap(
        (p) => p.id ?? [],
      )
      if (ids.length === 0) return []
      vistas.add(vista)
      return [{ tipo, color, detalle: detalle.trim(), motivo: motivo.trim(), combina: ids }]
    })
    .slice(0, SUGERENCIAS)
}

// El LLM nombra ideas y prendas por su número. Los enlaces salen siempre de la búsqueda.
function leerEleccion(respuesta: unknown, ideas: (Idea & { enVenta: EnVenta[] })[]): Sugerencia[] {
  const { elegidas = [] } = (respuesta ?? {}) as {
    elegidas?: { idea: number; prenda: number; nombre: string }[]
  }
  const enlaces = new Set<string>()
  return ideas.flatMap(({ tipo, motivo, combina, enVenta }, i) => {
    const elegida = elegidas.find(({ idea }) => idea === i + 1)
    const prenda = elegida && enVenta[elegida.prenda - 1]
    if (!prenda || enlaces.has(prenda.enlace)) return []
    enlaces.add(prenda.enlace)
    const { tienda, enlace, foto, titulo } = prenda
    return [{ tipo, nombre: elegida.nombre.trim() || titulo, tienda, enlace, foto, motivo, combina }]
  })
}
