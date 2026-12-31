// @vitest-environment node
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { beforeEach, expect, test, vi } from 'vitest'
import { CopiaNoValida, desempaquetar, empaquetar } from './copia.ts'
import { prepararCopia, recuperarCopia } from './copias.ts'

// Una base de datos y un almacén de mentira, con dos cuentas.
const nube = vi.hoisted(() => ({
  usuario: 'ana',
  prendas: [] as Record<string, unknown>[],
  perfiles: {} as Record<string, object>,
  fotos: new Map<string, Uint8Array>(),
  fallanUsos: false,
}))

vi.mock('./perfiles.ts', () => ({
  cargarPerfil: async () => nube.perfiles[nube.usuario] ?? {},
  guardarPerfil: async (perfil: object) => void (nube.perfiles[nube.usuario] = perfil),
}))

vi.mock('./supabase.ts', () => {
  const suyas = () => nube.prendas.filter((p) => p.user_id === nube.usuario)
  const prendas = {
    select: () => {
      const data = suyas().map(({ user_id: _u, ...p }) => p)
      const todo = Promise.resolve({ data, error: null })
      return Object.assign(todo, { order: () => ({ overrideTypes: () => todo }) })
    },
    insert: async (fila: Record<string, unknown>) => {
      if (nube.prendas.some((p) => p.id === fila.id)) return { error: { code: '23505' } }
      nube.prendas.push({ ...fila, user_id: nube.usuario, usos: [] })
      return { error: null }
    },
    delete: () => ({
      eq: async (_campo: string, id: string) => {
        nube.prendas = nube.prendas.filter((p) => p.id !== id)
      },
    }),
  }
  const usos = {
    insert: async (filas: { prenda: string; dia: string }[]) => {
      if (nube.fallanUsos) return { error: { code: 'red' } }
      for (const { prenda, dia } of filas) {
        const fila = nube.prendas.find((p) => p.id === prenda)
        fila!.usos = [...(fila!.usos as object[]), { dia }]
      }
      return { error: null }
    },
  }
  const almacen = {
    download: async (ruta: string) => {
      const foto = nube.fotos.get(ruta)
      return foto
        ? { data: new Blob([foto as Uint8Array<ArrayBuffer>]), error: null }
        : { data: null, error: new Error('no está') }
    },
    upload: async (ruta: string, foto: Uint8Array) => {
      nube.fotos.set(ruta, foto)
      return { error: null }
    },
    remove: async ([ruta]: string[]) => nube.fotos.delete(ruta),
  }
  return {
    supabase: {
      auth: { getSession: async () => ({ data: { session: { user: { id: nube.usuario } } } }) },
      from: (tabla: string) => (tabla === 'usos' ? usos : prendas),
      storage: { from: () => almacen },
    },
  }
})

const webp = (n: number) => new Uint8Array([...strToU8('RIFF0000WEBP'), n])
const id = (n: number) => `00000000-0000-4000-8000-00000000000${n}`
const prenda = (n: number, extra = {}) => ({
  id: id(n),
  user_id: 'ana',
  creada: `2026-12-0${n}T10:00:00.123456+00:00`,
  archivada: false,
  para: null,
  talla: 'M',
  color: 'negro',
  color_secundario: null,
  marca: 'Zara',
  modelo: 'Basic',
  detalle: null,
  foto_url: 'https://t.es/1',
  imagen: `ana/${n}.webp`,
  tipo: 'camisa',
  temporadas: ['invierno'],
  estilos: ['casual'],
  valoracion: 4,
  nota: 'Algo larga',
  usos: [{ dia: '2026-12-20' }, { dia: '2026-12-25' }],
  ...extra,
})

// Lo que se ve, sin dónde está guardada cada foto, que cambia al recuperar.
const contenido = () =>
  nube.prendas
    .filter((p) => p.user_id === nube.usuario)
    .sort((a, b) => String(a.creada).localeCompare(String(b.creada)))
    .map(({ id: _i, user_id: _u, imagen, ...p }) => ({
      ...p,
      foto: imagen ? nube.fotos.get(imagen as string) : null,
    }))

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  nube.usuario = 'ana'
  nube.fallanUsos = false
  nube.perfiles = { ana: { altura: 175, tallaArriba: 'M', ajuste: 'ancha' } }
  nube.fotos = new Map([
    ['ana/1.webp', webp(1)],
    ['ana/2.webp', webp(2)],
  ])
  nube.prendas = [
    prenda(1),
    prenda(2, { archivada: true, marca: null, modelo: null, detalle: 'De rayas', usos: [] }),
    // Una de las primeras: sin foto, sin tipo y pendiente de analizar.
    prenda(3, { imagen: null, foto_url: null, tipo: null, temporadas: null, estilos: null }),
  ]
})

const resultado = {
  nuevas: 0,
  yaEstaban: 0,
  fallidas: 0,
  ilegibles: 0,
  sinFoto: 0,
  perfil: false,
}

