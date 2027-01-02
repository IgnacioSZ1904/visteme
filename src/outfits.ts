import { llamar } from './llamar.ts'
import type { Outfit, Plan } from './outfit.ts'
import { recordado, recordar } from './recordar.ts'

export function pedirOutfits(plan: Plan, fija?: string) {
  return llamar<{ outfits: Outfit[] }>(
    '/api/outfits',
    { plan, fija },
    'No se ha podido generar el conjunto. Prueba más tarde.',
  )
}

const clave = (usuario: string) => `outfits-${usuario}`

export const recordarOutfits = (usuario: string, outfits: Outfit[]) =>
  recordar(clave(usuario), outfits)

export const ultimosOutfits = (usuario: string) => recordado<Outfit>(clave(usuario))
