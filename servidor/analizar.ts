import { createClient } from '@supabase/supabase-js'
import { type Tipo, validarAnalisis } from '../src/prenda.js'
import { quitarIncoherencias } from './coherencia.js'
import { error, identificar, SIN_SESION_GUARDADA, variable } from './comun.js'
import { clasificarPrenda, type Descripcion, LimiteAgotado, MODELO } from './groq.js'

// Completa tipo, temporadas y estilos de una prenda ya guardada, a partir de su texto.
export async function analizar(request: Request): Promise<Response> {
  const { id } = ((await request.json().catch(() => null)) ?? {}) as { id?: unknown }
  if (typeof id !== 'string') return error(400, 'Falta la prenda')

  const persona = await identificar(request)
  if (!persona) return error(401, 'Hay que iniciar sesión')

  const { data: prenda } = await persona.cliente
    .from('prendas')
    .select('marca, modelo, color, tipo, detalle, temporadas')
    .eq('id', id)
    .maybeSingle<Descripcion & { temporadas: string[] | null }>()
  if (!prenda) return error(404, 'No se encuentra la prenda')
  if (prenda.temporadas) return error(409, 'La prenda ya está completa')

  const { temporadas: _, ...descripcion } = prenda
  let clasificacion
  try {
    clasificacion = await clasificarPrenda(descripcion, variable('GROQ_API_KEY'))
  } catch (e) {
    if (e instanceof LimiteAgotado) {
      return error(429, 'Se ha llegado al límite de la IA. Prueba más tarde.')
    }
    console.error(e)
    return error(502, 'La IA no ha podido completar la prenda. Prueba más tarde.')
  }

  // Los tokens se han gastado aunque la respuesta no valga.
  const servidor = createClient(
    variable('VITE_SUPABASE_URL'),
    variable('SUPABASE_SECRET_KEY'),
    SIN_SESION_GUARDADA,
  )
  const uso = await servidor
    .from('uso_llm')
    .insert({ user_id: persona.id, modelo: MODELO, tokens: clasificacion.tokens })
  if (uso.error) console.error('No se han podido apuntar los tokens', uso.error)

  const resultado = validarAnalisis(clasificacion.respuesta)
  if (!resultado.ok) {
    console.error('Respuesta no válida del LLM', resultado.errores)
    return error(502, 'La IA no ha podido completar la prenda. Prueba más tarde.')
  }

  // El tipo que indicó la persona manda.
  const { tipo, temporadas, estilos } = quitarIncoherencias({
    ...resultado.valor,
    tipo: (prenda.tipo as Tipo | null) ?? resultado.valor.tipo,
  })
  const guardado = await persona.cliente
    .from('prendas')
    .update({ tipo, temporadas, estilos })
    .eq('id', id)
  if (guardado.error) {
    console.error(guardado.error)
    return error(500, 'No se han podido guardar los datos. Prueba más tarde.')
  }
  return Response.json({ ok: true })
}
