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

// Lo que introduce el usuario: foto y talla, o modelo, talla y color.
export type Alta = {
  talla: string
  foto?: string
  modelo?: string
  color?: Color
}

// Lo que propone el LLM a partir de la foto o de la descripción.
export type Analisis = {
  tipo: Tipo
  color: Color
  colorSecundario?: Color
  temporadas: Temporada[]
  estilos: Estilo[]
}

export type Prenda = Alta & Partial<Analisis>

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
  foto?: string
  modelo?: string
  color?: string
}): Resultado<Alta> {
  const talla = datos.talla?.trim() ?? ''
  const modelo = datos.modelo?.trim() || undefined
  const foto = datos.foto || undefined
  const color = esColor(datos.color) ? datos.color : undefined
  const errores: Record<string, string> = {}

  if (!talla) errores.talla = 'Falta la talla'
  if (!foto && !modelo) errores.modelo = 'Sin foto hace falta el modelo'
  if (!foto && !color) errores.color = 'Sin foto hace falta el color'
  if (datos.color && !color) errores.color = 'El color no está en la lista'

  if (Object.keys(errores).length > 0) return { ok: false, errores }
  return { ok: true, valor: { talla, foto, modelo, color } }
}

export function validarAnalisis(datos: unknown): Resultado<Analisis> {
  const { tipo, color, colorSecundario, temporadas, estilos } = (datos ?? {}) as Record<
    string,
    unknown
  >
  const errores: Record<string, string> = {}

  if (!esTipo(tipo)) errores.tipo = 'El tipo no está en la lista'
  if (!esColor(color)) errores.color = 'El color no está en la lista'
  if (colorSecundario != null && !esColor(colorSecundario)) {
    errores.colorSecundario = 'El color secundario no está en la lista'
  }
  if (!esListaDe(temporadas, TEMPORADAS)) errores.temporadas = 'Hay temporadas que no valen o faltan'
  if (!esListaDe(estilos, ESTILOS)) errores.estilos = 'Hay estilos que no valen o faltan'

  if (Object.keys(errores).length > 0) return { ok: false, errores }
  const analisis = { tipo, color, temporadas, estilos } as Analisis
  if (colorSecundario != null) analisis.colorSecundario = colorSecundario as Color
  return { ok: true, valor: analisis }
}

// El color que indicó el usuario manda sobre el que propone el LLM.
export function completarPrenda(alta: Alta, analisis: Analisis): Prenda {
  return { ...alta, ...analisis, color: alta.color ?? analisis.color }
}

export function estaPendiente(prenda: Prenda): boolean {
  return prenda.tipo === undefined
}
