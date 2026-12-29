import type { Alta, Color, Ficha, Prenda } from './prenda.ts'
import { supabase } from './supabase.ts'

export type PrendaGuardada = Prenda & {
  id: string
  archivada: boolean
  imagen?: string // Dónde está guardada.
  vista?: string // El enlace para verla.
}

// La foto de una tienda y, si se ha podido descargar, la imagen que se guarda.
export type FotoElegida = { fotoUrl: string; imagen?: Blob; vista?: string }

const SEMANA = 7 * 24 * 60 * 60
const fotos = () => supabase.storage.from('fotos')

type Fila = {
  id: string
  archivada: boolean
  talla: string
  color: Color
  marca: string | null
  modelo: string | null
  detalle: string | null
  foto_url: string | null
  imagen: string | null
  tipo: Prenda['tipo'] | null
  color_secundario: Color | null
  temporadas: Prenda['temporadas'] | null
  estilos: Prenda['estilos'] | null
}

export async function cargarPrendas(): Promise<PrendaGuardada[]> {
  const { data, error } = await supabase
    .from('prendas')
    .select(
      'id, archivada, talla, color, marca, modelo, detalle, foto_url, imagen, tipo, color_secundario, temporadas, estilos',
    )
    .order('creada', { ascending: false })
    .overrideTypes<Fila[], { merge: false }>()
  if (error) throw error

  const vistas = await enlazar(data.flatMap((fila) => fila.imagen ?? []))

  return data.map((fila) => ({
    id: fila.id,
    archivada: fila.archivada,
    talla: fila.talla,
    color: fila.color,
    marca: fila.marca ?? undefined,
    modelo: fila.modelo ?? undefined,
    detalle: fila.detalle ?? undefined,
    fotoUrl: fila.foto_url ?? undefined,
    imagen: fila.imagen ?? undefined,
    vista: fila.imagen ? vistas.get(fila.imagen) : undefined,
    tipo: fila.tipo ?? undefined,
    colorSecundario: fila.color_secundario ?? undefined,
    temporadas: fila.temporadas ?? undefined,
    estilos: fila.estilos ?? undefined,
  }))
}

// Enlaces temporales a las imágenes. Se reutilizan para no volver a descargarlas.
const enlaces = new Map<string, string>()

async function enlazar(imagenes: string[]): Promise<Map<string, string>> {
  const nuevas = imagenes.filter((imagen) => !enlaces.has(imagen))
  if (nuevas.length > 0) {
    const { data, error } = await fotos().createSignedUrls(nuevas, SEMANA)
    if (error) console.error(error) // Se enseña la foto de la tienda.
    for (const { path, signedUrl } of data ?? []) {
      if (path && signedUrl) enlaces.set(path, signedUrl)
    }
  }
  return enlaces
}

// Si falla, la prenda ya está bien: solo sobra un archivo.
async function borrarImagen(imagen?: string) {
  if (!imagen) return
  const { error } = await fotos().remove([imagen])
  if (error) console.error(error)
}

async function subirImagen(imagen: Blob): Promise<string> {
  const r = await pedir('/api/guardar-imagen', imagen, 'No se ha podido guardar la imagen.')
  if (r.error !== undefined) throw new Error(r.error)
  return ((await r.respuesta.json()) as { imagen: string }).imagen
}

export async function guardarPrenda(alta: Alta, foto?: FotoElegida): Promise<string> {
  const id = crypto.randomUUID()
  const imagen = foto?.imagen && (await subirImagen(foto.imagen))
  const { error } = await supabase
    .from('prendas')
    .insert({ id, ...alta, foto_url: foto?.fotoUrl, imagen })
  if (error) {
    await borrarImagen(imagen)
    throw error
  }
  return id
}

export async function archivarPrenda(id: string, archivada: boolean): Promise<void> {
  const { error } = await supabase.from('prendas').update({ archivada }).eq('id', id)
  if (error) throw error
}

export async function borrarPrenda({ id, imagen }: PrendaGuardada): Promise<void> {
  const { error } = await supabase.from('prendas').delete().eq('id', id)
  if (error) throw error
  await borrarImagen(imagen)
}

type Respuesta<T> = (T & { error?: undefined }) | { error: string }

// Llama a una función de Vercel con la sesión de la persona. El error es un mensaje para mostrar.
async function pedir(
  ruta: string,
  cuerpo: Blob | string,
  general: string,
): Promise<Respuesta<{ respuesta: Response }>> {
  const { data } = await supabase.auth.getSession()
  try {
    const r = await fetch(ruta, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${data.session?.access_token}`,
        'Content-Type': typeof cuerpo === 'string' ? 'application/json' : cuerpo.type,
      },
      body: cuerpo,
    })
    if (r.ok) return { respuesta: r }
    return { error: ((await r.json()) as { error?: string }).error ?? general }
  } catch {
    return { error: general }
  }
}

async function llamar<T>(
  ruta: string,
  cuerpo: object,
  general: string,
): Promise<Respuesta<{ datos: T }>> {
  const r = await pedir(ruta, JSON.stringify(cuerpo), general)
  if (r.error !== undefined) return r
  try {
    return { datos: (await r.respuesta.json()) as T }
  } catch {
    return { error: general }
  }
}

// El navegador no puede leer las fotos de otras webs: la descarga el servidor.
export async function descargarFoto(url: string): Promise<Respuesta<{ datos: Blob }>> {
  const general = 'No se ha podido descargar esta foto.'
  const r = await pedir('/api/descargar-foto', JSON.stringify({ url }), general)
  if (r.error !== undefined) return r
  try {
    return { datos: await r.respuesta.blob() }
  } catch {
    return { error: general }
  }
}

export function buscarFotos(consulta: string) {
  return llamar<{ fotos: string[] }>(
    '/api/fotos',
    { consulta },
    'No se han podido buscar fotos. Prueba más tarde.',
  )
}

// Devuelve el mensaje de error, o undefined si ha ido bien.
export async function analizarPrenda(id: string): Promise<string | undefined> {
  const general = 'La IA no ha podido completar la prenda. Prueba más tarde.'
  return (await llamar('/api/analizar', { id }, general)).error
}

export async function corregirPrenda(
  prenda: PrendaGuardada,
  ficha: Ficha,
  foto?: FotoElegida, // Solo si ha cambiado.
): Promise<void> {
  const nueva = foto?.imagen && (await subirImagen(foto.imagen))
  // Lo que se deja vacío se guarda como null: con undefined no cambiaría.
  const { error } = await supabase
    .from('prendas')
    .update({
      talla: ficha.talla,
      color: ficha.color,
      marca: ficha.marca ?? null,
      modelo: ficha.modelo ?? null,
      detalle: ficha.detalle ?? null,
      ...(foto && { foto_url: foto.fotoUrl, imagen: nueva ?? null }),
      tipo: ficha.tipo ?? null,
      color_secundario: ficha.colorSecundario ?? null,
      temporadas: ficha.temporadas ?? null,
      estilos: ficha.estilos ?? null,
    })
    .eq('id', prenda.id)
  if (error) {
    await borrarImagen(nueva)
    throw error
  }
  if (foto) await borrarImagen(prenda.imagen)
}
