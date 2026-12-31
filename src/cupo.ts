// Lo que queda de un servicio gratuito, que se reparte entre todos.
export type Cupo = {
  quedan: number // Peticiones o búsquedas, aproximadas.
  parte: number // De 0 a 1, lo que queda de lo que antes se acaba.
  tokens?: { quedan: number; total: number; tuyos: number } // Los tuyos, en las últimas 24 horas.
  espera?: number // Si no queda, los segundos hasta poder pedir otra vez.
}

export type NombreCupo = 'outfits' | 'prendas' | 'busquedas'
export type Cupos = { [nombre in NombreCupo]?: Cupo } // Falta el que no se haya podido saber.

const POCO = 0.2
const BUSQUEDAS_POR_PETICION = 3

export function estaAgotado(nombre: NombreCupo, { quedan }: Cupo): boolean {
  return quedan < (nombre === 'busquedas' ? BUSQUEDAS_POR_PETICION : 1)
}

export function avisoDeCupo(nombre: NombreCupo, cupo: Cupo): string | undefined {
  const { quedan, parte, espera } = cupo
  if (nombre === 'busquedas') {
    if (estaAgotado(nombre, cupo)) return 'Se han agotado las búsquedas en tiendas de este mes.'
    return parte < POCO ? `Quedan pocas búsquedas en tiendas este mes: ${quedan}.` : undefined
  }
  if (estaAgotado(nombre, cupo)) {
    const cuando = espera === undefined ? 'más tarde' : `en ${duracion(espera)}`
    return `Se ha agotado la IA gratuita, que es para todos. Vuelve ${cuando}.`
  }
  if (parte >= POCO) return undefined
  return `Queda poca IA gratuita, que es para todos: ${peticiones(quedan)}.`
}

export const peticiones = (n: number) => (n === 1 ? '1 petición' : `unas ${n} peticiones`)

export function duracion(segundos: number): string {
  const minutos = Math.max(5, Math.ceil(segundos / 300) * 5)
  if (minutos < 60) return `unos ${minutos} minutos`
  const horas = Math.ceil(segundos / 3600)
  return horas === 1 ? 'una hora' : `unas ${horas} horas`
}
