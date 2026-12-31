import { createClient, type SupabaseClient } from '@supabase/supabase-js'

export const SIN_SESION_GUARDADA = { auth: { persistSession: false, autoRefreshToken: false } }

export function variable(nombre: string): string {
  const valor = process.env[nombre]
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}`)
  return valor
}

export function error(estado: number, mensaje: string, mas: object = {}) {
  return Response.json({ error: mensaje, ...mas }, { status: estado })
}

// El cliente actúa con la sesión de la persona, así que solo llega a sus prendas.
export async function identificar(
  request: Request,
): Promise<{ id: string; cliente: SupabaseClient } | undefined> {
  const autorizacion = request.headers.get('authorization') ?? ''
  const cliente = createClient(
    variable('VITE_SUPABASE_URL'),
    variable('VITE_SUPABASE_CLAVE_PUBLICABLE'),
    { ...SIN_SESION_GUARDADA, global: { headers: { Authorization: autorizacion } } },
  )
  const { data, error } = await cliente.auth.getUser(autorizacion.replace(/^Bearer /i, ''))
  return error ? undefined : { id: data.user.id, cliente }
}
