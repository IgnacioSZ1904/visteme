import { type Copia, desempaquetar, empaquetar, type Fotos, type PrendaCopiada } from './copia.ts'
import type { Perfil } from './perfil.ts'
import { cargarPerfil, guardarPerfil } from './perfiles.ts'
import { supabase } from './supabase.ts'
import { hoy } from './uso.ts'

const A_LA_VEZ = 6
const almacen = () => supabase.storage.from('fotos')

type Fila = Omit<PrendaCopiada, 'usos' | 'foto'> & {
  imagen: string | null
  usos: { dia: string }[]
}

async function porTandas<T>(lista: T[], hacer: (elemento: T) => Promise<void>) {
  for (let i = 0; i < lista.length; i += A_LA_VEZ) {
    await Promise.all(lista.slice(i, i + A_LA_VEZ).map(hacer))
  }
}

// Prepara el archivo con todo lo de la persona. Una foto que no se pueda descargar no lo impide.
export async function prepararCopia() {
  const [{ data, error }, perfil] = await Promise.all([
    supabase
      .from('prendas')
      .select(
        'id, creada, archivada, para, talla, color, color_secundario, marca, modelo, detalle, foto_url, imagen, tipo, temporadas, estilos, valoracion, nota, usos(dia)',
      )
      .order('creada')
      .overrideTypes<Fila[], { merge: false }>(),
    cargarPerfil(),
  ])
  if (error) throw error

  const fotos: Fotos = {}
  let sinFoto = 0
  await porTandas(data, async ({ id, imagen }) => {
    if (!imagen) return
    const { data: foto, error } = await almacen().download(imagen)
    if (error) {
      console.error(error)
      sinFoto++
      return
    }
    fotos[`fotos/${id}.webp`] = new Uint8Array(await foto.arrayBuffer())
  })

  const prendas = data.map(({ imagen, usos, ...prenda }) => ({
    ...prenda,
    usos: usos.map(({ dia }) => dia),
    foto: imagen && `fotos/${prenda.id}.webp`,
  }))
  const archivo = new File(
    [empaquetar({ prendas, perfil, fotos }) as Uint8Array<ArrayBuffer>],
    `visteme-${hoy()}.zip`,
    { type: 'application/zip' },
  )
  return { archivo, prendas: prendas.length, sinFoto }
}

export type Recuperado = {
  nuevas: number
  yaEstaban: number
  fallidas: number // Se pueden volver a intentar con la misma copia.
  ilegibles: number
  sinFoto: number
  perfil: boolean
}

// Añade lo que falta, sin tocar lo que ya hay.
export async function recuperarCopia(archivo: File): Promise<Recuperado> {
  const copia = desempaquetar(new Uint8Array(await archivo.arrayBuffer()))
  const { data: sesion } = await supabase.auth.getSession()
  const usuario = sesion.session?.user.id
  if (!usuario) throw new Error('Sin sesión')

  const [{ data, error }, perfil] = await Promise.all([
    supabase.from('prendas').select('id'),
    cargarPerfil(),
  ])
  if (error) throw error
  const suyas = new Set(data.map(({ id }) => id as string))

  const cuenta = { nuevas: 0, yaEstaban: 0, fallidas: 0, sinFoto: 0 }
  await porTandas(copia.prendas, async (prenda) => {
    const otroId = await idPropio(usuario, prenda.id)
    if (suyas.has(prenda.id) || suyas.has(otroId)) {
      cuenta.yaEstaban++
      return
    }
    try {
      await anadir(prenda, otroId, copia.fotos, usuario)
      cuenta.nuevas++
      if (prenda.foto && !copia.fotos[prenda.foto]) cuenta.sinFoto++
    } catch (e) {
      console.error(e)
      cuenta.fallidas++
    }
  })
  return { ...cuenta, ilegibles: copia.ilegibles, perfil: await ponerPerfil(perfil, copia) }
}

// Las tallas solo se recuperan si no hay ninguna puesta.
async function ponerPerfil(actual: Perfil, copia: Copia): Promise<boolean> {
  const vacio = (perfil: Perfil) => Object.values(perfil).every((valor) => valor === undefined)
  if (!vacio(actual) || vacio(copia.perfil)) return false
  await guardarPerfil(copia.perfil)
  return true
}

// Si otra cuenta aún tiene la prenda, su id está ocupado. Este sale siempre igual para la misma
// persona y prenda, y así repetir la copia no la duplica.
async function idPropio(usuario: string, id: string): Promise<string> {
  const texto = new TextEncoder().encode(`${usuario}:${id}`)
  const resumen = new Uint8Array(await crypto.subtle.digest('SHA-256', texto))
  const hex = [...resumen.subarray(0, 16)].map((n) => n.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

const ID_OCUPADO = '23505'

// O se añade entera o no se añade, para que repetir la copia la complete.
async function anadir(
  { foto, usos, ...prenda }: PrendaCopiada,
  otroId: string,
  fotos: Fotos,
  usuario: string,
): Promise<void> {
  let imagen: string | null = null
  if (foto && fotos[foto]) {
    imagen = `${usuario}/${crypto.randomUUID()}.webp`
    const { error } = await almacen().upload(imagen, fotos[foto], {
      contentType: 'image/webp',
      cacheControl: '31536000',
    })
    if (error) throw error
  }

  let id = prenda.id
  let { error } = await supabase.from('prendas').insert({ ...prenda, imagen })
  if (error?.code === ID_OCUPADO) {
    id = otroId
    error = (await supabase.from('prendas').insert({ ...prenda, id, imagen })).error
  }
  if (!error && usos.length > 0) {
    error = (await supabase.from('usos').insert(usos.map((dia) => ({ prenda: id, dia })))).error
    if (error) await supabase.from('prendas').delete().eq('id', id)
  }
  if (error) {
    if (imagen) await almacen().remove([imagen])
    throw error
  }
}
