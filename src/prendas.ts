import type { Alta, Analisis, Color, Prenda } from './prenda.ts'
import { supabase } from './supabase.ts'

export type PrendaGuardada = Prenda & { id: string }

type Fila = {
  id: string
  talla: string
  color: Color
  marca: string | null
  modelo: string | null
  detalle: string | null
  foto_url: string | null
  tipo: Prenda['tipo'] | null
  color_secundario: Color | null
  temporadas: Prenda['temporadas'] | null
  estilos: Prenda['estilos'] | null
}

export async function cargarPrendas(): Promise<PrendaGuardada[]> {
  const { data, error } = await supabase
    .from('prendas')
    .select(
      'id, talla, color, marca, modelo, detalle, foto_url, tipo, color_secundario, temporadas, estilos',
    )
    .order('creada', { ascending: false })
    .overrideTypes<Fila[], { merge: false }>()
  if (error) throw error

  return data.map((fila) => ({
    id: fila.id,
    talla: fila.talla,
    color: fila.color,
    marca: fila.marca ?? undefined,
    modelo: fila.modelo ?? undefined,
    detalle: fila.detalle ?? undefined,
    fotoUrl: fila.foto_url ?? undefined,
    tipo: fila.tipo ?? undefined,
    colorSecundario: fila.color_secundario ?? undefined,
    temporadas: fila.temporadas ?? undefined,
    estilos: fila.estilos ?? undefined,
  }))
}

export async function guardarPrenda({ fotoUrl, ...alta }: Alta): Promise<string> {
  const id = crypto.randomUUID()
  const { error } = await supabase.from('prendas').insert({ id, ...alta, foto_url: fotoUrl })
  if (error) throw error
  return id
}

export async function cambiarFoto(id: string, fotoUrl: string): Promise<void> {
  const { error } = await supabase.from('prendas').update({ foto_url: fotoUrl }).eq('id', id)
  if (error) throw error
}

// Llama a una función de Vercel con la sesión de la persona. El error es un mensaje para mostrar.
async function llamar<T>(
  ruta: string,
  cuerpo: object,
  general: string,
): Promise<{ datos: T; error?: undefined } | { error: string }> {
  const { data } = await supabase.auth.getSession()
  try {
    const r = await fetch(ruta, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${data.session?.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cuerpo),
    })
    const datos = (await r.json()) as T & { error?: string }
    return r.ok ? { datos } : { error: datos.error ?? general }
  } catch {
    return { error: general }
  }
}

export type Busqueda = { marca: string; modelo: string; color: Color }

export function buscarFotos({ marca, modelo, color }: Busqueda) {
  return llamar<{ fotos: string[] }>(
    '/api/fotos',
    { marca, modelo, color },
    'No se han podido buscar fotos. Prueba más tarde.',
  )
}

// Devuelve el mensaje de error, o undefined si ha ido bien.
export async function analizarPrenda(id: string): Promise<string | undefined> {
  const general = 'La IA no ha podido completar la prenda. Prueba más tarde.'
  return (await llamar('/api/analizar', { id }, general)).error
}

export type Correccion = Analisis & { color: Color; colorSecundario?: Color }

export async function corregirPrenda(id: string, correccion: Correccion): Promise<void> {
  const { colorSecundario, ...datos } = correccion
  const { error } = await supabase
    .from('prendas')
    .update({ ...datos, color_secundario: colorSecundario ?? null })
    .eq('id', id)
  if (error) throw error
}
