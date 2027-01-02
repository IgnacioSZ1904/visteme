import { compatibles, esConjunto, type Outfit, PROPUESTAS, queFalta } from '../src/outfit.js'
import { ESTILOS, type Estilo, TIPOS } from '../src/prenda.js'
import { type Elegible, leerArmario, MAXIMO, repartir } from './armario.js'
import { error, identificar, variable } from './comun.js'
import { errorDeLimite } from './cupo.js'
import { LimiteAgotado, MODELO_OUTFITS, proponerOutfits } from './groq.js'
import { apuntarTokens } from './uso.js'

// Propone outfits con la ropa de la persona. Si fija una prenda, todos la llevan.
export async function outfits(request: Request): Promise<Response> {
  const { plan, fija: idFija } = ((await request.json().catch(() => null)) ?? {}) as {
    plan?: unknown
    fija?: unknown
  }
  if (plan !== undefined && !ESTILOS.includes(plan as Estilo)) return error(400, 'El plan no vale')

  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  const armario = await leerArmario(persona.cliente)
  if (!armario) return error(500, 'No se ha podido leer tu armario. Prueba más tarde.')
  const fija = armario.prendas.find((p) => p.id === idFija)
  if (idFija !== undefined && !fija) return error(404, 'Esa prenda ya no está en tu armario.')

  const candidatas = fija ? compatibles(armario.prendas, fija) : armario.prendas
  const falta = queFalta(candidatas)
  if (falta) return error(422, `Para un conjunto te falta ${falta}.`)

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
        altura: armario.altura,
        ajuste: armario.ajuste,
        fijada: fija && 1,
      },
      variable('GROQ_API_KEY'),
    )
  } catch (e) {
    if (e instanceof LimiteAgotado) return errorDeLimite(e)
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
