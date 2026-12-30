import { compatibles, esConjunto, type Outfit, PROPUESTAS, queFalta } from '../src/outfit.js'
import { ESTILOS, type Estilo, TIPOS } from '../src/prenda.js'
import { error, identificar, variable } from './comun.js'
import { LimiteAgotado, MODELO_OUTFITS, type PrendaElegible, proponerOutfits } from './groq.js'
import { apuntarTokens } from './uso.js'

const MAXIMO = 80 // Con más, la petición no cabe en el límite por minuto de Groq.

type Elegible = PrendaElegible & { id: string }

// Propone outfits con la ropa de la persona. Si fija una prenda, todos la llevan.
export async function outfits(request: Request): Promise<Response> {
  const { plan, fija: idFija } = ((await request.json().catch(() => null)) ?? {}) as {
    plan?: unknown
    fija?: unknown
  }
  if (plan !== undefined && !ESTILOS.includes(plan as Estilo)) return error(400, 'El plan no vale')

  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  const [armario, perfil] = await Promise.all([
    persona.cliente
      .from('prendas')
      .select(
        'id, tipo, color, color_secundario, marca, modelo, detalle, temporadas, estilos, valoracion, nota, usos(dia)',
      )
      .eq('archivada', false)
      .not('temporadas', 'is', null)
      .overrideTypes<Elegible[], { merge: false }>(),
    persona.cliente.from('perfiles').select('altura, ajuste').maybeSingle(),
  ])
  if (armario.error || perfil.error) {
    console.error(armario.error ?? perfil.error)
    return error(500, 'No se ha podido leer tu armario. Prueba más tarde.')
  }
  const fija = armario.data.find((p) => p.id === idFija)
  if (idFija !== undefined && !fija) return error(404, 'Esa prenda ya no está en tu armario.')

  const candidatas = fija ? compatibles(armario.data, fija) : armario.data
  const falta = queFalta(candidatas)
  if (falta) return error(422, `Para un outfit te falta ${falta}.`)

  // La fijada va la primera, y así no se queda fuera del reparto.
  const prendas = fija
    ? [fija, ...repartir(candidatas.filter((p) => p !== fija), MAXIMO - 1)]
    : repartir(candidatas, MAXIMO)
  let propuesta
  try {
    propuesta = await proponerOutfits(
      prendas,
      {
        plan: plan as Estilo | undefined,
        altura: perfil.data?.altura,
        ajuste: perfil.data?.ajuste,
        fijada: fija && 1,
      },
      variable('GROQ_API_KEY'),
    )
  } catch (e) {
    if (e instanceof LimiteAgotado) {
      return error(
        429,
        e.espera <= 120
          ? 'Hay muchas peticiones a la vez. Espera un par de minutos y prueba otra vez.'
          : 'Se ha agotado la IA gratuita de hoy, que es para todos. Prueba más tarde.',
      )
    }
    console.error(e)
    return error(502, 'La IA no ha podido proponer nada. Prueba más tarde.')
  }
  await apuntarTokens(persona.id, MODELO_OUTFITS, propuesta.tokens)

  const validos = elegirValidos(propuesta.respuesta, prendas, fija)
  if (validos.length === 0) {
    console.error('Ningún outfit vale', JSON.stringify(propuesta.respuesta))
    return error(502, 'La IA no ha encontrado un buen conjunto. Prueba otra vez.')
  }
  return Response.json({ outfits: validos })
}

// Como mucho, tantas prendas como se diga, al azar y con todas las zonas representadas.
function repartir<T extends PrendaElegible>(prendas: T[], maximo: number): T[] {
  if (prendas.length <= maximo) return prendas
  const turnos = new Map<string, number>()
  return prendas
    .map((prenda) => ({ prenda, azar: Math.random() }))
    .sort((a, b) => a.azar - b.azar)
    .map(({ prenda }) => {
      const zona = TIPOS[prenda.tipo]
      const turno = turnos.get(zona) ?? 0
      turnos.set(zona, turno + 1)
      return { prenda, turno }
    })
    .sort((a, b) => a.turno - b.turno)
    .slice(0, maximo)
    .map(({ prenda }) => prenda)
}

// El LLM nombra las prendas por su número. Fuera las inventadas, los conjuntos que no lo son
// y los que se olvidan de la prenda fijada.
function elegirValidos(respuesta: unknown, prendas: Elegible[], fija?: Elegible): Outfit[] {
  const propuestos = (respuesta as { outfits?: { prendas: number[]; motivo: string }[] })?.outfits
  const hayCalzado = prendas.some((p) => TIPOS[p.tipo] === 'calzado')
  const vistos = new Set<string>()

  return (propuestos ?? [])
    .flatMap(({ prendas: numeros, motivo }) => {
      const elegidas = [...new Set(numeros)].map((n) => prendas[n - 1])
      if (elegidas.includes(undefined as never) || !esConjunto(elegidas, hayCalzado)) return []
      if (fija && !elegidas.includes(fija)) return []
      const ids = elegidas.map((p) => p.id)
      const clave = ids.toSorted().join()
      if (vistos.has(clave)) return []
      vistos.add(clave)
      return [{ prendas: ids, motivo: motivo.trim() }]
    })
    .slice(0, PROPUESTAS)
}
