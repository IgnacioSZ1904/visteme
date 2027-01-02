import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { olvidarAgotados } from './cupos.ts'
import Outfits from './Outfits.tsx'

const { cargarPrendas, marcarUso, llamar, cupo } = vi.hoisted(() => ({
  cargarPrendas: vi.fn(),
  marcarUso: vi.fn(),
  llamar: vi.fn(),
  cupo: vi.fn(),
}))
vi.mock('./prendas.ts', () => ({ cargarPrendas, marcarUso }))
vi.mock('./llamar.ts', () => ({
  llamar: (ruta: string, ...resto: unknown[]) =>
    ruta === '/api/cupo' ? cupo() : llamar(ruta, ...resto),
}))

const prenda = (id: string, tipo: string, mas = {}) => ({
  id,
  tipo,
  talla: 'M',
  color: 'azul',
  detalle: id,
  archivada: false,
  temporadas: ['verano'],
  estilos: ['casual'],
  usos: [],
  ...mas,
})
const ARMARIO = [prenda('c1', 'camisa'), prenda('c2', 'polo'), prenda('v', 'vaquero')]
const DOS = [
  { prendas: ['c1', 'v'], motivo: 'Azul con azul.' },
  { prendas: ['c2', 'v'], motivo: 'Más fresco.' },
]

const pulsar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

function Pantalla({ usuario, inicial }: { usuario: string; inicial?: string }) {
  const [fija, setFija] = useState(inicial)
  return <Outfits usuario={usuario} idFija={fija} alFijar={setFija} />
}

async function abrir(fija?: string) {
  render(<Pantalla usuario="ana" inicial={fija} />)
  await screen.findByRole('button', { name: '¿Qué me pongo?' })
}

beforeEach(() => {
  vi.resetAllMocks()
  olvidarAgotados()
  cupo.mockResolvedValue({ error: 'No se sabe' })
  localStorage.clear()
  window.scrollTo = vi.fn()
  Element.prototype.scrollIntoView = vi.fn()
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
  // El efecto que baja hasta ellos va después de pintarlos.
  await vi.waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1))
  expect(llamar).toHaveBeenCalledWith('/api/outfits', { plan: 'elegante' }, expect.anything())
  const imagen = within(screen.getByRole('region', { name: 'Conjunto' }))
  expect(imagen.getByRole('button', { name: /camisa/ })).toBeInTheDocument()
  expect(imagen.getByRole('button', { name: /vaquero/ })).toBeInTheDocument()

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

  render(<Pantalla usuario="luis" />)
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

test('sin ropa, dice que hay que añadirla', async () => {
  cargarPrendas.mockResolvedValue([])
  render(<Pantalla usuario="ana" />)
  expect(await screen.findByText(/Añade prendas a tu armario/)).toBeInTheDocument()
  expect(screen.queryByText(/más prendas/)).not.toBeInTheDocument()
})

