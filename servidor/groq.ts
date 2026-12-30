import { PROPUESTAS } from '../src/outfit.js'
import { ESTILOS, TEMPORADAS, type Temporada, type Tipo, TIPOS, type Zona } from '../src/prenda.js'
import { DIAS_AVISO, haceCuanto, hoy, ultimoUso } from '../src/uso.js'

// Todo lo que depende del proveedor del LLM está en este archivo.
const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions'
export const MODELO = 'qwen/qwen3.8-27b'

const ESQUEMA = {
  type: 'object',
  properties: {
    tipo: { type: 'string', enum: Object.keys(TIPOS) },
    temporadas: { type: 'array', items: { type: 'string', enum: TEMPORADAS } },
    estilos: { type: 'array', items: { type: 'string', enum: ESTILOS } },
  },
  required: ['tipo', 'temporadas', 'estilos'],
  additionalProperties: false,
}

const INSTRUCCIONES = `Clasifica una prenda para un armario virtual. El usuario te da sus datos en JSON.
- tipo: el que más se parezca de la lista. Si los datos ya traen un tipo, repítelo.
- temporadas: solo aquellas en las que de verdad apetece llevarla en España. Piensa en el abrigo que da: algo grueso (abrigo, plumífero, lana, forro) es de otoño e invierno, nunca de verano; algo fino o corto (lino, tirantes, sandalias) es de primavera y verano. Marca las cuatro solo en prendas que no dependen del tiempo, como una camiseta básica, un vaquero o un cinturón.
- estilos: solo el uso principal, normalmente uno, y dos como mucho. En caso de duda, menos.
  - casual: para el día a día.
  - elegante: oficina, cenas o ceremonias. Camisas de vestir, americanas y zapatos.
  - deporte: solo ropa técnica o hecha para entrenar. Una camisa, unos zapatos o un vaquero nunca son deporte.
  - fiesta: solo prendas llamativas o de noche.
Ejemplos:
- Abrigo de lana: otoño e invierno; elegante.
- Camisa Oxford: primavera, verano y otoño; casual y elegante.
- Zapatos de vestir: primavera, otoño e invierno; elegante.
- Zapatillas de correr: las cuatro; deporte.
Usa lo que sepas de la marca y el modelo.`

export type Descripcion = {
  marca: string | null
  modelo: string | null
  color: string
  tipo: string | null
  detalle: string | null
}

export function clasificarPrenda(prenda: Descripcion, clave: string): Promise<Respuesta> {
  return preguntar(clave, {
    model: MODELO,
    temperature: 0,
    reasoning_effort: 'none',
    response_format: formato('prenda', ESQUEMA),
    messages: [
      { role: 'system', content: INSTRUCCIONES },
      { role: 'user', content: JSON.stringify(prenda) },
    ],
  })
}

export const MODELO_OUTFITS = 'openai/gpt-oss-120b'

const ESQUEMA_OUTFITS = {
  type: 'object',
  properties: {
    outfits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          prendas: { type: 'array', items: { type: 'integer' } },
          motivo: { type: 'string' },
        },
        required: ['prendas', 'motivo'],
        additionalProperties: false,
      },
    },
  },
  required: ['outfits'],
  additionalProperties: false,
}

const deZona = (zona: Zona) =>
  Object.entries(TIPOS)
    .filter(([, z]) => z === zona)
    .map(([tipo]) => tipo)
    .join(', ')

const INSTRUCCIONES_OUTFITS = `Eres estilista. Con la ropa de una persona que vive en España, propones qué ponerse hoy.
Recibes la fecha, la estación, su plan, sus gustos y sus prendas, una por línea:
número | tipo | color | marca, modelo o descripción | temporadas | estilos | cómo le queda, de 1 a 5, y por qué | última vez que se la puso
Propón ${PROPUESTAS} outfits distintos siempre que la ropa lo permita. Si no, menos.
Cada outfit lleva:
- una prenda de arriba (${deZona('arriba')}) y una de abajo (${deZona('abajo')}); o bien una de cuerpo entero (${deZona('cuerpo entero')}), sin nada más de arriba ni de abajo;
- un calzado (${deZona('calzado')}), si tiene alguno;
- como mucho una prenda de abrigo (${deZona('abrigo')}), si la estación o el plan lo piden;
- accesorios (${deZona('accesorio')}) solo si aportan algo.
Si te dan una prenda fijada, va en todos los outfits, aunque no sea de la estación, no encaje con el plan o le quede mal. Elige el resto para compensarlo y explícalo en el motivo.
Para elegir:
- Usa prendas cuyas temporadas incluyan la estación. Coge una de otra solo si falta algo para completar el conjunto, y que sea de la estación más cercana.
- Que abrigue lo que toca en la estación. En invierno, nada de sandalias, chanclas ni pantalón corto, salvo para hacer deporte.
- Que encaje con el plan. Si no hay plan, para el día a día.
- Que los colores combinen: como mucho uno o dos llamativos, y el resto neutros.
- No mezcles ropa de deporte con ropa elegante.
- Procura no repetir una prenda de arriba o de cuerpo entero que se haya puesto en los últimos ${DIAS_AVISO} días. Hazlo solo si no hay otra que funcione. El resto se puede repetir.
- Ten en cuenta cómo le queda cada prenda y por qué. Decide tú si una mal valorada merece la pena.
- Ten en cuenta su altura y si le gusta la ropa ajustada, normal o ancha.
En prendas, pon solo números de la lista. En motivo, explica en una o dos frases cortas por qué funciona, hablándole de tú, sin números de prenda ni mencionar su altura.`

