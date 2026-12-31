import { strFromU8, strToU8, unzipSync, type Zippable, zipSync } from 'fflate'
import { type Perfil, validarPerfil } from './perfil.ts'
import { COLORES, ESTILOS, PUBLICOS, TEMPORADAS, TIPOS } from './prenda.ts'

// El archivo de la copia: un ZIP con los datos y, aparte, las fotos.
const DATOS = 'armario.json'
const VERSION = 1
const MAXIMO_DATOS = 10_000_000
export const MAXIMO_FOTO = 5_242_880 // El límite del almacén.
const MAXIMO_ARCHIVO = 300_000_000 // Más no cabe en la memoria de un móvil.

// Como en la base de datos, sin de quién es y con sus usos y el nombre de su foto en el ZIP.
export type PrendaCopiada = {
  id: string
  creada: string
  archivada: boolean
  para: string | null
  talla: string
  color: string
  color_secundario: string | null
  marca: string | null
  modelo: string | null
  detalle: string | null
  foto_url: string | null
  tipo: string | null
  temporadas: string[] | null
  estilos: string[] | null
  valoracion: number | null
  nota: string | null
  usos: string[]
  foto: string | null
}

export type Fotos = Record<string, Uint8Array>
export type Copia = { prendas: PrendaCopiada[]; perfil: Perfil; fotos: Fotos }

export class CopiaNoValida extends Error {}

export function empaquetar({ prendas, perfil, fotos }: Copia): Uint8Array {
  const datos = { app: 'visteme', version: VERSION, prendas, perfil }
  const archivos: Zippable = { [DATOS]: strToU8(JSON.stringify(datos, null, 2)) }
  // Las fotos ya están comprimidas.
  for (const [nombre, foto] of Object.entries(fotos)) archivos[nombre] = [foto, { level: 0 }]
  return zipSync(archivos)
}

// Comprueba el archivo entero antes de que se use nada. Las prendas que no valen se cuentan aparte.
export function desempaquetar(zip: Uint8Array): Copia & { ilegibles: number } {
  if (zip.length > MAXIMO_ARCHIVO) throw new CopiaNoValida()
  let archivos: Fotos
  let datos: Record<string, unknown>
  try {
    let total = 0
    archivos = unzipSync(zip, {
      filter: ({ name, originalSize }) => {
        if (originalSize > (name === DATOS ? MAXIMO_DATOS : MAXIMO_FOTO)) return false
        total += originalSize
        return total <= MAXIMO_ARCHIVO
      },
    })
    datos = JSON.parse(strFromU8(archivos[DATOS])) ?? {}
  } catch {
    throw new CopiaNoValida()
  }
  if (datos.app !== 'visteme' || datos.version !== VERSION || !Array.isArray(datos.prendas)) {
    throw new CopiaNoValida()
  }
  const prendas = datos.prendas.flatMap((dato) => leerPrenda(dato) ?? [])
  const fotos = Object.fromEntries(
    Object.entries(archivos).filter(([nombre, foto]) => nombre !== DATOS && esWebp(foto)),
  )
  const ilegibles = datos.prendas.length - prendas.length
  return { prendas, perfil: leerPerfil(datos.perfil), fotos, ilegibles }
}

function esWebp(foto: Uint8Array): boolean {
  return strFromU8(foto.subarray(0, 4)) === 'RIFF' && strFromU8(foto.subarray(8, 12)) === 'WEBP'
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/
const esFecha = (valor: unknown): valor is string =>
  typeof valor === 'string' && !Number.isNaN(Date.parse(valor))
const esDia = (valor: unknown) => esFecha(valor) && /^\d{4}-\d{2}-\d{2}$/.test(valor)

// Las mismas reglas que la base de datos, y las listas cerradas de la app.
function leerPrenda(dato: unknown): PrendaCopiada | undefined {
  const p = (dato ?? {}) as Record<string, unknown>
  const texto = (campo: string, maximo: number) => {
    const valor = p[campo]
    if (valor === null || valor === undefined) return null
    if (typeof valor !== 'string' || valor.length > maximo) throw new CopiaNoValida()
    return valor
  }
  const deLista = (campo: string, permitidos: readonly string[]) => {
    const valor = texto(campo, 80)
    if (valor !== null && !permitidos.includes(valor)) throw new CopiaNoValida()
    return valor
  }
  const lista = (campo: string, permitidos: readonly string[]) => {
    const valor = p[campo] ?? null
    if (valor === null) return null
    if (!Array.isArray(valor) || !valor.every((v) => permitidos.includes(v))) {
      throw new CopiaNoValida()
    }
    return valor as string[]
  }

  try {
    const prenda = {
      id: texto('id', 36) ?? '',
      creada: texto('creada', 40) ?? '',
      archivada: p.archivada === true,
      para: deLista('para', PUBLICOS),
      talla: texto('talla', 200) ?? '',
      color: deLista('color', COLORES) ?? '',
      color_secundario: deLista('color_secundario', COLORES),
      marca: texto('marca', 80),
      modelo: texto('modelo', 80),
      detalle: texto('detalle', 200),
      foto_url: texto('foto_url', 2000),
      tipo: deLista('tipo', Object.keys(TIPOS)),
      temporadas: lista('temporadas', TEMPORADAS),
      estilos: lista('estilos', ESTILOS),
      valoracion: (p.valoracion ?? null) as number | null,
      nota: texto('nota', 200),
      usos: [...new Set((p.usos ?? []) as string[])],
      foto: texto('foto', 200),
    }
    const vale =
      UUID.test(prenda.id) &&
      esFecha(prenda.creada) &&
      prenda.talla.trim() !== '' &&
      prenda.color !== '' &&
      (prenda.modelo !== null || prenda.tipo !== null) &&
      (prenda.foto_url === null || prenda.foto_url.startsWith('https://')) &&
      (prenda.valoracion === null || [1, 2, 3, 4, 5].includes(prenda.valoracion)) &&
      prenda.usos.every(esDia)
    return vale ? prenda : undefined
  } catch {
    return undefined
  }
}

function leerPerfil(dato: unknown): Perfil {
  const p = (dato ?? {}) as Record<string, unknown>
  const texto = (campo: string) => String(p[campo] ?? '').slice(0, 20)
  const resultado = validarPerfil({
    altura: texto('altura'),
    tallaArriba: texto('tallaArriba'),
    tallaAbajo: texto('tallaAbajo'),
    tallaCalzado: texto('tallaCalzado'),
    ajuste: texto('ajuste'),
  })
  return resultado.ok ? resultado.valor : {}
}
