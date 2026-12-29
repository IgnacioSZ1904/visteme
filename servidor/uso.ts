import { createClient } from '@supabase/supabase-js'
import { SIN_SESION_GUARDADA, variable } from './comun.js'

// Apunta los tokens gastados. Se gastan aunque la respuesta no valga.
export async function apuntarTokens(usuario: string, modelo: string, tokens: number) {
  const servidor = createClient(
    variable('VITE_SUPABASE_URL'),
    variable('SUPABASE_SECRET_KEY'),
    SIN_SESION_GUARDADA,
  )
  const { error } = await servidor.from('uso_llm').insert({ user_id: usuario, modelo, tokens })
  if (error) console.error('No se han podido apuntar los tokens', error)
}