export type PrendaElegible = {
  tipo: Tipo
  color: string
  color_secundario: string | null
  marca: string | null
  modelo: string | null
  detalle: string | null
  temporadas: string[]
  estilos: string[]
  valoracion: number | null
  nota: string | null
  usos: { dia: string }[]
}

const ESPANA = 'Europe/Madrid'

type Gustos = { plan?: string; altura?: number | null; ajuste?: string | null; fijada?: number }

function enUnaLinea(p: PrendaElegible, i: number): string {
  const ultimo = ultimoUso({ usos: p.usos.map((uso) => uso.dia) })
  const juntar = (partes: unknown[], union: string) => partes.filter(Boolean).join(union)
  return [
    i + 1,
    p.tipo,
    juntar([p.color, p.color_secundario], ' y '),
    juntar([p.marca, p.modelo, p.detalle], ' '),
    p.temporadas.length === TEMPORADAS.length ? 'todas' : p.temporadas.join(', '),
    p.estilos.join(', '),
    p.valoracion ? juntar([p.valoracion, p.nota], ': ') : 'sin valorar',
    ultimo ? haceCuanto(ultimo, hoy(ESPANA)) : 'sin usar',
  ].join(' | ')
}

// Por meses completos: el invierno son diciembre, enero y febrero.
const estacionDe = (mes: number): Temporada =>
  (['invierno', 'primavera', 'verano', 'otoño'] as const)[Math.floor((mes % 12) / 3)]

export function proponerOutfits(
  prendas: PrendaElegible[],
  { plan, altura, ajuste, fijada }: Gustos,
  clave: string,
): Promise<Respuesta> {
  const ahora = new Date()
  const enEspana = (formato: Intl.DateTimeFormatOptions) =>
    ahora.toLocaleDateString('es-ES', { ...formato, timeZone: ESPANA })
  const datos = [
    `Fecha: ${enEspana({ day: 'numeric', month: 'long' })}`,
    `Estación: ${estacionDe(Number(enEspana({ month: 'numeric' })))}`,
    `Plan: ${plan ?? 'ninguno en especial'}`,
    altura && `Altura: ${altura} cm`,
    ajuste && `Le gusta la ropa: ${ajuste}`,
    fijada && `Prenda fijada: la ${fijada}`,
    'Prendas:',
    ...prendas.map(enUnaLinea),
  ]
  return preguntar(clave, {
    model: MODELO_OUTFITS,
    temperature: 0.8, // Para que no salga siempre lo mismo.
    reasoning_effort: 'low',
    include_reasoning: false,
    max_completion_tokens: 3000,
    response_format: formato('outfits', ESQUEMA_OUTFITS),
    messages: [
      { role: 'system', content: INSTRUCCIONES_OUTFITS },
      { role: 'user', content: datos.filter(Boolean).join('\n') },
    ],
  })
}

type Respuesta = { respuesta: unknown; tokens: number }

export class LimiteAgotado extends Error {
  espera: number // Segundos hasta poder volver a pedir.

  constructor(espera: number) {
    super()
    this.espera = espera
  }
}

const formato = (name: string, schema: object) => ({
  type: 'json_schema',
  json_schema: { name, strict: true, schema },
})

async function preguntar(clave: string, peticion: object): Promise<Respuesta> {
  const r = await fetch(URL_GROQ, {
    method: 'POST',
    headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify(peticion),
  })

  if (r.status === 429) throw new LimiteAgotado(Number(r.headers.get('retry-after') ?? Infinity))
  if (!r.ok) throw new Error(`Groq ha respondido ${r.status}: ${await r.text()}`)

  const datos = (await r.json()) as {
    choices: { message: { content: string } }[]
    usage: { total_tokens: number }
  }
  return { respuesta: leerJson(datos.choices[0]?.message.content), tokens: datos.usage.total_tokens }
}

function leerJson(texto: string | undefined): unknown {
  try {
    return JSON.parse(texto ?? '')
  } catch {
    return undefined
  }
}
