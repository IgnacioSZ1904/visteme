import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import MisTallas from './MisTallas.tsx'

const perfiles = vi.hoisted(() => ({ cargarPerfil: vi.fn(), guardarPerfil: vi.fn() }))
vi.mock('./perfiles.ts', () => perfiles)

const escribir = (campo: string, value: string) =>
  fireEvent.change(screen.getByLabelText(campo), { target: { value } })
const guardar = () => fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(cleanup)

test('guardo solo las tallas que quiero', async () => {
  perfiles.cargarPerfil.mockResolvedValue({ altura: 170, tallaArriba: 'M' })
  render(<MisTallas />)
  expect(await screen.findByLabelText('Altura (cm)')).toHaveValue('170')
  escribir('Altura (cm)', '1,75')
  guardar()
  expect(screen.getByText(/en centímetros/)).toBeInTheDocument()
  expect(perfiles.guardarPerfil).not.toHaveBeenCalled()

  escribir('Altura (cm)', '')
  escribir('Me gusta la ropa', 'ancha')
  guardar()
  expect(await screen.findByText('Guardado')).toBeInTheDocument()
  expect(perfiles.guardarPerfil).toHaveBeenCalledWith({ tallaArriba: 'M', ajuste: 'ancha' })
})

test('si no se puede guardar, lo dice', async () => {
  perfiles.cargarPerfil.mockResolvedValue({})
  perfiles.guardarPerfil.mockRejectedValue(new Error('red'))
  render(<MisTallas />)
  await screen.findByLabelText('Altura (cm)')
  guardar()
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido guardar')
  expect(screen.queryByText('Guardado')).not.toBeInTheDocument()
})

test('si las tallas no cargan, lo dice y no deja guardar encima', async () => {
  perfiles.cargarPerfil.mockRejectedValue(new Error('red'))
  render(<MisTallas />)
  expect(await screen.findByRole('alert')).toHaveTextContent('No se han podido cargar')
  expect(screen.queryByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
})
