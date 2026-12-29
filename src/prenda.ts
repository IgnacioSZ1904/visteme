export const ZONAS = ['arriba', 'abajo', 'cuerpo entero', 'abrigo', 'calzado', 'accesorio'] as const
export type Zona = (typeof ZONAS)[number]

// Cada tipo de prenda y la zona del cuerpo que cubre.
export const TIPOS = {
  camiseta: 'arriba',
  camisa: 'arriba',
  polo: 'arriba',
  jersey: 'arriba',
  sudadera: 'arriba',
  vaquero: 'abajo',
  pantalón: 'abajo',
  'pantalón corto': 'abajo',
  chándal: 'abajo',
  falda: 'abajo',
  vestido: 'cuerpo entero',
  mono: 'cuerpo entero',
  chaqueta: 'abrigo',
  americana: 'abrigo',
  abrigo: 'abrigo',
  zapatillas: 'calzado',
  zapatos: 'calzado',
  botas: 'calzado',
  sandalias: 'calzado',
  cinturón: 'accesorio',
  gorra: 'accesorio',
  gorro: 'accesorio',
  bufanda: 'accesorio',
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

// Lo que introduce el usuario: marca y modelo o, si no los sabe, tipo y descripción.
export type Alta = {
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

function esListaDe<T>(valor: unknown, permitidos: readonly T[]): valor is T[] {
  return Array.isArray(valor) && valor.length > 0 && valor.every((v) => permitidos.includes(v))
}

export function validarAlta(datos: {
  talla?: string
  color?: string
  marca?: string
  modelo?: string
  tipo?: string
  detalle?: string
}): Resultado<Alta> {
  const limpio = (texto?: string) => texto?.trim() || undefined
  const talla = limpio(datos.talla)
  const marca = limpio(datos.marca)
  const modelo = limpio(datos.modelo)
  const detalle = limpio(datos.detalle)
  const { color, tipo } = datos
  const errores: Record<string, string> = {}

  if (!talla) errores.talla = 'Falta la talla'
  if (!esColor(color)) errores.color = 'Falta el color'
  if (tipo === undefined) {
    if (!marca) errores.marca = 'Falta la marca'
    if (!modelo) errores.modelo = 'Falta el modelo'
  } else if (!esTipo(tipo)) {
    errores.tipo = 'Falta el tipo de prenda'
  }
  if (tipo !== undefined && !detalle) errores.detalle = 'Falta la descripción'

  if (Object.keys(errores).length > 0) return { ok: false, errores }
  return { ok: true, valor: { talla, color, marca, modelo, tipo, detalle } as Alta }
}

// Todos los datos de una prenda ya guardada, tal como salen del formulario.
export type Ficha = Omit<Prenda, 'fotoUrl'>

// Una prenda pendiente se puede corregir sin rellenar a mano lo que completa el LLM.
export function validarFicha(
  datos: { [campo in 'talla' | 'color' | 'marca' | 'modelo' | 'tipo' | 'detalle']: string } & {
    colorSecundario: string
    temporadas: unknown[]
    estilos: unknown[]
    valoracion?: string
    nota?: string
  },
  pendiente: boolean,
): Resultado<Ficha> {
  const { talla, color, marca, modelo, tipo, detalle, temporadas, estilos } = datos
  const conModelo = Boolean(marca.trim() || modelo.trim())
  const alta = validarAlta(
    conModelo ? { talla, color, marca, modelo } : { talla, color, tipo, detalle },
  )
  const sigueSinCompletar = pendiente && temporadas.length === 0 && estilos.length === 0
  const analisis = sigueSinCompletar
    ? { ok: true as const, valor: { tipo: esTipo(tipo) ? tipo : undefined } }
    : validarAnalisis({ tipo, temporadas, estilos })

  if (!alta.ok || !analisis.ok) {
    const errores = { ...(alta.ok ? {} : alta.errores), ...(analisis.ok ? {} : analisis.errores) }
    return { ok: false, errores }
  }
  const valoracion = [1, 2, 3, 4, 5].find((n) => String(n) === datos.valoracion)
  return {
    ok: true,
    valor: {
      ...alta.valor,
      ...analisis.valor,
      detalle: detalle.trim() || undefined,
      colorSecundario: esColor(datos.colorSecundario) ? datos.colorSecundario : undefined,
      valoracion,
      nota: valoracion ? datos.nota?.trim() || undefined : undefined,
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
export type Busqueda = Pick<Prenda, 'marca' | 'modelo' | 'tipo' | 'detalle' | 'color'>

// El texto con el que se busca su foto: marca y modelo o, si no se saben, la descripción.
export function textoDeBusqueda({ marca, modelo, tipo, detalle, color }: Busqueda): string {
  const partes = marca && modelo ? [marca, modelo] : [tipo ?? modelo, detalle]
  return [...partes, color].filter(Boolean).join(' ')
}

// Le faltan los datos que completa el LLM.
export function estaPendiente(prenda: Prenda): boolean {
  return prenda.temporadas === undefined
}
