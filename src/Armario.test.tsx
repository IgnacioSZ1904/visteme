import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Armario from './Armario.tsx'
import { SinRecorte } from './recorte.ts'

const armario = vi.hoisted(() => ({
  cargarPrendas: vi.fn(),
  guardarPrenda: vi.fn(),
  buscarFotos: vi.fn(),
  archivarPrenda: vi.fn(),
  borrarPrenda: vi.fn(),
  analizarPrenda: vi.fn(),
  corregirPrenda: vi.fn(),
  marcarUso: vi.fn(),
}))
vi.mock('./prendas.ts', () => armario)

const alCombinar = vi.fn()
const FOTO = 'https://tienda.es/1.jpg'
const ALTA = { para: 'hombre', tipo: 'camisa', marca: 'Alvaro Moreno', modelo: 'Oxford', talla: 'M', color: 'blanco' }
const PENDIENTE = { id: 'p1', archivada: false, usos: [], ...ALTA, fotoUrl: FOTO }
const COMPLETA = { ...PENDIENTE, temporadas: ['verano'], estilos: ['elegante'] }

const boton = (name: string) => screen.getByRole('button', { name })
const pulsar = (nombre: string) => fireEvent.click(boton(nombre))
const escribir = (campo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(campo), { target: { value } })

beforeEach(() => {
  vi.resetAllMocks()
  window.scrollTo = vi.fn(() => Promise.resolve()) as never // Como en los Chrome recientes.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  localStorage.setItem('guia-ana', '["vista"]')
  armario.cargarPrendas.mockResolvedValue([])
  armario.guardarPrenda.mockResolvedValue('p1')
  armario.buscarFotos.mockResolvedValue({ datos: { fotos: [FOTO, 'https://tienda.es/2.jpg'] } })
  armario.analizarPrenda.mockResolvedValue(undefined)
})
afterEach(cleanup)

async function elegirFoto(numero = 1, usar = 'Guardar') {
  fireEvent.click(await screen.findByRole('button', { name: `Elegir la foto ${numero}` }))
  await screen.findByRole('heading', { name: 'Encuadra la prenda' })
  pulsar(usar)
}

// En los tests la foto mide 100 × 200.
function arrastrar(parte: string, x: number, y: number) {
  const asa = screen.getByTestId(parte)
  asa.setPointerCapture = vi.fn()
  asa.closest('.touch-none')!.getBoundingClientRect = () => ({ width: 100, height: 200 }) as DOMRect
  fireEvent.pointerDown(asa, { clientX: 0, clientY: 0 })
  fireEvent.pointerMove(asa, { clientX: x, clientY: y })
  fireEvent.pointerUp(asa)
}

async function anadir() {
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  await screen.findByText('Todavía no has añadido ninguna prenda.')
  pulsar('Añadir primera prenda')
}

async function buscar() {
  await anadir()
  fireEvent.click(screen.getByLabelText('hombre'))
  escribir('Tipo', ALTA.tipo)
  escribir('Marca', ALTA.marca)
  escribir('Modelo', ALTA.modelo)
  escribir('Talla', ALTA.talla)
  escribir('Color', ALTA.color)
  pulsar('Buscar fotos')
  await waitFor(() => expect(boton('Guardar sin foto')).toBeEnabled())
}

