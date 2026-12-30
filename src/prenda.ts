export const ZONAS = ['arriba', 'abajo', 'cuerpo entero', 'abrigo', 'calzado', 'accesorio'] as const
export type Zona = (typeof ZONAS)[number]

// Cada tipo de prenda y la zona del cuerpo que cubre.
export const TIPOS = {
  camiseta: 'arriba',
  camisa: 'arriba',
  polo: 'arriba',
  jersey: 'arriba',
  sudadera: 'arriba',
  blusa: 'arriba',
  top: 'arriba',
  'camiseta de tirantes': 'arriba',
  body: 'arriba',
  vaquero: 'abajo',
  pantalón: 'abajo',
  'pantalón de vestir': 'abajo',
  'pantalón corto': 'abajo',
  leggings: 'abajo',
  chándal: 'abajo',
  falda: 'abajo',
  vestido: 'cuerpo entero',
  mono: 'cuerpo entero',
  chaqueta: 'abrigo',
  americana: 'abrigo',
  abrigo: 'abrigo',
  cazadora: 'abrigo',
  plumífero: 'abrigo',
  parka: 'abrigo',
  gabardina: 'abrigo',
  cortavientos: 'abrigo',
  cárdigan: 'abrigo',
  chaleco: 'abrigo',
  zapatillas: 'calzado',
  zapatos: 'calzado',
  botas: 'calzado',
  sandalias: 'calzado',
  mocasines: 'calzado',
  botines: 'calzado',
  tacones: 'calzado',
  bailarinas: 'calzado',
  chanclas: 'calzado',
  cinturón: 'accesorio',
  gorra: 'accesorio',
  gorro: 'accesorio',
  bufanda: 'accesorio',
  pañuelo: 'accesorio',
  guantes: 'accesorio',
  sombrero: 'accesorio',
  corbata: 'accesorio',
  bolso: 'accesorio',
  mochila: 'accesorio',
  'gafas de sol': 'accesorio',
  medias: 'accesorio',
} as const satisfies Record<string, Zona>
export type Tipo = keyof typeof TIPOS

export const COLORES = [
  'negro',
  'blanco',
  'gris',
  'beige',
  'marrón',
  'azul marino',
  'azul',
  'celeste',
  'verde',
  'verde oliva',
  'amarillo',
  'naranja',
  'rojo',
  'burdeos',
  'rosa',
  'morado',
] as const
export type Color = (typeof COLORES)[number]

export const TEMPORADAS = ['primavera', 'verano', 'otoño', 'invierno'] as const
export type Temporada = (typeof TEMPORADAS)[number]

export const ESTILOS = ['casual', 'elegante', 'deporte', 'fiesta'] as const
export type Estilo = (typeof ESTILOS)[number]

export const PUBLICOS = ['hombre', 'mujer', 'niño', 'niña'] as const
export type Publico = (typeof PUBLICOS)[number]

// Lo que introduce el usuario: para quién es, el tipo y marca y modelo o, si no los sabe, descripción.
export type Alta = {
  para?: Publico // Las primeras prendas se guardaron sin él, y también sin tipo.
  talla: string
  color: Color
  marca?: string
  modelo?: string
  tipo?: Tipo
  detalle?: string
}

// Lo que propone el LLM a partir del texto.
export type Analisis = {
  tipo: Tipo
  temporadas: Temporada[]
  estilos: Estilo[]
}

export type Prenda = Alta &
  Partial<Analisis> & {
    colorSecundario?: Color
    fotoUrl?: string
    valoracion?: number // Cómo le queda, de 1 a 5 estrellas.
    nota?: string // Por qué.
  }

export type Resultado<T> =
  | { ok: true; valor: T }
  | { ok: false; errores: Record<string, string> }

function esTipo(valor: unknown): valor is Tipo {
  return typeof valor === 'string' && Object.hasOwn(TIPOS, valor)
}

function esColor(valor: unknown): valor is Color {
  return COLORES.includes(valor as Color)
}

function esPublico(valor: unknown): valor is Publico {
  return PUBLICOS.includes(valor as Publico)
}

function esListaDe<T>(valor: unknown, permitidos: readonly T[]): valor is T[] {
  return Array.isArray(valor) && valor.length > 0 && valor.every((v) => permitidos.includes(v))
}

type Textos<T extends string> = { [campo in T]: string }
type Basicos = Textos<'talla' | 'color' | 'marca' | 'modelo' | 'detalle'>