test('si falta ropa, pide más y no deja pedir', async () => {
  cargarPrendas.mockResolvedValue([
    prenda('c1', 'camisa'),
    prenda('v', 'vaquero', { temporadas: undefined }),
  ])
  render(<Pantalla usuario="ana" />)
  expect(await screen.findByText(/Añade más prendas a tu armario.*pendientes/)).toBeInTheDocument()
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

test('busco una prenda, la fijo, pido con ella y la quito', async () => {
  await abrir()
  pulsar('Partir de una prenda')
  fireEvent.change(screen.getByLabelText('Buscar en el armario'), { target: { value: 'c2' } })
  expect(screen.getAllByRole('listitem')).toHaveLength(1)
  pulsar(/polo/)

  expect(screen.getByRole('group', { name: 'Prenda fijada' })).toHaveTextContent('Con polo')
  pulsar('¿Qué me pongo?')
  await screen.findByText('Azul con azul.')
  expect(llamar).toHaveBeenCalledWith('/api/outfits', { fija: 'c2' }, expect.anything())

  pulsar('Quitar')
  expect(screen.getByRole('button', { name: 'Partir de una prenda' })).toBeInTheDocument()
  pulsar('¿Qué me pongo?')
  await screen.findByText('Azul con azul.')
  expect(llamar).toHaveBeenLastCalledWith('/api/outfits', {}, expect.anything())
})

test('puedo volver del selector sin elegir', async () => {
  await abrir()
  pulsar('Partir de una prenda')
  pulsar('Volver sin elegir')
  expect(screen.queryByRole('group', { name: 'Prenda fijada' })).not.toBeInTheDocument()
})

test('si no hay con qué combinarla, lo dice y no deja pedir', async () => {
  cargarPrendas.mockResolvedValue([ARMARIO[0], prenda('ve', 'vestido')])
  await abrir('c1')
  expect(screen.getByText(/Añade más prendas a tu armario para combinarla/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '¿Qué me pongo?' })).toBeDisabled()
  pulsar('Quitar')
  expect(screen.getByRole('button', { name: '¿Qué me pongo?' })).toBeEnabled()
})

const haceDias = (n: number) => new Date(Date.now() - n * 864e5).toLocaleDateString('sv-SE')

test('avisa si repito, lo apunto para hoy y lo deshago', async () => {
  localStorage.setItem('outfits-ana', JSON.stringify(DOS))
  cargarPrendas.mockResolvedValue([
    prenda('c1', 'camisa', { usos: [haceDias(2)] }),
    ARMARIO[1],
    prenda('v', 'vaquero', { usos: [haceDias(1)] }),
  ])
  await abrir()
  expect(screen.getByText('Llevaste la camisa hace 2 días.')).toBeInTheDocument()

  pulsar('Me lo pongo hoy')
  expect(await screen.findByText(/Apuntado para hoy/)).toBeInTheDocument()
  expect(marcarUso).toHaveBeenCalledWith(['c1', 'v'], haceDias(0), true)
  expect(screen.queryByText(/Llevaste/)).not.toBeInTheDocument()

  pulsar('Otro (1 de 2)')
  expect(screen.queryByText(/Llevaste/)).not.toBeInTheDocument() // El vaquero no cuenta.
  expect(screen.getByRole('button', { name: 'Me lo pongo hoy' })).toBeInTheDocument()

  pulsar('Otro (2 de 2)')
  pulsar('Deshacer')
  expect(await screen.findByRole('button', { name: 'Me lo pongo hoy' })).toBeInTheDocument()
  expect(marcarUso).toHaveBeenLastCalledWith(['c1', 'v'], haceDias(0), false)
})

test('si no se puede apuntar, lo dice', async () => {
  localStorage.setItem('outfits-ana', JSON.stringify(DOS))
  marcarUso.mockRejectedValue(new Error('sin red'))
  await abrir()
  pulsar('Me lo pongo hoy')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido apuntar')
  expect(screen.getByRole('button', { name: 'Me lo pongo hoy' })).toBeEnabled()
})

test('avisa si queda poca IA y la cifra se actualiza al pedir', async () => {
  cupo.mockResolvedValueOnce({ datos: { outfits: { quedan: 8, parte: 0.1 } } })
  cupo.mockResolvedValueOnce({ datos: { outfits: { quedan: 7, parte: 0.09 } } })
  await abrir()
  expect(await screen.findByText(/Queda poca.*unas 8 peticiones/)).toBeInTheDocument()
  pulsar('¿Qué me pongo?')
  expect(await screen.findByText(/unas 7 peticiones/)).toBeInTheDocument()
})

test('si está agotada no deja pedir y dice cuándo volver', async () => {
  cupo.mockResolvedValue({ datos: { outfits: { quedan: 0, parte: 0, espera: 1100 } } })
  await abrir()
  expect(await screen.findByText(/Vuelve en unos 20 minutos/)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '¿Qué me pongo?' })).toBeDisabled()
})

test('si el proveedor dice que se ha agotado, manda sobre el cálculo, también al volver', async () => {
  cupo.mockImplementation(async () => ({ datos: { outfits: { quedan: 50, parte: 0.7 } } }))
  llamar.mockResolvedValue({ error: 'Se ha agotado.', espera: 3000, cupo: 'outfits' })
  await abrir()
  pulsar('¿Qué me pongo?')
  expect(await screen.findByText(/Vuelve en unos 50 minutos/)).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()

  cleanup()
  await abrir()
  await screen.findByText(/Vuelve en/)
  expect(screen.getByRole('button', { name: '¿Qué me pongo?' })).toBeDisabled()
})

test('con el límite por minuto basta con el error', async () => {
  llamar.mockResolvedValue({ error: 'Espera un par de minutos.', espera: 30, cupo: 'outfits' })
  await abrir()
  pulsar('¿Qué me pongo?')
  expect(await screen.findByRole('alert')).toHaveTextContent('Espera')
  expect(screen.getByRole('button', { name: '¿Qué me pongo?' })).toBeEnabled()
})
