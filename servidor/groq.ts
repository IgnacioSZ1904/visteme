import { ESTILOS, TEMPORADAS, TIPOS } from '../src/prenda.js'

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

export class LimiteAgotado extends Error {}

export async function clasificarPrenda(
  prenda: Descripcion,
  clave: string,
): Promise<{ respuesta: unknown; tokens: number }> {
  const r = await fetch(URL_GROQ, {
    method: 'POST',
    headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({
      model: MODELO,
      temperature: 0,
      reasoning_effort: 'none',
      response_format: {
        type: 'json_schema',
        json_schema: { name: 'prenda', strict: true, schema: ESQUEMA },
      },
      messages: [
        { role: 'system', content: INSTRUCCIONES },
        { role: 'user', content: JSON.stringify(prenda) },
      ],
    }),
  })

  if (r.status === 429) throw new LimiteAgotado()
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
