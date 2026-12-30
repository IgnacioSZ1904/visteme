import { type Estilo, type Prenda, TIPOS, type Zona } from './prenda.js'

export type Outfit = { prendas: string[]; motivo: string } // Ids de las prendas.
export type Plan = Estilo | undefined // Sin plan, da igual.

export const PROPUESTAS = 3

const zonaDe = ({ tipo }: Pick<Prenda, 'tipo'>): Zona | undefined => tipo && TIPOS[tipo]

type ConTipo = Pick<Prenda, 'tipo'>

// Lo que falta en el armario para poder vestirse, o undefined si se puede.
export function queFalta(prendas: ConTipo[]): string | undefined {
  const zonas = new Set(prendas.map(zonaDe))
  if (zonas.has('cuerpo entero') || (zonas.has('arriba') && zonas.has('abajo'))) return undefined
  if (zonas.has('arriba')) return 'algo de abajo, como un pantalón o una falda'
  if (zonas.has('abajo')) return 'algo de arriba, como una camiseta o una camisa'
  return 'algo de arriba y algo de abajo, o un vestido o un mono'
}

// Las prendas que pueden ir con la fijada, ella incluida.
export function compatibles<T extends ConTipo>(prendas: T[], fija: T): T[] {
  const suya = zonaDe(fija)
  if (suya === 'accesorio') return prendas
  const incompatibles: (Zona | undefined)[] =
    suya === 'cuerpo entero'
      ? ['cuerpo entero', 'arriba', 'abajo']
      : suya === 'arriba' || suya === 'abajo'
        ? [suya, 'cuerpo entero']
        : [suya]
  return prendas.filter((p) => p === fija || !incompatibles.includes(zonaDe(p)))
}

// Se puede salir a la calle con ello: ni falta ni se repite nada, salvo accesorios.
export function esConjunto(prendas: ConTipo[], hayCalzado: boolean): boolean {
  const cuantas = (zona: Zona) => prendas.filter((p) => zonaDe(p) === zona).length
  const entero = cuantas('cuerpo entero')
  const separado = cuantas('arriba') === 1 && cuantas('abajo') === 1 && entero === 0
  const deUnaPieza = entero === 1 && cuantas('arriba') === 0 && cuantas('abajo') === 0
  return (
    (separado || deUnaPieza) && cuantas('abrigo') <= 1 && cuantas('calzado') === (hayCalzado ? 1 : 0)
  )
}
