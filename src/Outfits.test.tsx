import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Outfits from './Outfits.tsx'

const { cargarPrendas, llamar } = vi.hoisted(() => ({ cargarPrendas: vi.fn(), llamar: vi.fn() }))
vi.mock('./prendas.ts', () => ({ cargarPrendas }))
vi.mock('./llamar.ts', () => ({ llamar }))

const prenda = (id: string, tipo: string, mas = {}) => ({
  id,
  tipo,
  talla: 'M',
  color: 'azul',
  detalle: id,
  archivada: false,
  temporadas: ['verano'],
  estilos: ['casual'],
  ...mas,
})
const ARMARIO = [prenda('c1', 'camisa'), prenda('c2', 'polo'), prenda('v', 'vaquero')]
const DOS = [
  { prendas: ['c1', 'v'], motivo: 'Azul con azul.' },
  { prendas: ['c2', 'v'], motivo: 'Más fresco.' },
]

const pulsar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

async function abrir() {
  render(<Outfits usuario="ana" />)
  await screen.findByRole('button', { name: '¿Qué me pongo?' })
}

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  cargarPrendas.mockResolvedValue(ARMARIO)
  llamar.mockResolvedValue({ datos: { outfits: DOS } })
})
afterEach(cleanup)

test('pido con un plan y paso de uno a otro sin volver a pedir', async () => {
  await abrir()
  pulsar('elegante')
  pulsar('¿Qué me pongo?')
  expect(await screen.findByText('Azul con azul.')).toBeInTheDocument()
  expect(llamar).toHaveBeenCalledWith('/api/outfits', { plan: 'elegante' }, expect.anything())
  expect(screen.getAllByRole('listitem')).toHaveLength(2)

  pulsar('Otro (1 de 2)')
  expect(screen.getByText('Más fresco.')).toBeInTheDocument()
  pulsar('Otro (2 de 2)')
  expect(screen.getByText('Azul con azul.')).toBeInTheDocument()
  expect(llamar).toHaveBeenCalledTimes(1)
})

test('al volver siguen las últimas, solo para esa persona', async () => {
  await abrir()
  pulsar('¿Qué me pongo?')
  await screen.findByText('Azul con azul.')
  cleanup()

  await abrir()
  expect(screen.getByText('Azul con azul.')).toBeInTheDocument()
  expect(llamar).toHaveBeenCalledTimes(1)
  cleanup()

  render(<Outfits usuario="luis" />)
  await screen.findByRole('button', { name: '¿Qué me pongo?' })
  expect(screen.queryByText('Azul con azul.')).not.toBeInTheDocument()
})

test('no enseña un outfit con algo que ya se ha archivado', async () => {
  localStorage.setItem('outfits-ana', JSON.stringify(DOS))
  cargarPrendas.mockResolvedValue([prenda('c1', 'camisa', { archivada: true }), ...ARMARIO.slice(1)])
  await abrir()
  expect(screen.getByText('Más fresco.')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: /Otro/ })).not.toBeInTheDocument()
})

test('si falta ropa, dice qué falta y no deja pedir', async () => {
  cargarPrendas.mockResolvedValue([
    prenda('c1', 'camisa'),
    prenda('v', 'vaquero', { temporadas: undefined }),
  ])
  render(<Outfits usuario="ana" />)
  expect(await screen.findByText(/te falta algo de abajo.*pendientes/)).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: '¿Qué me pongo?' })).not.toBeInTheDocument()
})

test('si se agota el cupo, lo explica y conserva las anteriores', async () => {
  localStorage.setItem('outfits-ana', JSON.stringify(DOS))
  llamar.mockResolvedValue({ error: 'Se ha agotado la IA gratuita de hoy.' })
  await abrir()
  pulsar('¿Qué me pongo?')
  expect(await screen.findByRole('alert')).toHaveTextContent('Se ha agotado')
  expect(screen.getByText('Azul con azul.')).toBeInTheDocument()
})
