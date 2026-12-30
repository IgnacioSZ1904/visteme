import type { Tipo } from './prenda.js'

// Una prenda a la venta y con cuáles de las suyas combina.
export type Sugerencia = {
  tipo: Tipo
  nombre: string
  tienda: string
  enlace: string
  foto: string
  motivo: string
  combina: string[] // Ids de las prendas.
}

export const SUGERENCIAS = 3