test('a quien entra nuevo le sale la guía, que acaba añadiendo una prenda y no vuelve', async () => {
  localStorage.clear()
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  expect(await screen.findByRole('heading', { name: 'Conoce Vísteme' })).toHaveFocus()
  pulsar('Siguiente')
  pulsar('Atrás')
  for (let i = 0; i < 3; i++) pulsar('Siguiente')
  pulsar('Añadir mi primera prenda')
  expect(screen.getByRole('heading', { name: 'Añadir una prenda' })).toBeInTheDocument()
  pulsar('Cancelar')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('la guía se puede saltar y es para cada persona', async () => {
  localStorage.clear()
  const { unmount } = render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Saltar' }))
  expect(screen.getByText('Todavía no has añadido ninguna prenda.')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  unmount()

  render(<Armario usuario="luis" activo alCombinar={alCombinar} />)
  expect(await screen.findByRole('dialog')).toBeInTheDocument()
})

test('con ropa en el armario no sale la guía', async () => {
  localStorage.clear()
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  await screen.findByText('Camisa', { exact: false })
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('si falta algo no busca ni guarda, y dice qué falta', async () => {
  await anadir()
  pulsar('Buscar fotos')
  for (const falta of ['para quién es', 'el tipo de prenda', 'la marca', 'el modelo', 'la talla', 'el color']) {
    expect(screen.getByText(`Falta ${falta}`)).toBeInTheDocument()
  }
  expect(armario.buscarFotos).not.toHaveBeenCalled()
  expect(armario.guardarPrenda).not.toHaveBeenCalled()
})

test('con marca y modelo: elijo la foto, la IA completa y puedo corregir', async () => {
  await buscar()
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  await elegirFoto()

  expect(await screen.findByText('¿Está bien?')).toBeInTheDocument()
  expect(armario.buscarFotos).toHaveBeenCalledWith('camisa Alvaro Moreno Oxford blanco hombre')
  expect(armario.guardarPrenda).toHaveBeenCalledWith(ALTA, { url: FOTO })
  expect(screen.getByLabelText('Tipo')).toHaveValue('camisa')

  escribir('Tipo', 'polo')
  fireEvent.click(screen.getByLabelText('primavera'))
  pulsar('Guardar')
  await waitFor(() =>
    expect(armario.corregirPrenda).toHaveBeenCalledWith(
      COMPLETA,
      { ...ALTA, tipo: 'polo', temporadas: ['primavera', 'verano'], estilos: ['elegante'] },
      undefined,
    ),
  )
  expect(await screen.findByRole('button', { name: 'Añadir prenda' })).toBeInTheDocument()
})

test('sin modelo: busca la foto por la descripción y la guardo', async () => {
  await anadir()
  pulsar('No sé el modelo')
  fireEvent.click(screen.getByLabelText('mujer'))
  escribir('Tipo', 'camiseta')
  escribir('Descripción', 'ancha')
  escribir('Talla', 'M')
  escribir('Color', 'negro')
  pulsar('Buscar fotos')
  await elegirFoto()

  await waitFor(() =>
    expect(armario.guardarPrenda).toHaveBeenCalledWith(
      { para: 'mujer', tipo: 'camiseta', detalle: 'ancha', talla: 'M', color: 'negro' },
      { url: FOTO },
    ),
  )
  expect(armario.buscarFotos).toHaveBeenCalledWith('camiseta ancha negro mujer')
})

test('al añadir otra, ya está marcado para quién era la última', async () => {
  armario.cargarPrendas.mockResolvedValue([{ ...COMPLETA, para: 'niña' }, VAQUERO])
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  await screen.findByText("Levi's 501")
  pulsar('Añadir prenda')
  expect(screen.getByLabelText('niña')).toBeChecked()
})

test('indico para quién es una prenda antigua', async () => {
  await abrir({ ...COMPLETA, para: undefined })
  expect(screen.getByLabelText('Para')).toHaveValue('')
  escribir('Para', 'mujer')
  pulsar('Guardar')
  await waitFor(() => expect(armario.corregirPrenda).toHaveBeenCalled())
  expect(armario.corregirPrenda.mock.calls[0][1].para).toBe('mujer')
})

test('si el buscador falla, lo dice y se puede guardar sin foto', async () => {
  armario.buscarFotos.mockResolvedValue({ error: 'Se han agotado las búsquedas.' })
  await buscar()
  expect(screen.getByRole('alert')).toHaveTextContent('Se han agotado las búsquedas.')
  pulsar('Guardar sin foto')
  await waitFor(() => expect(armario.guardarPrenda).toHaveBeenCalled())
  expect(armario.guardarPrenda.mock.calls[0][1]).toBeUndefined()
})

test('no ofrece fotos que no se pueden ver ni iconos', async () => {
  await buscar()
  const [rota, pequena] = document.querySelectorAll('img')
  fireEvent.error(rota)
  Object.defineProperty(pequena, 'naturalWidth', { value: 40 })
  fireEvent.load(pequena)
  expect(await screen.findByText('No hay ninguna foto que valga.')).toBeInTheDocument()
})

test('se pueden cambiar los datos sin volver a escribirlos', async () => {
  await buscar()
  pulsar('Cambiar los datos')
  expect(screen.getByLabelText('Modelo')).toHaveValue('Oxford')
})

const VAQUERO = {
  ...COMPLETA,
  id: 'p2',
  marca: "Levi's",
  modelo: '501',
  color: 'azul',
  tipo: 'vaquero',
}

async function abrir(...prendas: object[]) {
  armario.cargarPrendas.mockResolvedValue(prendas)
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  fireEvent.click(await screen.findByRole('button', { name: /^camisa/ }))
}

test('filtra por zona y por texto, y quita los filtros de una vez', async () => {
  armario.cargarPrendas.mockResolvedValue([COMPLETA, VAQUERO])
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  await screen.findByText("Levi's 501")

  pulsar('abajo')
  expect(screen.queryByText('Alvaro Moreno Oxford')).not.toBeInTheDocument()
  escribir('Buscar en el armario', 'oxford')
  expect(screen.getByText('Ninguna prenda coincide.')).toBeInTheDocument()
  pulsar('Quitar filtros')
  expect(screen.getAllByRole('listitem')).toHaveLength(2)

  pulsar('Filtros')
  escribir('Color', 'azul')
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  expect(boton('Filtros (1)')).toBeInTheDocument()
})

test('edito cualquier dato de una prenda', async () => {
  await abrir(COMPLETA)
  escribir('Talla', '')
  pulsar('Guardar')
  expect(screen.getByText('Falta la talla')).toBeInTheDocument()
  expect(armario.corregirPrenda).not.toHaveBeenCalled()

  escribir('Talla', 'L')
  escribir('Modelo', 'Oxford Solid')
  pulsar('Guardar')
  await waitFor(() =>
    expect(armario.corregirPrenda).toHaveBeenCalledWith(
      COMPLETA,
      expect.objectContaining({ talla: 'L', modelo: 'Oxford Solid', tipo: 'camisa' }),
      undefined,
    ),
  )
})

test('cambio la foto sin perder lo que estaba escribiendo', async () => {
  await abrir(COMPLETA)
  escribir('Modelo', 'Oxford Solid')
  pulsar('Cambiar foto')
  await elegirFoto(2, 'Usar esta foto')
  expect(armario.buscarFotos).toHaveBeenCalledWith('camisa Alvaro Moreno Oxford Solid blanco hombre')
  expect(armario.corregirPrenda).not.toHaveBeenCalled()

  pulsar('Guardar')
  await waitFor(() =>
    expect(armario.corregirPrenda).toHaveBeenCalledWith(
      COMPLETA,
      expect.objectContaining({ modelo: 'Oxford Solid' }),
      { url: 'https://tienda.es/2.jpg' },
    ),
  )
})

test('si la foto deja de verse, lo dice', async () => {
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  fireEvent.error(await screen.findByRole('img', { name: 'camisa' }))
  expect(screen.getByText('Sin foto')).toBeInTheDocument()
})

test('archivo una prenda, sale del armario y la recupero', async () => {
  await abrir(COMPLETA, VAQUERO)
  armario.cargarPrendas.mockResolvedValue([{ ...COMPLETA, archivada: true }, VAQUERO])
  pulsar('Archivar')
  fireEvent.click(await screen.findByRole('button', { name: 'Ver archivadas (1)' }))
  expect(armario.archivarPrenda).toHaveBeenCalledWith('p1', true)
  expect(screen.queryByText("Levi's 501")).not.toBeInTheDocument()

  fireEvent.click(screen.getByRole('button', { name: /^camisa/ }))
  pulsar('Recuperar')
  await waitFor(() => expect(armario.archivarPrenda).toHaveBeenCalledWith('p1', false))
})

test('borrar pide confirmación', async () => {
  await abrir(COMPLETA)
  pulsar('Borrar')
  pulsar('No')
  expect(armario.borrarPrenda).not.toHaveBeenCalled()

  localStorage.setItem('guia-ana', '["vista"]')
  armario.cargarPrendas.mockResolvedValue([])
  pulsar('Borrar')
  pulsar('Sí, borrar')
  expect(await screen.findByText('Todavía no has añadido ninguna prenda.')).toBeInTheDocument()
  expect(armario.borrarPrenda).toHaveBeenCalledWith(COMPLETA)
})

test('si no se puede borrar, lo dice y la prenda sigue', async () => {
  await abrir(COMPLETA)
  armario.borrarPrenda.mockRejectedValue(new Error('red'))
  pulsar('Borrar')
  pulsar('Sí, borrar')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido borrar.')
  expect(boton('Guardar')).toBeEnabled()
})

test('no deja quitar todas las temporadas', async () => {
  await buscar()
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  await elegirFoto()
  await screen.findByText('¿Está bien?')
  fireEvent.click(screen.getByLabelText('verano'))
  pulsar('Guardar')

  expect(screen.getByText('Marca al menos una temporada')).toBeInTheDocument()
  expect(armario.corregirPrenda).not.toHaveBeenCalled()
})

test('si la IA falla, la prenda queda pendiente y se puede reintentar', async () => {
  await buscar()
  armario.cargarPrendas.mockResolvedValue([PENDIENTE])
  armario.analizarPrenda.mockResolvedValue('Se ha llegado al límite de la IA.')
  await elegirFoto()
  expect(await screen.findByRole('alert')).toHaveTextContent('Se ha llegado al límite')

  armario.analizarPrenda.mockResolvedValue(undefined)
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  pulsar('Completar los datos')
  expect(await screen.findByText('¿Está bien?')).toBeInTheDocument()
  expect(armario.analizarPrenda).toHaveBeenCalledTimes(2)
})

test('si no se puede guardar, avisa y deja reintentar', async () => {
  await buscar()
  armario.guardarPrenda.mockRejectedValue(new Error('red'))
  await elegirFoto()
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar.')
  expect(boton('Guardar')).toBeEnabled()
  pulsar('Volver')
  expect(boton('Elegir la foto 1')).toBeEnabled()
  expect(armario.buscarFotos).toHaveBeenCalledTimes(1)
})

test('enseña la imagen guardada y, si no carga, la de la tienda', async () => {
  armario.cargarPrendas.mockResolvedValue([{ ...COMPLETA, imagen: 'ana/1.webp', vista: 'https://guardada/1' }])
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  const imagen = await screen.findByRole('img', { name: 'camisa' })
  expect(imagen).toHaveAttribute('src', 'https://guardada/1')
  fireEvent.error(imagen)
  expect(screen.getByRole('img', { name: 'camisa' })).toHaveAttribute('src', FOTO)
})

test('valoro cómo me queda, lo explico y lo puedo quitar', async () => {
  await abrir(COMPLETA)
  expect(screen.queryByLabelText('¿Por qué? (opcional)')).not.toBeInTheDocument()
  fireEvent.click(screen.getByLabelText('4 estrellas'))
  escribir('¿Por qué? (opcional)', 'Larga de mangas')
  pulsar('Guardar')
  await waitFor(() => expect(armario.corregirPrenda).toHaveBeenCalled())
  expect(armario.corregirPrenda.mock.calls[0][1]).toMatchObject({
    valoracion: 4,
    nota: 'Larga de mangas',
  })
})

test('quito una valoración anterior', async () => {
  await abrir({ ...COMPLETA, valoracion: 2, nota: 'Me aprieta' })
  expect(screen.getByLabelText('2 estrellas')).toBeChecked()
  expect(screen.getByLabelText('¿Por qué? (opcional)')).toHaveValue('Me aprieta')
  pulsar('Quitar')
  pulsar('Guardar')
  await waitFor(() => expect(armario.corregirPrenda).toHaveBeenCalled())
  const [, ficha] = armario.corregirPrenda.mock.calls[0]
  expect([ficha.valoracion, ficha.nota]).toEqual([undefined, undefined])
})

test('puedo combinar una prenda completa, pero no una pendiente o archivada', async () => {
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  const abrir = async (nombre: RegExp) => {
    render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
    fireEvent.click(await screen.findByRole('button', { name: nombre }))
  }
  await abrir(/camisa/)
  pulsar('Combinar')
  expect(alCombinar).toHaveBeenCalledWith('p1')
  cleanup()

  armario.cargarPrendas.mockResolvedValue([PENDIENTE])
  await abrir(/Oxford/)
  expect(screen.queryByRole('button', { name: 'Combinar' })).not.toBeInTheDocument()
  cleanup()

  armario.cargarPrendas.mockResolvedValue([{ ...COMPLETA, archivada: true }])
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Ver archivadas (1)' }))
  fireEvent.click(screen.getByRole('button', { name: /camisa/ }))
  expect(screen.queryByRole('button', { name: 'Combinar' })).not.toBeInTheDocument()
})

test('al añadir, encuadro la prenda y se guarda recortada', async () => {
  await buscar()
  fireEvent.click(await screen.findByRole('button', { name: 'Elegir la foto 1' }))
  arrastrar('arriba izquierda', 25, 100)
  armario.guardarPrenda.mockRejectedValueOnce(new SinRecorte())
  pulsar('Guardar')
  expect(await screen.findByRole('alert')).toHaveTextContent('no se puede recortar')
  expect(armario.guardarPrenda).toHaveBeenCalledWith(ALTA, {
    url: FOTO,
    recorte: { x: 0.25, y: 0.5, ancho: 0.75, alto: 0.5 },
  })

  pulsar('Usarla entera')
  pulsar('Guardar')
  await waitFor(() => expect(armario.guardarPrenda).toHaveBeenLastCalledWith(ALTA, { url: FOTO }))
})

test('recorto la foto de una prenda que ya tengo, aunque la tienda la haya borrado', async () => {
  const vista = 'https://guardada/1'
  await abrir({ ...COMPLETA, imagen: 'ana/1.webp', vista })
  pulsar('Recortar foto')
  fireEvent.error(screen.getByRole('img', { name: 'Foto elegida' }))
  expect(screen.getByRole('img', { name: 'Foto elegida' })).toHaveAttribute('src', vista)
  arrastrar('abajo derecha', -50, 0)
  pulsar('Usar esta foto')
  expect(screen.getByRole('img', { name: 'Foto recortada' })).toBeInTheDocument()
  expect(armario.corregirPrenda).not.toHaveBeenCalled()

  pulsar('Guardar')
  await waitFor(() => expect(armario.corregirPrenda).toHaveBeenCalled())
  expect(armario.corregirPrenda.mock.calls[0][2]).toEqual({
    url: vista,
    recorte: { x: 0, y: 0, ancho: 0.5, alto: 1 },
  })
})

test('desde la ficha apunto que me la pongo, veo los usos y no pierdo lo escrito', async () => {
  const antes = new Date(Date.now() - 40 * 864e5).toLocaleDateString('sv-SE')
  armario.cargarPrendas.mockResolvedValue([{ ...COMPLETA, usos: [antes] }])
  render(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  fireEvent.click(await screen.findByRole('button', { name: /Oxford/ }))
  expect(screen.getByText('Último uso: hace 40 días · 1 vez')).toBeInTheDocument()

  escribir('Talla', 'XL')
  pulsar('Me lo pongo hoy')
  expect(await screen.findByText('Último uso: hoy · 2 veces')).toBeInTheDocument()
  expect(armario.marcarUso).toHaveBeenCalledWith(['p1'], expect.any(String), true)
  expect(screen.getByLabelText('Talla')).toHaveValue('XL')
})

test('al volver al armario se ven los usos apuntados en otra pantalla', async () => {
  const { rerender } = render(<Armario usuario="ana" activo={false} alCombinar={alCombinar} />)
  expect(armario.cargarPrendas).not.toHaveBeenCalled()
  rerender(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  await screen.findByText('Todavía no has añadido ninguna prenda.')
  rerender(<Armario usuario="ana" activo={false} alCombinar={alCombinar} />)
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  rerender(<Armario usuario="ana" activo alCombinar={alCombinar} />)
  expect(await screen.findByRole('button', { name: /Oxford/ })).toBeInTheDocument()
})
