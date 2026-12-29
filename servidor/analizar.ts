import { createClient } from '@supabase/supabase-js'
import { validarAnalisis } from '../src/prenda.js'
import { analizarFoto, LimiteAgotado, MODELO } from './groq.js'

function variable(nombre: string): string {
  const valor = process.env[nombre]
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}`)
  return valor
}

function error(estado: number, mensaje: string) {
  return Response.json({ error: mensaje }, { status: estado })
}

// Analiza la foto de una prenda ya guardada y completa sus datos.
export async function analizar(request: Request): Promise<Response> {
  const autorizacion = request.headers.get('authorization') ?? ''
  const { id } = ((await request.json().catch(() => null)) ?? {}) as { id?: unknown }
  if (typeof id !== 'string') return error(400, 'Falta la prenda')

  const url = variable('VITE_SUPABASE_URL')
  const sinSesionGuardada = { auth: { persistSession: false, autoRefreshToken: false } }

  // Actúa con la sesión de la persona, así que solo llega a sus prendas y sus fotos.
  const usuario = createClient(url, variable('VITE_SUPABASE_CLAVE_PUBLICABLE'), {
    ...sinSesionGuardada,
    global: { headers: { Authorization: autorizacion } },
  })
  const sesion = await usuario.auth.getUser(autorizacion.replace(/^Bearer /i, ''))
  if (sesion.error) return error(401, 'Hay que iniciar sesión')

  const { data: prenda } = await usuario
    .from('prendas')
    .select('foto, color, tipo')
    .eq('id', id)
    .maybeSingle<{ foto: string | null; color: string | null; tipo: string | null }>()
  if (!prenda?.foto) return error(404, 'No se encuentra la foto de la prenda')
  if (prenda.tipo) return error(409, 'La prenda ya está analizada')

  const { data: foto } = await usuario.storage.from('fotos').download(prenda.foto)
  if (!foto) return error(404, 'No se encuentra la foto de la prenda')

  let analisis
  try {
    analisis = await analizarFoto(foto, variable('GROQ_API_KEY'))
  } catch (e) {
    if (e instanceof LimiteAgotado) {
      return error(429, 'Se ha llegado al límite de análisis. Prueba más tarde.')
    }
    console.error(e)
    return error(502, 'No se ha podido analizar la foto. Prueba más tarde.')
  }

  // Los tokens se han gastado aunque la respuesta no valga.
  const servidor = createClient(url, variable('SUPABASE_SECRET_KEY'), sinSesionGuardada)
  const uso = await servidor
    .from('uso_llm')
    .insert({ user_id: sesion.data.user.id, modelo: MODELO, tokens: analisis.tokens })
  if (uso.error) console.error('No se han podido apuntar los tokens', uso.error)

  const resultado = validarAnalisis(analisis.respuesta)
  if (!resultado.ok) {
    console.error('Respuesta no válida del LLM', resultado.errores)
    return error(502, 'No se ha podido analizar la foto. Prueba más tarde.')
  }

  const { tipo, color, colorSecundario, temporadas, estilos } = resultado.valor
  const guardado = await usuario
    .from('prendas')
    .update({
      tipo,
      color: prenda.color ?? color, // El color que indicó la persona manda.
      color_secundario: colorSecundario ?? null,
      temporadas,
      estilos,
    })
    .eq('id', id)
  if (guardado.error) {
    console.error(guardado.error)
    return error(500, 'No se ha podido guardar el análisis. Prueba más tarde.')
  }
  return Response.json({ ok: true })
}
