import { error, identificar, variable } from './comun.js'
import { BusquedasAgotadas, buscar } from './tavily.js'

const MAXIMO = 300

// Busca fotos de una prenda en internet y devuelve sus enlaces.
export async function fotos(request: Request): Promise<Response> {
  const { consulta } = ((await request.json().catch(() => null)) ?? {}) as { consulta?: unknown }
  if (typeof consulta !== 'string' || !consulta.trim() || consulta.length > MAXIMO) {
    return error(400, 'Falta la descripción de la prenda o es demasiado larga')
  }
  if (!(await identificar(request))) return error(401, 'Hay que iniciar sesión')

  try {
    return Response.json({ fotos: await buscar(consulta, variable('TAVILY_API_KEY')) })
  } catch (e) {
    if (e instanceof BusquedasAgotadas) {
      return error(429, 'Se han agotado las búsquedas de fotos. Prueba más tarde.')
    }
    console.error(e)
    return error(502, 'No se han podido buscar fotos. Prueba más tarde.')
  }
}
