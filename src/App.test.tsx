import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

const auth = vi.hoisted(() => ({
  initialize: vi.fn(),
  onAuthStateChange: vi.fn(),
  signInWithOAuth: vi.fn(),
}))
vi.mock('./supabase.ts', () => ({ supabase: { auth } }))
vi.mock('./Armario.tsx', () => ({
  default: ({ alCombinar }: { alCombinar: (id: string) => void }) => (
    <>
      Aquí va el armario
      <button onClick={() => alCombinar('p1')}>Combinar</button>
    </>
  ),
}))
vi.mock('./Outfits.tsx', () => ({
  default: ({ idFija }: { idFija?: string }) => `Aquí van los outfits${idFija ? ` con ${idFija}` : ''}`,
}))
vi.mock('./Sugerencias.tsx', () => ({ default: () => 'Aquí van las sugerencias' }))
vi.mock('./Perfil.tsx', () => ({ default: () => 'Aquí va el perfil' }))

function conSesion(sesion: object | null) {
  auth.onAuthStateChange.mockImplementation((avisar) => {
    avisar('INITIAL_SESSION', sesion)
    return { data: { subscription: { unsubscribe: vi.fn() } } }
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  auth.initialize.mockResolvedValue({ error: null })
  auth.signInWithOAuth.mockResolvedValue({ error: null })
})
afterEach(cleanup)

test('sin sesión solo muestra el login', () => {
  conSesion(null)
  render(<App />)

  expect(screen.getByRole('button', { name: 'Entrar con Google' })).toBeInTheDocument()
  expect(screen.queryByText('Aquí va el armario')).not.toBeInTheDocument()
})

test('el botón de entrar abre Google', () => {
  conSesion(null)
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Entrar con Google' }))

  expect(auth.signInWithOAuth).toHaveBeenCalledWith({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
})

test('con sesión empieza en el armario y cambia de sección', () => {
  window.scrollTo = vi.fn()
  conSesion({ user: { id: '1' } })
  render(<App />)
  const ir = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

  expect(screen.getByText('Aquí va el armario')).not.toHaveClass('hidden')
  expect(screen.queryByRole('button', { name: 'Entrar con Google' })).not.toBeInTheDocument()

  const titulo = () => screen.getByRole('heading', { level: 1 }).textContent
  expect(titulo()).toBe('Mi armario')

  ir('Conjuntos')
  expect(titulo()).toBe('Mis conjuntos')
  expect(screen.getByText('Aquí van los outfits')).toBeInTheDocument()
  expect(screen.getByText('Aquí va el armario')).toHaveClass('hidden')

  ir('Armario')
  expect(screen.getByText('Aquí va el armario')).not.toHaveClass('hidden')
  expect(screen.queryByText('Aquí van los outfits')).not.toBeInTheDocument()

  ir('Combinar')
  expect(screen.getByText('Aquí van los outfits con p1')).toBeInTheDocument()

  ir('Recomendaciones')
  expect(screen.getByText('Aquí van las sugerencias')).toBeInTheDocument()

  ir('Perfil')
  expect(screen.getByText('Aquí va el perfil')).toBeInTheDocument()
})

test.each([
  ['access_denied', 'unspecified_code', 'Has cancelado la entrada con Google.'],
  ['access_denied', 'signup_disabled', 'Ahora mismo no se admiten cuentas nuevas.'],
  ['server_error', 'unexpected_failure', 'No se ha podido entrar. Inténtalo de nuevo.'],
])('explica en español el error %s / %s', async (error, code, texto) => {
  conSesion(null)
  auth.initialize.mockResolvedValue({ error: { message: '', details: { error, code } } })
  render(<App />)

  expect(await screen.findByRole('alert')).toHaveTextContent(texto)
})

test('avisa si no se puede abrir Google', async () => {
  conSesion(null)
  auth.signInWithOAuth.mockResolvedValue({ error: { message: 'sin red' } })
  render(<App />)
  fireEvent.click(screen.getByRole('button', { name: 'Entrar con Google' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido entrar.')
})
