import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { olvidarAgotados } from './cupos.ts'
import Sugerencias from './Sugerencias.tsx'

const { cargarPrendas, cargarPerfil, llamar, cupo } = vi.hoisted(() => ({
  cargarPrendas: vi.fn(),
  cargarPerfil: vi.fn(),
  llamar: vi.fn(),
  cupo: vi.fn(),
}))
vi.mock('./prendas.ts', () => ({ cargarPrendas }))
vi.mock('./perfiles.ts', () => ({ cargarPerfil }))
vi.mock('./llamar.ts', () => ({
  llamar: (ruta: string, ...resto: unknown[]) =>
    ruta === '/api/cupo' ? cupo() : llamar(ruta, ...resto),
}))

const prenda = (id: string, tipo: string, mas = {}) => ({
  id,
  tipo,
  talla: 'M',
  color: 'azul',
  archivada: false,
  usos: [],
  temporadas: ['invierno'],
  estilos: ['casual'],
  ...mas,
})
const sugerencia = (tipo: string, mas = {}) => ({
  tipo,
  nombre: `Un ${tipo}`,
  tienda: 'Zara',
  enlace: `https://www.zara.com/es/es/${tipo}-p02971397.html`,
  foto: 'https://fotos.es/1.jpg',
  motivo: 'Te abriga.',
  combina: ['v', 'c'],
  ...mas,
})

const pulsar = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
async function abrir(usuario = 'ana') {
  render(<Sugerencias usuario={usuario} />)
  await screen.findByRole('button', { name: 'Buscar recomendaciones' })
}

beforeEach(() => {
  vi.resetAllMocks()
  olvidarAgotados()
  cupo.mockResolvedValue({ error: 'No se sabe' })
  localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  cargarPrendas.mockResolvedValue([prenda('v', 'vaquero'), prenda('c', 'camisa', { archivada: true })])
  cargarPerfil.mockResolvedValue({ tallaArriba: 'L', tallaCalzado: '43' })
  llamar.mockResolvedValue({
    datos: { sugerencias: [sugerencia('jersey'), sugerencia('botas'), sugerencia('gorro')] },
  })
})
afterEach(cleanup)

test('veo cada sugerencia con su enlace, mi talla y las prendas mías con las que combina', async () => {
  await abrir()
  pulsar('Buscar recomendaciones')
  const enlaces = await screen.findAllByRole('link', { name: 'Ver en Zara' })
  expect(enlaces[0]).toHaveAttribute('href', 'https://www.zara.com/es/es/jersey-p02971397.html')
  expect(enlaces[0]).toHaveAttribute('rel', 'noreferrer')
  expect(llamar).toHaveBeenCalledWith('/api/sugerencias', {}, expect.anything())

  expect(screen.getByText('Zara · Tu talla: L')).toBeInTheDocument()
  expect(screen.getByText('Zara · Tu talla: 43')).toBeInTheDocument()
  expect(screen.getByText('Zara')).toBeInTheDocument() // Un gorro no lleva talla.
  const [combina] = screen.getAllByText('Combina con')
  expect(within(combina.parentElement!).getAllByRole('listitem')).toHaveLength(1) // Sin la archivada.
})

test('puedo pedir un tipo concreto', async () => {
  await abrir()
  fireEvent.change(screen.getByLabelText(/Qué buscas/), { target: { value: 'botas' } })
  pulsar('Buscar recomendaciones')
  await screen.findByText('Un jersey')
  expect(llamar).toHaveBeenCalledWith('/api/sugerencias', { tipo: 'botas' }, expect.anything())
})

test('al volver siguen las últimas sin gastar otra búsqueda, solo para esa persona', async () => {
  await abrir()
  pulsar('Buscar recomendaciones')
  await screen.findByText('Un jersey')
  cleanup()
  await abrir()
  expect(screen.getByText('Un jersey')).toBeInTheDocument()
  expect(llamar).toHaveBeenCalledTimes(1)
  cleanup()
  await abrir('luis')
  expect(screen.queryByText('Un jersey')).not.toBeInTheDocument()
})

test('si algo falla, lo explica y conserva las anteriores', async () => {
  localStorage.setItem('sugerencias-ana', JSON.stringify([sugerencia('jersey')]))
  cargarPerfil.mockRejectedValue(new Error('sin red'))
  llamar.mockResolvedValue({ error: 'Se han agotado las búsquedas en tiendas.' })
  await abrir()
  pulsar('Buscar recomendaciones')
  expect(await screen.findByRole('alert')).toHaveTextContent('Se han agotado')
  expect(screen.getByText('Un jersey')).toBeInTheDocument()
})

test('sin ropa, dice que hay que añadirla', async () => {
  cargarPrendas.mockResolvedValue([])
  render(<Sugerencias usuario="ana" />)
  expect(await screen.findByText(/Registra tus prendas/)).toBeInTheDocument()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

test('sin búsquedas suficientes no deja pedir', async () => {
  cupo.mockResolvedValue({
    datos: { outfits: { quedan: 8, parte: 0.1 }, busquedas: { quedan: 2, parte: 0.002 } },
  })
  await abrir()
  expect(await screen.findByText(/agotado las búsquedas/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Buscar recomendaciones' })).toBeDisabled()
})
