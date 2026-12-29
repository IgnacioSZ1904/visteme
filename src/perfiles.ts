import type { Ajuste, Perfil } from './perfil.ts'
import { supabase } from './supabase.ts'

type Fila = {
  altura: number | null
  talla_arriba: string | null
  talla_abajo: string | null
  talla_calzado: string | null
  ajuste: Ajuste | null
}

export async function cargarPerfil(): Promise<Perfil> {
  const { data, error } = await supabase
    .from('perfiles')
    .select('altura, talla_arriba, talla_abajo, talla_calzado, ajuste')
    .maybeSingle()
    .overrideTypes<Fila, { merge: false }>()
  if (error) throw error

  return {
    altura: data?.altura ?? undefined,
    tallaArriba: data?.talla_arriba ?? undefined,
    tallaAbajo: data?.talla_abajo ?? undefined,
    tallaCalzado: data?.talla_calzado ?? undefined,
    ajuste: data?.ajuste ?? undefined,
  }
}

export async function guardarPerfil(perfil: Perfil): Promise<void> {
  const { data } = await supabase.auth.getSession()
  const { error } = await supabase.from('perfiles').upsert({
    user_id: data.session?.user.id,
    altura: perfil.altura ?? null,
    talla_arriba: perfil.tallaArriba ?? null,
    talla_abajo: perfil.tallaAbajo ?? null,
    talla_calzado: perfil.tallaCalzado ?? null,
    ajuste: perfil.ajuste ?? null,
  })
  if (error) throw error
}
