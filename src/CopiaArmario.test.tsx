import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import CopiaArmario from './CopiaArmario.tsx'
import { CopiaNoValida } from './copia.ts'

const copias = vi.hoisted(() => ({ prepararCopia: vi.fn(), recuperarCopia: vi.fn() }))
vi.mock('./copias.ts', () => copias)

const archivo = new File(['zip'], 'visteme-2026-12-31.zip')
const alRecuperarTallas = vi.fn()
const share = vi.fn()
const pulsar = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
const elegir = () =>
  fireEvent.change(screen.getByLabelText('Recuperar una copia'), { target: { files: [archivo] } })
const pintar = () =>
  render(<CopiaArmario usuario="ana" alRecuperarTallas={alRecuperarTallas} />)
const recuperado = { nuevas: 0, yaEstaban: 0, fallidas: 0, ilegibles: 0, sinFoto: 0, perfil: false }

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  Object.assign(navigator, { canShare: () => true, share })
  copias.prepararCopia.mockResolvedValue({ archivo, prendas: 12, sinFoto: 1 })
})
afterEach(cleanup)

test('preparo la copia, la guardo desde el menú de compartir y recuerda la fecha', async () => {
  pintar()
  expect(screen.getByText(/Aún no has guardado/)).toBeInTheDocument()
  pulsar('Preparar copia')
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Copia lista, con 12 prendas. Fotos que no se han podido descargar: 1.',
  )
  pulsar('Guardar archivo')
  expect(await screen.findByText('Copia guardada')).toBeInTheDocument()
  expect(share).toHaveBeenCalledWith({ files: [archivo] })

  cleanup()
  pintar()
  expect(screen.getByText(/Última copia en este dispositivo: hoy/)).toBeInTheDocument()
})

test('si cierro el menú sin guardar, la copia sigue lista', async () => {
  share.mockRejectedValue(new DOMException('', 'AbortError'))
  pintar()
  pulsar('Preparar copia')
  await screen.findByRole('status')
  pulsar('Guardar archivo')
  await vi.waitFor(() => expect(share).toHaveBeenCalled())
  expect(screen.getByRole('button', { name: 'Guardar archivo' })).toBeInTheDocument()
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  expect(screen.getByText(/Aún no has guardado/)).toBeInTheDocument()
})

test('en el ordenador se descarga', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  URL.createObjectURL = vi.fn(() => 'blob:x')
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  pintar()
  pulsar('Preparar copia')
  await screen.findByRole('status')
  pulsar('Guardar archivo')
  expect(await screen.findByText('Copia guardada')).toBeInTheDocument()
  expect(click).toHaveBeenCalled()
  expect(share).not.toHaveBeenCalled()
})

test('al recuperar cuenta lo que ha pasado', async () => {
  copias.recuperarCopia.mockResolvedValue({
    nuevas: 1,
    yaEstaban: 11,
    fallidas: 2,
    ilegibles: 1,
    sinFoto: 3,
    perfil: true,
  })
  pintar()
  elegir()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'No se han podido recuperar 2 prendas. Repítelo con la misma copia.',
  )
  expect(screen.getByRole('status')).toHaveTextContent(
    'Recuperado: 1 prenda. Sin cambios, porque ya estaban: 11 prendas. Dañadas en el archivo: 1 prenda. Fotos que faltan en la copia: 3. También tus tallas.',
  )
  expect(copias.recuperarCopia).toHaveBeenCalledWith(archivo)
  expect(alRecuperarTallas).toHaveBeenCalled()
})

test('si no vienen tallas, no se vuelven a cargar', async () => {
  copias.recuperarCopia.mockResolvedValue({ ...recuperado, nuevas: 2 })
  pintar()
  elegir()
  expect(await screen.findByText('Recuperado: 2 prendas.')).toBeInTheDocument()
  expect(alRecuperarTallas).not.toHaveBeenCalled()
})

test.each([
  [new CopiaNoValida(), 'no es una copia de Visteme'],
  [new Error('red'), 'No se ha podido recuperar la copia'],
])('si falla al recuperar, lo dice', async (fallo, texto) => {
  copias.recuperarCopia.mockRejectedValue(fallo)
  pintar()
  elegir()
  expect(await screen.findByRole('alert')).toHaveTextContent(texto)
})

test('si falla al preparar, lo dice', async () => {
  copias.prepararCopia.mockRejectedValue(new Error('red'))
  pintar()
  pulsar('Preparar copia')
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido preparar')
})
