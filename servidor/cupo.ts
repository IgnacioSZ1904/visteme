import type { Cupo, Cupos } from '../src/cupo.js'
import { error, identificar, variable } from './comun.js'
import { type LimiteAgotado, mensajeDeLimite, MODELO, MODELO_OUTFITS } from './groq.js'
import { busquedasDelMes } from './tavily.js'
import { type Gasto, gastosRecientes } from './uso.js'

// Los límites diarios de cada modelo en el plan gratuito de Groq.
const TOKENS = 200_000
const PETICIONES = 100
const DIA = 24 * 60 * 60 // En segundos.

// Lo que gasta una petición mientras no hay ninguna apuntada.
const GASTO_HABITUAL: Record<string, number> = { [MODELO]: 1000, [MODELO_OUTFITS]: 3000 }
const RECIENTES = 20 // Las que se miran para saber cuánto gasta una.

// Lo que queda de cada cupo y lo que ha gastado quien pregunta. De los demás, solo el total.
export async function cupo(request: Request): Promise<Response> {
  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  const ahora = Date.now()
  const [gastos, busquedas] = await Promise.all([
    gastosRecientes(new Date(ahora - 2 * DIA * 1000)),
    busquedasDelMes(variable('TAVILY_API_KEY')),
  ])
  const cupos: Cupos = {
    ...(gastos && {
      outfits: cupoDe(MODELO_OUTFITS, gastos, persona.id, ahora),
      prendas: cupoDe(MODELO, gastos, persona.id, ahora),
    }),
    ...(busquedas && { busquedas }),
  }
  return Response.json(cupos)
}

export function cupoDe(modelo: string, todos: Gasto[], usuario: string, ahora: number): Cupo {
  const gastos = todos.filter((g) => g.modelo === modelo)
  const cuando = (g: Gasto) => Date.parse(g.creada)

  // Groq no dice cuántos tokens quedan en el día. El cupo se va recuperando poco a poco.
  let tokens = 0
  let peticiones = 0
  let antes = 0
  const recuperar = (hasta: number) => {
    const dias = (hasta - antes) / 1000 / DIA
    tokens = Math.max(0, tokens - dias * TOKENS)
    peticiones = Math.max(0, peticiones - dias * PETICIONES)
    antes = hasta
  }
  for (const gasto of gastos.toSorted((a, b) => cuando(a) - cuando(b))) {
    recuperar(cuando(gasto))
    tokens += gasto.tokens
    peticiones++
  }
  recuperar(ahora)

  const recientes = gastos.slice(-RECIENTES)
  const habitual =
    recientes.length > 0
      ? Math.max(1, recientes.reduce((suma, g) => suma + g.tokens, 0) / recientes.length)
      : GASTO_HABITUAL[modelo]
  const quedanTokens = Math.max(0, TOKENS - tokens)
  const quedanPeticiones = Math.max(0, PETICIONES - peticiones)
  const quedan = Math.floor(Math.min(quedanTokens / habitual, quedanPeticiones))
  const espera = Math.max(
    ((habitual - quedanTokens) / TOKENS) * DIA,
    ((1 - quedanPeticiones) / PETICIONES) * DIA,
  )
  return {
    quedan,
    parte: Math.min(quedanTokens / TOKENS, quedanPeticiones / PETICIONES),
    tokens: {
      quedan: Math.round(quedanTokens),
      total: TOKENS,
      tuyos: gastos
        .filter((g) => g.user_id === usuario && cuando(g) > ahora - DIA * 1000)
        .reduce((suma, g) => suma + g.tokens, 0),
    },
    ...(quedan < 1 && { espera: Math.ceil(espera) }),
  }
}

// Lo que diga Groq manda sobre el cálculo, así que la app recibe la espera y de qué cupo es.
export function errorDeLimite(limite: LimiteAgotado): Response {
  return error(429, mensajeDeLimite(limite), {
    espera: limite.espera,
    cupo: limite.modelo === MODELO_OUTFITS ? 'outfits' : 'prendas',
  })
}
