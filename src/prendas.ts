import type { Alta, Analisis, Prenda } from './prenda.ts'
import { supabase } from './supabase.ts'

export type PrendaGuardada = Prenda & { id: string; fotoUrl?: string }

type Fila = {
  id: string
  talla: string
  foto: string | null
  modelo: string | null
  color: Prenda['color'] | null
  tipo: Prenda['tipo'] | null
  color_secundario: Prenda['colorSecundario'] | null
  temporadas: Prenda['temporadas'] | null
  estilos: Prenda['estilos'] | null
}

const UNA_HORA = 60 * 60

export async function cargarPrendas(): Promise<PrendaGuardada[]> {
  const { data, error } = await supabase
    .from('prendas')
    .select('id, talla, foto, modelo, color, tipo, color_secundario, temporadas, estilos')
    .order('creada', { ascending: false })
    .overrideTypes<Fila[], { merge: false }>()
  if (error) throw error

  const rutas = data.flatMap((fila) => fila.foto ?? [])
  const enlaces = new Map<string | null, string>()
  if (rutas.length > 0) {
    const firmadas = await supabase.storage.from('fotos').createSignedUrls(rutas, UNA_HORA)
    for (const { path, signedUrl } of firmadas.data ?? []) if (signedUrl) enlaces.set(path, signedUrl)
  }

  return data.map((fila) => ({
    id: fila.id,
    talla: fila.talla,
    foto: fila.foto ?? undefined,
    fotoUrl: enlaces.get(fila.foto),
    modelo: fila.modelo ?? undefined,
    color: fila.color ?? undefined,
    tipo: fila.tipo ?? undefined,
    colorSecundario: fila.color_secundario ?? undefined,
    temporadas: fila.temporadas ?? undefined,
    estilos: fila.estilos ?? undefined,
  }))
}

export async function guardarPrenda(
  usuario: string,
  alta: Omit<Alta, 'foto'>,
  foto: Blob,
): Promise<string> {
  const id = crypto.randomUUID()
  const ruta = `${usuario}/${id}.jpg`
  const fotos = supabase.storage.from('fotos')

  const subida = await fotos.upload(ruta, foto, { contentType: 'image/jpeg' })
  if (subida.error) throw subida.error

  const { error } = await supabase
    .from('prendas')
    .insert({ id, foto: ruta, talla: alta.talla, modelo: alta.modelo, color: alta.color })
  if (error) {
    await fotos.remove([ruta])
    throw error
  }
  return id
}

// Devuelve el mensaje de error, o undefined si ha ido bien.
export async function analizarPrenda(id: string): Promise<string | undefined> {
  const { data } = await supabase.auth.getSession()
  const general = 'No se ha podido analizar la foto. Prueba más tarde.'
  try {
    const r = await fetch('/api/analizar', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${data.session?.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ id }),
    })
    if (r.ok) return undefined
    const { error } = (await r.json()) as { error?: string }
    return error ?? general
  } catch {
    return general
  }
}

export async function corregirPrenda(id: string, analisis: Analisis): Promise<void> {
  const { error } = await supabase
    .from('prendas')
    .update({
      tipo: analisis.tipo,
      color: analisis.color,
      color_secundario: analisis.colorSecundario ?? null,
      temporadas: analisis.temporadas,
      estilos: analisis.estilos,
    })
    .eq('id', id)
  if (error) throw error
}
