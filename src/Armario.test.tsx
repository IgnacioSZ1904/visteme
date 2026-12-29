import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Armario from './Armario.tsx'

const armario = vi.hoisted(() => ({
  cargarPrendas: vi.fn(),
  guardarPrenda: vi.fn(),
  analizarPrenda: vi.fn(),
  corregirPrenda: vi.fn(),
}))
const { reducirFoto } = vi.hoisted(() => ({ reducirFoto: vi.fn() }))
vi.mock('./prendas.ts', () => armario)
vi.mock('./foto.ts', () => ({ reducirFoto }))

const PENDIENTE = { id: 'p1', talla: 'M', foto: 'ana/p1.jpg', fotoUrl: 'https://x/p1.jpg' }
const ANALIZADA = {
  ...PENDIENTE,
  tipo: 'camisa',
  color: 'blanco',
  temporadas: ['verano'],
  estilos: ['elegante'],
}
const FOTO = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' })

const pulsar = (nombre: string) => fireEvent.click(screen.getByRole('button', { name: nombre }))
const escribir = (campo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(campo), { target: { value } })

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  URL.createObjectURL = () => 'blob:foto'
  URL.revokeObjectURL = () => {}
  armario.cargarPrendas.mockResolvedValue([])
  armario.guardarPrenda.mockResolvedValue('p1')
  armario.analizarPrenda.mockResolvedValue(undefined)
  reducirFoto.mockResolvedValue(new Blob(['reducida']))
})
afterEach(cleanup)

async function anadir() {
  render(<Armario usuario="ana" />)
  await screen.findByText('Tu armario está vacío.')
  pulsar('Añadir prenda')
  fireEvent.change(screen.getByLabelText('Foto'), { target: { files: [FOTO] } })
  escribir('Talla', 'M')
}

test('sin talla ni foto no guarda y dice qué falta', async () => {
  render(<Armario usuario="ana" />)
  pulsar('Añadir prenda')
  pulsar('Guardar')

  expect(screen.getByText('Falta la talla')).toBeInTheDocument()
  expect(screen.getByText('Falta la foto')).toBeInTheDocument()
  expect(armario.guardarPrenda).not.toHaveBeenCalled()
})

test('guarda, analiza y deja corregir lo que propone el LLM', async () => {
  await anadir()
  armario.cargarPrendas.mockResolvedValue([ANALIZADA])
  pulsar('Guardar')

  expect(await screen.findByText('¿Está bien?')).toBeInTheDocument()
  expect(armario.guardarPrenda).toHaveBeenCalledWith(
    'ana',
    expect.objectContaining({ talla: 'M' }),
    expect.any(Blob),
  )
  expect(screen.getByLabelText('Tipo')).toHaveValue('camisa')

  escribir('Tipo', 'polo')
  fireEvent.click(screen.getByLabelText('primavera'))
  pulsar('Guardar')
  await waitFor(() =>
    expect(armario.corregirPrenda).toHaveBeenCalledWith('p1', {
      tipo: 'polo',
      color: 'blanco',
      temporadas: ['primavera', 'verano'],
      estilos: ['elegante'],
    }),
  )
  expect(await screen.findByRole('button', { name: 'Añadir prenda' })).toBeInTheDocument()
})

test('no deja quitar todas las temporadas', async () => {
  await anadir()
  armario.cargarPrendas.mockResolvedValue([ANALIZADA])
  pulsar('Guardar')
  await screen.findByText('¿Está bien?')
  fireEvent.click(screen.getByLabelText('verano'))
  pulsar('Guardar')

  expect(screen.getByText('Marca al menos una temporada')).toBeInTheDocument()
  expect(armario.corregirPrenda).not.toHaveBeenCalled()
})

test('si el análisis falla, la prenda queda pendiente y se puede reintentar', async () => {
  await anadir()
  armario.cargarPrendas.mockResolvedValue([PENDIENTE])
  armario.analizarPrenda.mockResolvedValue('Se ha llegado al límite de análisis.')
  pulsar('Guardar')
  expect(await screen.findByRole('alert')).toHaveTextContent('Se ha llegado al límite')

  armario.analizarPrenda.mockResolvedValue(undefined)
  armario.cargarPrendas.mockResolvedValue([ANALIZADA])
  pulsar('Analizar la foto')
  expect(await screen.findByText('¿Está bien?')).toBeInTheDocument()
  expect(armario.analizarPrenda).toHaveBeenCalledTimes(2)
})

test('si no se puede guardar, avisa y conserva lo escrito', async () => {
  await anadir()
  armario.guardarPrenda.mockRejectedValue(new Error('red'))
  pulsar('Guardar')

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar.')
  expect(screen.getByLabelText('Talla')).toHaveValue('M')
})

test('avisa si la foto no se puede leer', async () => {
  await anadir()
  reducirFoto.mockRejectedValue(new Error('formato'))
  pulsar('Guardar')

  expect(await screen.findByText('No se puede leer esta foto. Prueba con otra.')).toBeInTheDocument()
})
