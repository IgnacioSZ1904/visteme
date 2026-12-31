import { createClient } from '@supabase/supabase-js'
import { SIN_SESION_GUARDADA, variable } from './comun.js'

// Con todos los permisos: solo para lo que la persona no puede hacer con su sesión.
export const conPermisos = () =>
  createClient(
    variable('VITE_SUPABASE_URL'),
    variable('SUPABASE_SECRET_KEY'),
    SIN_SESION_GUARDADA,
  )

// Apunta los tokens gastados. Se gastan aunque la respuesta no valga.
export async function apuntarTokens(usuario: string, modelo: string, tokens: number) {
  const { error } = await conPermisos()
    .from('uso_llm')
    .insert({ user_id: usuario, modelo, tokens })
  if (error) console.error('No se han podido apuntar los tokens', error)
}

export type Gasto = { creada: string; user_id: string | null; modelo: string; tokens: number }

// Los de todos: que no salgan del servidor con su dueño.
export async function gastosRecientes(desde: Date): Promise<Gasto[] | undefined> {
  const { data, error } = await conPermisos()
    .from('uso_llm')
    .select('creada, user_id, modelo, tokens')
    .gte('creada', desde.toISOString())
    .order('creada')
    .overrideTypes<Gasto[], { merge: false }>()
  if (error) console.error('No se ha podido leer el gasto', error)
  return data ?? undefined
}
