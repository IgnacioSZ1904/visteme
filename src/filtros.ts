import { type Prenda, TIPOS } from './prenda.ts'

// Cadena vacía: sin filtrar por ese dato.
export type Filtros = { texto: string; zona: string; color: string; temporada: string; estilo: string }

export const SIN_FILTROS: Filtros = { texto: '', zona: '', color: '', temporada: '', estilo: '' }

// Sin mayúsculas ni tildes, para que «pantalon» encuentre «pantalón».
const normalizar = (texto: string) =>
  texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export function filtrar<T extends Prenda>(prendas: T[], filtros: Filtros): T[] {
  const { zona, color, temporada, estilo } = filtros
  const palabras = normalizar(filtros.texto).split(/\s+/).filter(Boolean)

  return prendas.filter((p) => {
    if (zona && (!p.tipo || TIPOS[p.tipo] !== zona)) return false
    if (color && p.color !== color && p.colorSecundario !== color) return false
    if (temporada && !p.temporadas?.some((t) => t === temporada)) return false
    if (estilo && !p.estilos?.some((e) => e === estilo)) return false

    const ficha = normalizar(
      [p.tipo, p.marca, p.modelo, p.detalle, p.color, p.colorSecundario].filter(Boolean).join(' '),
    )
    return palabras.every((palabra) => ficha.includes(palabra))
  })
}
