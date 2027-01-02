import { error, identificar } from './comun.js'
import { conPermisos } from './uso.js'

const POR_TANDA = 1000 // Lo máximo que se puede borrar de una vez.
const MAXIMO_TANDAS = 20

// Borra la cuenta de quien lo pide. Primero las fotos: Supabase no borra a quien tiene archivos.
// Con la cuenta se borran solas sus prendas, sus usos y sus tallas, y su gasto se queda sin dueño.
export async function borrarCuenta(request: Request): Promise<Response> {
  const { confirmacion } = ((await request.json().catch(() => null)) ?? {}) as {
    confirmacion?: unknown
  }
  if (confirmacion !== 'ELIMINAR') return error(400, 'Falta la confirmación')
  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  const servidor = conPermisos()
  try {
    await borrarFotos(servidor, persona.id)
    const { error: fallo } = await servidor.auth.admin.deleteUser(persona.id)
    if (fallo) throw fallo
  } catch (e) {
    console.error('No se ha podido borrar una cuenta', e)
    return error(500, 'No se ha podido eliminar todo. Prueba otra vez para terminar.')
  }
  return Response.json({ ok: true })
}

async function borrarFotos(servidor: ReturnType<typeof conPermisos>, usuario: string) {
  const fotos = servidor.storage.from('fotos')
  for (let i = 0; i < MAXIMO_TANDAS; i++) {
    const { data, error } = await fotos.list(usuario, { limit: POR_TANDA })
    if (error) throw error
    if (data.length === 0) return
    const { error: fallo } = await fotos.remove(data.map(({ name }) => `${usuario}/${name}`))
    if (fallo) throw fallo
  }
  throw new Error('Quedan fotos por borrar')
}
