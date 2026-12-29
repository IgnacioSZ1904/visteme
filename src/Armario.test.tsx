import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Armario from './Armario.tsx'

const armario = vi.hoisted(() => ({
  cargarPrendas: vi.fn(),
  guardarPrenda: vi.fn(),
  buscarFotos: vi.fn(),
  descargarFoto: vi.fn(),
  archivarPrenda: vi.fn(),
  borrarPrenda: vi.fn(),
  analizarPrenda: vi.fn(),
  corregirPrenda: vi.fn(),
}))
vi.mock('./prendas.ts', () => armario)
const recortar = vi.hoisted(() => vi.fn())
vi.mock('./recortar.ts', () => ({ recortar }))

const FOTO = 'https://tienda.es/1.jpg'
const ORIGINAL = new Blob(['original'])
const RECORTADA = new Blob(['recortada'])
const ALTA = { marca: 'Alvaro Moreno', modelo: 'Oxford', talla: 'M', color: 'blanco' }
const PENDIENTE = { id: 'p1', archivada: false, ...ALTA, fotoUrl: FOTO }
const COMPLETA = { ...PENDIENTE, tipo: 'camisa', temporadas: ['verano'], estilos: ['elegante'] }

const boton = (name: string) => screen.getByRole('button', { name })
const pulsar = (nombre: string) => fireEvent.click(boton(nombre))
const escribir = (campo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(campo), { target: { value } })

beforeEach(() => {
  vi.resetAllMocks()
  window.scrollTo = vi.fn(() => Promise.resolve()) as never // Como en los Chrome recientes.
  vi.spyOn(console, 'error').mockImplementation(() => {})
  armario.cargarPrendas.mockResolvedValue([])
  armario.guardarPrenda.mockResolvedValue('p1')
  armario.buscarFotos.mockResolvedValue({ datos: { fotos: [FOTO, 'https://tienda.es/2.jpg'] } })
  armario.analizarPrenda.mockResolvedValue(undefined)
  armario.descargarFoto.mockResolvedValue({ datos: ORIGINAL })
  recortar.mockResolvedValue(RECORTADA)
  URL.createObjectURL = (blob) => (blob === RECORTADA ? 'blob:recortada' : 'blob:original')
})
afterEach(cleanup)

async function elegirFoto(numero = 1, uso = 'Usar sin fondo') {
  fireEvent.click(await screen.findByRole('button', { name: `Elegir la foto ${numero}` }))
  await waitFor(() => expect(boton(uso)).toBeEnabled())
  pulsar(uso)
}

async function anadir() {
  render(<Armario />)
  await screen.findByText('Tu armario está vacío.')
  pulsar('Añadir prenda')
}

async function buscar() {
  await anadir()
  escribir('Marca', ALTA.marca)
  escribir('Modelo', ALTA.modelo)
  escribir('Talla', ALTA.talla)
  escribir('Color', ALTA.color)
  pulsar('Buscar fotos')
  await waitFor(() => expect(boton('Guardar sin foto')).toBeEnabled())
}

