import { COLORES, ESTILOS, TEMPORADAS, TIPOS } from '../src/prenda.js'

// Todo lo que depende del proveedor del LLM está en este archivo.
const URL_GROQ = 'https://api.groq.com/openai/v1/chat/completions'
export const MODELO = 'qwen/qwen3.8-27b'

const ESQUEMA = {
  type: 'object',
  properties: {
    tipo: { type: 'string', enum: Object.keys(TIPOS) },
    color: { type: 'string', enum: COLORES },
    colorSecundario: { type: ['string', 'null'], enum: [...COLORES, null] },
    temporadas: { type: 'array', items: { type: 'string', enum: TEMPORADAS } },
    estilos: { type: 'array', items: { type: 'string', enum: ESTILOS } },
  },
  required: ['tipo', 'color', 'colorSecundario', 'temporadas', 'estilos'],
  additionalProperties: false,
}

const INSTRUCCIONES = `Clasifica la prenda principal de la foto para un armario virtual.
- tipo: el que más se parezca de la lista.
- color: el que ocupa más superficie de la prenda, sin contar el fondo.
- colorSecundario: solo si hay otro color claramente visible; si no, null.
- temporadas: todas en las que se pueda llevar, al menos una.
- estilos: todos los que encajen, al menos uno.`

export class LimiteAgotado extends Error {}

export async function analizarFoto(
  foto: Blob,
  clave: string,
): Promise<{ respuesta: unknown; tokens: number }> {
  const base64 = Buffer.from(await foto.arrayBuffer()).toString('base64')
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
        {
          role: 'user',
          content: [
            { type: 'text', text: INSTRUCCIONES },
            { type: 'image_url', image_url: { url: `data:${foto.type};base64,${base64}` } },
          ],
        },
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