// Lo obligatorio al añadir y al editar. Con modelo hace falta la marca; sin él, la descripción.
function faltanBasicos(datos: Basicos, conModelo: boolean): Record<string, string> {
  const errores: Record<string, string> = {}
  if (!datos.talla.trim()) errores.talla = 'Falta la talla'
  if (!esColor(datos.color)) errores.color = 'Falta el color'
  if (conModelo) {
    if (!datos.marca.trim()) errores.marca = 'Falta la marca'
    if (!datos.modelo.trim()) errores.modelo = 'Falta el modelo'
  } else if (!datos.detalle.trim()) {
    errores.detalle = 'Falta la descripción'
  }
  return errores
}

export function validarAlta(
  datos: Basicos & Textos<'para' | 'tipo'>,
  conModelo: boolean,
): Resultado<Alta> {
  const { para, tipo, color } = datos
  const errores = faltanBasicos(datos, conModelo)
  if (!esPublico(para)) errores.para = 'Falta para quién es'
  if (!esTipo(tipo)) errores.tipo = 'Falta el tipo de prenda'
  if (Object.keys(errores).length > 0) return { ok: false, errores }

  const texto = conModelo
    ? { marca: datos.marca.trim(), modelo: datos.modelo.trim() }
    : { detalle: datos.detalle.trim() }
  return { ok: true, valor: { para, tipo, talla: datos.talla.trim(), color, ...texto } as Alta }
}

// Todos los datos de una prenda ya guardada, tal como salen del formulario.
export type Ficha = Omit<Prenda, 'fotoUrl'>

// Una prenda pendiente se puede corregir sin rellenar a mano lo que completa el LLM.
export function validarFicha(
  datos: Basicos & {
    tipo: string
    para: string
    colorSecundario: string
    temporadas: unknown[]
    estilos: unknown[]
    valoracion?: string
    nota?: string
  },
  pendiente: boolean,
): Resultado<Ficha> {
  const { para, tipo, temporadas, estilos } = datos
  const limpio = (texto?: string) => texto?.trim() || undefined
  const conModelo = Boolean(datos.marca.trim() || datos.modelo.trim())
  const faltan = faltanBasicos(datos, conModelo)
  if (!conModelo && !esTipo(tipo)) faltan.tipo = 'Falta el tipo de prenda'
  const sigueSinCompletar = pendiente && temporadas.length === 0 && estilos.length === 0
  const analisis = sigueSinCompletar
    ? { ok: true as const, valor: { tipo: esTipo(tipo) ? tipo : undefined } }
    : validarAnalisis({ tipo, temporadas, estilos })

  const errores = { ...faltan, ...(analisis.ok ? {} : analisis.errores) }
  if (!analisis.ok || Object.keys(errores).length > 0) return { ok: false, errores }

  const valoracion = [1, 2, 3, 4, 5].find((n) => String(n) === datos.valoracion)
  return {
    ok: true,
    valor: {
      ...analisis.valor,
      para: esPublico(para) ? para : undefined,
      talla: datos.talla.trim(),
      color: datos.color as Color,
      marca: limpio(datos.marca),
      modelo: limpio(datos.modelo),
      detalle: limpio(datos.detalle),
      colorSecundario: esColor(datos.colorSecundario) ? datos.colorSecundario : undefined,
      valoracion,
      nota: valoracion ? limpio(datos.nota) : undefined,
    },
  }
}

export function validarAnalisis(datos: unknown): Resultado<Analisis> {
  const { tipo, temporadas, estilos } = (datos ?? {}) as Record<string, unknown>
  const errores: Record<string, string> = {}

  if (!esTipo(tipo)) errores.tipo = 'El tipo no está en la lista'
  if (!esListaDe(temporadas, TEMPORADAS)) errores.temporadas = 'Hay temporadas que no valen o faltan'
  if (!esListaDe(estilos, ESTILOS)) errores.estilos = 'Hay estilos que no valen o faltan'

  if (Object.keys(errores).length > 0) return { ok: false, errores }
  return { ok: true, valor: { tipo, temporadas, estilos } as Analisis }
}

// Lo que hace falta para buscar la foto de una prenda.
export type Busqueda = Pick<Prenda, 'para' | 'marca' | 'modelo' | 'tipo' | 'detalle' | 'color'>

// El texto con el que se busca su foto, con marca y modelo o, si no se saben, la descripción.
export function textoDeBusqueda({ para, marca, modelo, tipo, detalle, color }: Busqueda): string {
  const partes = marca && modelo ? [tipo, marca, modelo] : [tipo ?? modelo, detalle]
  return [...partes, color, para].filter(Boolean).join(' ')
}

// Le faltan los datos que completa el LLM.
export function estaPendiente(prenda: Prenda): boolean {
  return prenda.temporadas === undefined
}
