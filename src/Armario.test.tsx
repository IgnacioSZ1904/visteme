import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Armario from './Armario.tsx'

const armario = vi.hoisted(() => ({
  cargarPrendas: vi.fn(),
  guardarPrenda: vi.fn(),
  buscarFotos: vi.fn(),
  cambiarFoto: vi.fn(),
  analizarPrenda: vi.fn(),
  corregirPrenda: vi.fn(),
}))
vi.mock('./prendas.ts', () => armario)

const FOTO = 'https://tienda.es/1.jpg'
const ALTA = { marca: 'Alvaro Moreno', modelo: 'Oxford', talla: 'M', color: 'blanco' }
const PENDIENTE = { id: 'p1', ...ALTA, fotoUrl: FOTO }
const COMPLETA = { ...PENDIENTE, tipo: 'camisa', temporadas: ['verano'], estilos: ['elegante'] }

const boton = (name: string) => screen.getByRole('button', { name })
const pulsar = (nombre: string) => fireEvent.click(boton(nombre))
const escribir = (campo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(campo), { target: { value } })

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  armario.cargarPrendas.mockResolvedValue([])
  armario.guardarPrenda.mockResolvedValue('p1')
  armario.buscarFotos.mockResolvedValue({ datos: { fotos: [FOTO, 'https://tienda.es/2.jpg'] } })
  armario.analizarPrenda.mockResolvedValue(undefined)
})
afterEach(cleanup)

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
  pulsar('Elegir la foto 1')

  expect(await screen.findByText('¿Está bien?')).toBeInTheDocument()
  expect(armario.guardarPrenda).toHaveBeenCalledWith(
    expect.objectContaining({ ...ALTA, fotoUrl: FOTO }),
  )
  expect(screen.getByLabelText('Tipo')).toHaveValue('camisa')

  escribir('Tipo', 'polo')
  fireEvent.click(screen.getByLabelText('primavera'))
  pulsar('Guardar')
  await waitFor(() =>
    expect(armario.corregirPrenda).toHaveBeenCalledWith('p1', {
      tipo: 'polo',
      color: 'blanco',
      colorSecundario: undefined,
      temporadas: ['primavera', 'verano'],
      estilos: ['elegante'],
    }),
  )
  expect(await screen.findByRole('button', { name: 'Añadir prenda' })).toBeInTheDocument()
})

test('sin modelo: guarda con tipo, color y talla, no busca fotos y enseña el dibujo', async () => {
  await anadir()
  pulsar('No sé el modelo')
  escribir('Tipo', 'camiseta')
  escribir('Talla', 'M')
  escribir('Color', 'negro')
  escribir('Detalle (opcional)', 'ancha')
  armario.cargarPrendas.mockResolvedValue([
    { id: 'p1', tipo: 'camiseta', talla: 'M', color: 'negro', detalle: 'ancha' },
  ])
  armario.analizarPrenda.mockResolvedValue('Se ha llegado al límite de la IA.')
  pulsar('Guardar')

  expect(await screen.findByRole('img', { name: 'Dibujo: camiseta, negro' })).toBeInTheDocument()
  expect(armario.guardarPrenda).toHaveBeenCalledWith(
    expect.objectContaining({ tipo: 'camiseta', talla: 'M', color: 'negro', detalle: 'ancha' }),
  )
  expect(armario.buscarFotos).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Buscar otra foto' })).not.toBeInTheDocument()
})

test('si el buscador falla, lo dice y se puede guardar sin foto', async () => {
  armario.buscarFotos.mockResolvedValue({ error: 'Se han agotado las búsquedas.' })
  await buscar()
  expect(screen.getByRole('alert')).toHaveTextContent('Se han agotado las búsquedas.')
  pulsar('Guardar sin foto')
  await waitFor(() => expect(armario.guardarPrenda).toHaveBeenCalled())
  expect(armario.guardarPrenda.mock.calls[0][0].fotoUrl).toBeUndefined()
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

test('si la foto deja de verse, sale el dibujo y se puede buscar otra', async () => {
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  render(<Armario />)
  const foto = await screen.findByRole('img', { name: 'camisa' })
  expect(screen.queryByRole('button', { name: 'Buscar otra foto' })).not.toBeInTheDocument()
  fireEvent.error(foto)
  expect(screen.getByRole('img', { name: 'Dibujo: camisa, blanco' })).toBeInTheDocument()

  pulsar('Buscar otra foto')
  fireEvent.click(await screen.findByRole('button', { name: 'Elegir la foto 2' }))
  await waitFor(() =>
    expect(armario.cambiarFoto).toHaveBeenCalledWith('p1', 'https://tienda.es/2.jpg'),
  )
  expect(await screen.findByRole('button', { name: 'Añadir prenda' })).toBeInTheDocument()
})

test('no deja quitar todas las temporadas', async () => {
  await buscar()
  armario.cargarPrendas.mockResolvedValue([COMPLETA])
  pulsar('Elegir la foto 1')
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
  pulsar('Elegir la foto 1')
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
  pulsar('Elegir la foto 1')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar.')
  expect(boton('Elegir la foto 1')).toBeEnabled()
})
