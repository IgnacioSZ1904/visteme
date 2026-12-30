import { llamar } from './llamar.ts'
import type { Alta, Color, Ficha, Prenda, Publico } from './prenda.ts'
import { type Foto, SinRecorte } from './recorte.ts'
import { supabase } from './supabase.ts'

export type PrendaGuardada = Prenda & {
  id: string
  archivada: boolean
  usos: string[] // Los días que se la ha puesto.
  imagen?: string // Dónde está guardada.
  vista?: string // El enlace para verla.
}

const SEMANA = 7 * 24 * 60 * 60
const fotos = () => supabase.storage.from('fotos')

type Fila = {
  id: string
  archivada: boolean
  para: Publico | null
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
  valoracion: number | null
  nota: string | null
  usos: { dia: string }[]
}

export async function cargarPrendas(): Promise<PrendaGuardada[]> {
  const { data, error } = await supabase
    .from('prendas')
    .select(
      'id, archivada, para, talla, color, marca, modelo, detalle, foto_url, imagen, tipo, color_secundario, temporadas, estilos, valoracion, nota, usos(dia)',
    )
    .order('creada', { ascending: false })
    .overrideTypes<Fila[], { merge: false }>()
  if (error) throw error

  const vistas = await enlazar(data.flatMap((fila) => fila.imagen ?? []))

  return data.map((fila) => ({
    id: fila.id,
    archivada: fila.archivada,
    para: fila.para ?? undefined,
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
    valoracion: fila.valoracion ?? undefined,
    nota: fila.nota ?? undefined,
    usos: fila.usos.map((uso) => uso.dia),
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

// Copia la foto en nuestro almacén. Si la tienda no deja, no hay imagen y queda solo el enlace.
async function copiarFoto(foto: Foto): Promise<string | undefined> {
  const r = await llamar<{ imagen?: string }>(
    '/api/guardar-imagen',
    foto,
    'No se ha podido guardar la imagen.',
  )
  if (r.error !== undefined) throw new Error(r.error)
  if (foto.recorte && !r.datos.imagen) throw new SinRecorte()
  return r.datos.imagen
}

export async function guardarPrenda(alta: Alta, foto?: Foto): Promise<string> {
  const id = crypto.randomUUID()
  const imagen = foto && (await copiarFoto(foto))
  const { error } = await supabase
    .from('prendas')
    .insert({ id, ...alta, foto_url: foto?.url, imagen })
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

export async function marcarUso(ids: string[], dia: string, puesta: boolean): Promise<void> {
  const usos = supabase.from('usos')
  const { error } = puesta
    ? await usos.upsert(
        ids.map((prenda) => ({ prenda, dia })),
        { ignoreDuplicates: true }, // Alguna puede estar ya apuntada desde su ficha.
      )
    : await usos.delete().eq('dia', dia).in('prenda', ids)
  if (error) throw error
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
  foto?: Foto, // Solo si ha cambiado.
): Promise<void> {
  const nueva = foto && (await copiarFoto(foto))
  // Al recortar la que ya estaba guardada, el enlace de la tienda sigue siendo el mismo.
  const enlace = foto?.url === prenda.vista ? prenda.fotoUrl : foto?.url
  // Lo que se deja vacío se guarda como null: con undefined no cambiaría.
  const { error } = await supabase
    .from('prendas')
    .update({
      para: ficha.para ?? null,
      talla: ficha.talla,
      color: ficha.color,
      marca: ficha.marca ?? null,
      modelo: ficha.modelo ?? null,
      detalle: ficha.detalle ?? null,
      ...(foto && { foto_url: enlace ?? null, imagen: nueva ?? null }),
      tipo: ficha.tipo ?? null,
      color_secundario: ficha.colorSecundario ?? null,
      temporadas: ficha.temporadas ?? null,
      estilos: ficha.estilos ?? null,
      valoracion: ficha.valoracion ?? null,
      nota: ficha.nota ?? null,
    })
    .eq('id', prenda.id)
  if (error) {
    await borrarImagen(nueva)
    throw error
  }
  if (foto) await borrarImagen(prenda.imagen)
}
