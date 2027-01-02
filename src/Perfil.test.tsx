import type { User } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Perfil from './Perfil.tsx'

const { cargarPrendas, signOut } = vi.hoisted(() => ({ cargarPrendas: vi.fn(), signOut: vi.fn() }))
vi.mock('./prendas.ts', () => ({ cargarPrendas }))
vi.mock('./supabase.ts', () => ({ supabase: { auth: { signOut } } }))
vi.mock('./MisTallas.tsx', () => ({ default: () => 'Aquí van las tallas' }))
vi.mock('./CopiaArmario.tsx', () => ({ default: () => 'Aquí va la copia' }))

const usuario = {
  id: 'ana',
  email: 'ana@example.com',
  user_metadata: { full_name: 'Ana García' },
} as unknown as User
const camisa = {
  id: '1',
  tipo: 'camisa',
  marca: 'Zara',
  modelo: 'Basic',
  archivada: false,
  valoracion: 5,
  usos: ['2026-12-20', '2026-12-21'],
}
const pulsar = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const cifras = () => screen.getAllByRole('definition').map((d) => d.textContent)

beforeEach(() => {
  vi.resetAllMocks()
  window.scrollTo = vi.fn(() => Promise.resolve()) // Como los navegadores nuevos.
  vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(cleanup)

test('enseña mis datos y las estadísticas del armario', async () => {
  cargarPrendas.mockResolvedValue([
    { ...camisa, id: '2', valoracion: 3, usos: ['2026-12-21'] },
    camisa,
    { ...camisa, id: '3', archivada: true, usos: ['2026-11-01', '2026-11-02', '2026-11-03'] },
  ])
  render(<Perfil usuario={usuario} />)
  expect(screen.getByRole('heading', { name: 'Ana García' })).toBeInTheDocument()
  expect(screen.getByText('ana@example.com')).toBeInTheDocument()
  expect(await screen.findByText('camisa Zara Basic')).toBeInTheDocument()
  expect(screen.getByText('2 días')).toBeInTheDocument()
  expect(cifras()).toEqual(['2', '5', '2'])
})

test('con el armario vacío no hay prenda más puesta', async () => {
  cargarPrendas.mockResolvedValue([])
  render(<Perfil usuario={usuario} />)
  await vi.waitFor(() => expect(cifras()).toEqual(['0', '0', '0']))
  expect(screen.queryByText('Lo que más te pones')).not.toBeInTheDocument()
})

test('abro cada opción, vuelvo y puedo salir, aunque fallen las estadísticas', async () => {
  cargarPrendas.mockRejectedValue(new Error('red'))
  render(<Perfil usuario={usuario} />)
  expect(await screen.findByRole('alert')).toHaveTextContent('tus estadísticas')
  expect(screen.queryByText(/Aquí va/)).not.toBeInTheDocument()

  pulsar('Mis tallas')
  expect(screen.getByText('Aquí van las tallas')).toBeInTheDocument()
  expect(screen.queryByText('ana@example.com')).not.toBeInTheDocument()
  pulsar('Volver al perfil')
  pulsar('Cómo se usa')
  pulsar('Saltar')
  pulsar('Copia de seguridad')
  expect(screen.getByText('Aquí va la copia')).toBeInTheDocument()
  pulsar('Volver al perfil')
  pulsar('Salir')
  expect(signOut).toHaveBeenCalledWith({ scope: 'local' })
})
