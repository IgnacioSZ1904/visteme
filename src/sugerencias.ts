import { llamar } from './llamar.ts'
import type { Tipo } from './prenda.ts'
import { recordado, recordar } from './recordar.ts'
import type { Sugerencia } from './sugerencia.ts'

export function pedirSugerencias(tipo?: Tipo) {
  return llamar<{ sugerencias: Sugerencia[] }>(
    '/api/sugerencias',
    { tipo },
    'No se han podido buscar recomendaciones. Prueba más tarde.',
  )
}

const clave = (usuario: string) => `sugerencias-${usuario}`

export const recordarSugerencias = (usuario: string, sugerencias: Sugerencia[]) =>
  recordar(clave(usuario), sugerencias)

export const ultimasSugerencias = (usuario: string) => recordado<Sugerencia>(clave(usuario))
