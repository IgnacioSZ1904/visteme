import { llamar } from './llamar.ts'
import type { Outfit, Plan } from './outfit.ts'

export function pedirOutfits(plan: Plan, fija?: string) {
  return llamar<{ outfits: Outfit[] }>(
    '/api/outfits',
    { plan, fija },
    'No se ha podido pedir el outfit. Prueba más tarde.',
  )
}

const clave = (usuario: string) => `outfits-${usuario}`

// Las últimas propuestas se quedan en el móvil, para no gastar otra petición al volver.
export function recordarOutfits(usuario: string, outfits: Outfit[]) {
  try {
    localStorage.setItem(clave(usuario), JSON.stringify(outfits))
  } catch (error) {
    console.error(error) // Sin espacio o en modo privado: solo se pierden al cerrar.
  }
}

export function ultimosOutfits(usuario: string): Outfit[] {
  try {
    return JSON.parse(localStorage.getItem(clave(usuario)) ?? '[]') as Outfit[]
  } catch {
    return []
  }
}
