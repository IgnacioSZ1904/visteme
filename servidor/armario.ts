import type { SupabaseClient } from '@supabase/supabase-js'
import { type Publico, TIPOS } from '../src/prenda.js'
import type { PrendaElegible } from './groq.js'

export const MAXIMO = 80 // Con más, la petición no cabe en el límite por minuto de Groq.

export type Elegible = PrendaElegible & { id: string; para: Publico | null }

// Las prendas completas y sin archivar, con los gustos de la persona.
export async function leerArmario(cliente: SupabaseClient) {
  const [armario, perfil] = await Promise.all([
    cliente
      .from('prendas')
      .select(
        'id, para, tipo, color, color_secundario, marca, modelo, detalle, temporadas, estilos, valoracion, nota, usos(dia)',
      )
      .eq('archivada', false)
      .not('temporadas', 'is', null)
      .overrideTypes<Elegible[], { merge: false }>(),
    cliente.from('perfiles').select('altura, ajuste').maybeSingle(),
  ])
  if (armario.error || perfil.error) {
    console.error(armario.error ?? perfil.error)
    return undefined
  }
  return {
    prendas: armario.data,
    altura: perfil.data?.altura as number | null | undefined,
    ajuste: perfil.data?.ajuste as string | null | undefined,
  }
}

// Como mucho, tantas prendas como se diga, al azar y con todas las zonas representadas.
export function repartir<T extends PrendaElegible>(prendas: T[], maximo: number): T[] {
  if (prendas.length <= maximo) return prendas
  const turnos = new Map<string, number>()
  return prendas
    .map((prenda) => ({ prenda, azar: Math.random() }))
    .sort((a, b) => a.azar - b.azar)
    .map(({ prenda }) => {
      const zona = TIPOS[prenda.tipo]
      const turno = turnos.get(zona) ?? 0
      turnos.set(zona, turno + 1)
      return { prenda, turno }
    })
    .sort((a, b) => a.turno - b.turno)
    .slice(0, maximo)
    .map(({ prenda }) => prenda)
}
