import { error, identificar, variable } from './comun.js'
import { BusquedasAgotadas, buscar } from './tavily.js'

const MAXIMO = 80

// Busca fotos de una prenda en internet y devuelve sus enlaces.
export async function fotos(request: Request): Promise<Response> {
  const cuerpo = ((await request.json().catch(() => null)) ?? {}) as Record<string, unknown>
  const datos = [cuerpo.marca, cuerpo.modelo, cuerpo.color]
  if (!datos.every((d) => typeof d === 'string' && d.trim() && d.length <= MAXIMO)) {
    return error(400, 'Faltan la marca, el modelo o el color')
  }
  if (!(await identificar(request))) return error(401, 'Hay que iniciar sesión')

  try {
    return Response.json({ fotos: await buscar(datos.join(' '), variable('TAVILY_API_KEY')) })
  } catch (e) {
    if (e instanceof BusquedasAgotadas) {
      return error(429, 'Se han agotado las búsquedas de fotos. Prueba más tarde.')
    }
    console.error(e)
    return error(502, 'No se han podido buscar fotos. Prueba más tarde.')
  }
}