test('si falta algo no busca ni guarda, y dice qué falta', async () => {
  await anadir()
  pulsar('Buscar fotos')
  for (const falta of ['la marca', 'el modelo', 'la talla', 'el color']) {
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
  expect(armario.guardarPrenda).toHaveBeenCalledWith(
    expect.objectContaining(ALTA),
    expect.objectContaining({ fotoUrl: FOTO, imagen: RECORTADA }),
  )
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
  escribir('Tipo', 'camiseta')
  escribir('Descripción', 'de hombre, ancha')
  escribir('Talla', 'M')
  escribir('Color', 'negro')
  pulsar('Buscar fotos')
  await elegirFoto()

  await waitFor(() =>
    expect(armario.guardarPrenda).toHaveBeenCalledWith(
      { tipo: 'camiseta', detalle: 'de hombre, ancha', talla: 'M', color: 'negro' },
      expect.objectContaining({ fotoUrl: FOTO }),
    ),
  )
  expect(armario.buscarFotos).toHaveBeenCalledWith('camiseta de hombre, ancha negro')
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
  render(<Armario />)
  fireEvent.click(await screen.findByRole('button', { name: /^camisa/ }))
}

test('filtra por zona y por texto, y quita los filtros de una vez', async () => {
  armario.cargarPrendas.mockResolvedValue([COMPLETA, VAQUERO])
  render(<Armario />)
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
  await elegirFoto(2)
  expect(armario.buscarFotos).toHaveBeenCalledWith('Alvaro Moreno Oxford Solid blanco')
  expect(armario.corregirPrenda).not.toHaveBeenCalled()

  pulsar('Guardar')
  await waitFor(() =>
    expect(armario.corregirPrenda).toHaveBeenCalledWith(
      COMPLETA,
      expect.objectContaining({ modelo: 'Oxford Solid' }),
      expect.objectContaining({ fotoUrl: 'https://tienda.es/2.jpg', imagen: RECORTADA }),
    ),
  )
})

test('si la foto deja de verse, lo dice', async () => {
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  render(<Armario />)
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

  armario.cargarPrendas.mockResolvedValue([])
  pulsar('Borrar')
  pulsar('Sí, borrar')
  expect(await screen.findByText('Tu armario está vacío.')).toBeInTheDocument()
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
  expect(boton('Usar sin fondo')).toBeEnabled()
})

test('puedo dejarla con fondo o elegir otra foto sin buscar otra vez', async () => {
  await buscar()
  pulsar('Elegir la foto 1')
  await screen.findByRole('img', { name: 'Prenda sin fondo' })
  pulsar('Elegir otra foto')
  await elegirFoto(2, 'Usar con fondo')
  await waitFor(() => expect(armario.guardarPrenda).toHaveBeenCalled())
  expect(armario.buscarFotos).toHaveBeenCalledTimes(1)
})

test('si el recorte falla, se guarda la foto con fondo', async () => {
  recortar.mockRejectedValue(new Error('memoria'))
  await buscar()
  pulsar('Elegir la foto 1')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido quitar el fondo')
  expect(screen.queryByRole('button', { name: 'Usar sin fondo' })).not.toBeInTheDocument()
  pulsar('Usar con fondo')
  await waitFor(() => expect(armario.guardarPrenda).toHaveBeenCalled())
  expect(armario.guardarPrenda.mock.calls[0][1].imagen).toBe(ORIGINAL)
})

test('si la tienda no deja descargarla, se guarda solo el enlace', async () => {
  armario.descargarFoto.mockResolvedValue({ error: 'La tienda no deja descargar esta foto.' })
  await buscar()
  pulsar('Elegir la foto 1')
  expect(await screen.findByRole('alert')).toHaveTextContent('La tienda no deja')
  pulsar('Usar con fondo')
  await waitFor(() => expect(armario.guardarPrenda).toHaveBeenCalled())
  expect(armario.guardarPrenda.mock.calls[0][1]).toEqual({ fotoUrl: FOTO })
})

test('quito el fondo a una prenda de antes sin buscar', async () => {
  await abrir(COMPLETA)
  pulsar('Quitar fondo')
  fireEvent.click(await screen.findByRole('button', { name: 'Usar sin fondo' }))
  expect(screen.getByRole('img', { name: 'camisa' })).toHaveAttribute('src', 'blob:recortada')
  pulsar('Guardar')
  await waitFor(() =>
    expect(armario.corregirPrenda).toHaveBeenCalledWith(
      COMPLETA,
      expect.anything(),
      expect.objectContaining({ fotoUrl: FOTO, imagen: RECORTADA }),
    ),
  )
  expect(armario.buscarFotos).not.toHaveBeenCalled()
})

test('enseña la imagen guardada y, si no carga, la de la tienda', async () => {
  armario.cargarPrendas.mockResolvedValue([{ ...COMPLETA, imagen: 'ana/1.webp', vista: 'https://guardada/1' }])
  render(<Armario />)
  const imagen = await screen.findByRole('img', { name: 'camisa' })
  expect(imagen).toHaveAttribute('src', 'https://guardada/1')
  fireEvent.error(imagen)
  expect(screen.getByRole('img', { name: 'camisa' })).toHaveAttribute('src', FOTO)
})