test('lo borrado vuelve igual, y lo que ya estaba no cambia', async () => {
  const antes = contenido()
  const { archivo, ...resumen } = await prepararCopia()
  expect(resumen).toEqual({ prendas: 3, sinFoto: 0 })
  expect(archivo.name).toMatch(/^visteme-\d{4}-\d\d-\d\d\.zip$/)

  nube.prendas = nube.prendas.slice(1)
  nube.fotos.delete('ana/1.webp')
  nube.prendas[0].talla = 'XL'
  expect(await recuperarCopia(archivo)).toEqual({ ...resultado, nuevas: 1, yaEstaban: 2 })
  expect(contenido()).toEqual([antes[0], { ...antes[1], talla: 'XL' }, antes[2]])
  expect(nube.prendas[2].id).toBe(id(1))
})

test('en otra cuenta se recupera todo, y repetirlo no duplica nada', async () => {
  const antes = contenido()
  const { archivo } = await prepararCopia()
  nube.usuario = 'luis'

  expect(await recuperarCopia(archivo)).toEqual({ ...resultado, nuevas: 3, perfil: true })
  expect(contenido()).toEqual(antes)
  expect(nube.perfiles.luis).toEqual(nube.perfiles.ana)
  expect(nube.prendas).toHaveLength(6)

  expect(await recuperarCopia(archivo)).toEqual({ ...resultado, yaEstaban: 3 })
  expect(nube.prendas).toHaveLength(6)
  expect(nube.fotos.size).toBe(4)
})

test('las tallas que ya hay no se cambian', async () => {
  const { archivo } = await prepararCopia()
  nube.perfiles.ana = { tallaArriba: 'L' }
  expect((await recuperarCopia(archivo)).perfil).toBe(false)
  expect(nube.perfiles.ana).toEqual({ tallaArriba: 'L' })
})

test('si una prenda se queda a medias se deshace, y al repetir se completa', async () => {
  const antes = contenido()
  const { archivo } = await prepararCopia()
  nube.prendas = []
  nube.fotos.clear()
  nube.fallanUsos = true
  expect(await recuperarCopia(archivo)).toEqual({ ...resultado, nuevas: 1, fallidas: 2 })
  expect(nube.fotos.size).toBe(1)

  nube.fallanUsos = false
  expect(await recuperarCopia(archivo)).toEqual({ ...resultado, nuevas: 2, yaEstaban: 1 })
  expect(contenido()).toEqual(antes)
})

test('una foto que no se descarga no impide la copia, y se avisa', async () => {
  nube.fotos.delete('ana/2.webp')
  const { archivo, sinFoto } = await prepararCopia()
  expect(sinFoto).toBe(1)
  nube.prendas = []
  expect(await recuperarCopia(archivo)).toEqual({ ...resultado, nuevas: 3, sinFoto: 1 })
})

test('el archivo no dice de quién es', async () => {
  const { archivo } = await prepararCopia()
  const zip = unzipSync(new Uint8Array(await archivo.arrayBuffer()))
  expect(Object.keys(zip)).toEqual(['armario.json', `fotos/${id(1)}.webp`, `fotos/${id(2)}.webp`])
  expect(strFromU8(zip['armario.json'])).not.toMatch(/user_id|ana/)
})

const conDatos = (datos: unknown, mas = {}) =>
  zipSync({ 'armario.json': strToU8(JSON.stringify(datos)), ...mas })

test.each([
  ['un archivo cualquiera', strToU8('hola')],
  ['un ZIP sin los datos', zipSync({ 'otra.txt': strToU8('hola') })],
  ['los datos de otra app', conDatos({ app: 'otra', version: 1, prendas: [] })],
  ['una versión que no conoce', conDatos({ app: 'visteme', version: 2, prendas: [] })],
  ['unos datos vacíos', conDatos(null)],
])('rechaza %s sin tocar nada', async (_nombre, zip) => {
  const antes = contenido()
  await expect(
    recuperarCopia(new File([zip as Uint8Array<ArrayBuffer>], 'a.zip')),
  ).rejects.toThrow(CopiaNoValida)
  expect(contenido()).toEqual(antes)
})

test('aparta las prendas dañadas y las fotos que no lo son', () => {
  const { user_id: _u, imagen: _i, ...buena } = { ...prenda(1), usos: ['2026-12-20'], foto: 'fotos/1.webp' }
  const malas = [
    null,
    { ...buena, id: '1' },
    { ...buena, talla: ' ' },
    { ...buena, color: 'fucsia' },
    { ...buena, tipo: 'capa' },
    { ...buena, tipo: null, modelo: null },
    { ...buena, foto_url: 'javascript:alert(1)' },
    { ...buena, valoracion: 9 },
    { ...buena, usos: ['ayer'] },
    { ...buena, estilos: 'casual' },
    { ...buena, nota: 'a'.repeat(201) },
  ]
  const zip = conDatos(
    { app: 'visteme', version: 1, prendas: [{ ...buena, user_id: 'luis' }, ...malas], perfil: { altura: 900 } },
    { 'fotos/1.webp': strToU8('<svg onload="alert(1)">') },
  )
  expect(desempaquetar(zip)).toEqual({
    prendas: [buena],
    perfil: {},
    fotos: {},
    ilegibles: malas.length,
  })
})

test('se lee lo mismo que se empaqueta', () => {
  const fotos = { 'fotos/1.webp': webp(1) }
  const perfil = { altura: 175, ajuste: 'ancha' as const }
  expect(desempaquetar(empaquetar({ prendas: [], perfil, fotos }))).toMatchObject({ perfil, fotos })
})
