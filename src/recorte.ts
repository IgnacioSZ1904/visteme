// La parte de una foto que se usa, en fracciones de su ancho y su alto.
export type Recorte = { x: number; y: number; ancho: number; alto: number }
export type Foto = { url: string; recorte?: Recorte } // Sin recorte, entera.

export const ESQUINAS = ['arriba izquierda', 'arriba derecha', 'abajo izquierda', 'abajo derecha'] as const
export type Esquina = (typeof ESQUINAS)[number]

export const ENTERA: Recorte = { x: 0, y: 0, ancho: 1, alto: 1 }
const MINIMO = 0.1

export class SinRecorte extends Error {
  constructor() {
    super('La tienda no deja copiar esta foto y no se puede recortar. Úsala entera o elige otra.')
  }
}

const entre = (valor: number, minimo: number, maximo: number) =>
  Math.min(Math.max(valor, minimo), maximo)

// Arrastra una esquina, o el recuadro entero, sin salirse de la foto.
export function arrastrar(r: Recorte, parte: Esquina | 'todo', dx: number, dy: number): Recorte {
  if (parte === 'todo') {
    return { ...r, x: entre(r.x + dx, 0, 1 - r.ancho), y: entre(r.y + dy, 0, 1 - r.alto) }
  }
  const derecha = r.x + r.ancho
  const abajo = r.y + r.alto
  const x = parte.endsWith('izquierda') ? entre(r.x + dx, 0, derecha - MINIMO) : r.x
  const y = parte.startsWith('arriba') ? entre(r.y + dy, 0, abajo - MINIMO) : r.y
  return {
    x,
    y,
    ancho: (parte.endsWith('derecha') ? entre(derecha + dx, r.x + MINIMO, 1) : derecha) - x,
    alto: (parte.startsWith('abajo') ? entre(abajo + dy, r.y + MINIMO, 1) : abajo) - y,
  }
}

export function esRecorte(valor: unknown): valor is Recorte {
  const { x, y, ancho, alto } = (valor ?? {}) as Record<string, unknown>
  const cabe = (inicio: unknown, largo: unknown) =>
    typeof inicio === 'number' &&
    typeof largo === 'number' &&
    inicio >= 0 &&
    largo >= MINIMO / 2 &&
    inicio + largo <= 1.001 // Los decimales pueden pasarse un poco.
  return cabe(x, ancho) && cabe(y, alto)
}
