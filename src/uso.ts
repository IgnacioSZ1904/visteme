import { type Prenda, TIPOS } from './prenda.js'

export const DIAS_AVISO = 7

type ConUsos = { usos: string[] } // Los días que se ha puesto, como 2026-12-30.

// Sin zona horaria, la del móvil.
export const hoy = (timeZone?: string) => new Date().toLocaleDateString('sv-SE', { timeZone })

export function ultimoUso({ usos }: ConUsos): string | undefined {
  return usos.toSorted().at(-1)
}

export function haceCuanto(dia: string, hoy: string): string {
  const dias = diasEntre(dia, hoy)
  if (dias <= 0) return 'hoy'
  return dias === 1 ? 'ayer' : `hace ${dias} días`
}

const diasEntre = (dia: string, hoy: string) =>
  Math.round((Date.parse(hoy) - Date.parse(dia)) / (24 * 60 * 60 * 1000))

// Lo que más se nota al repetir es lo de arriba o el cuerpo entero. En un outfit solo hay uno.
export function avisoDeRepetir(
  prendas: (Pick<Prenda, 'tipo'> & ConUsos)[],
  hoy: string,
): string | undefined {
  for (const prenda of prendas) {
    const { tipo } = prenda
    const dia = ultimoUso(prenda)
    if (!tipo || !dia || !['arriba', 'cuerpo entero'].includes(TIPOS[tipo])) continue
    if (diasEntre(dia, hoy) > DIAS_AVISO) continue
    const articulo = tipo.split(' ')[0].endsWith('a') ? 'la' : 'el'
    return `Llevaste ${articulo} ${tipo} ${haceCuanto(dia, hoy)}.`
  }
}

export function conUso<T extends ConUsos>(prenda: T, dia: string, puesta: boolean): T {
  const otros = prenda.usos.filter((d) => d !== dia)
  return { ...prenda, usos: puesta ? [...otros, dia] : otros }
}

export function estadisticas<T extends ConUsos & { archivada: boolean; valoracion?: number }>(
  prendas: T[],
) {
  const enUso = prendas.filter((p) => !p.archivada)
  const [primera] = enUso.toSorted((a, b) => b.usos.length - a.usos.length)
  return {
    prendas: enUso.length,
    dias: new Set(prendas.flatMap((p) => p.usos)).size,
    valoradas: enUso.filter((p) => p.valoracion !== undefined).length,
    masPuesta: primera?.usos.length > 0 ? primera : undefined,
  }
}
