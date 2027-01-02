import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import UsoIA from './UsoIA.tsx'

const { llamar } = vi.hoisted(() => ({ llamar: vi.fn() }))
vi.mock('./llamar.ts', () => ({ llamar }))
beforeEach(() => void vi.resetAllMocks())
afterEach(cleanup)

test('enseña lo que queda de cada cupo y lo que he gastado', async () => {
  llamar.mockResolvedValue({
    datos: {
      outfits: { quedan: 40, parte: 0.6, tokens: { quedan: 120000, total: 200000, tuyos: 9000 } },
      prendas: {
        quedan: 0,
        parte: 0,
        espera: 1100,
        tokens: { quedan: 0, total: 200000, tuyos: 0 },
      },
    },
  })
  render(<UsoIA />)
  expect(await screen.findByText('Quedan unas 40 peticiones')).toBeInTheDocument()
  expect(screen.getByRole('meter', { name: 'Conjuntos y recomendaciones' })).toHaveAttribute(
    'aria-valuenow',
    '60',
  )
  expect(
    screen.getByText('120.000 de 200.000 tokens. Tú has gastado 9.000 en las últimas 24 horas.'),
  ).toBeInTheDocument()
  expect(screen.getByText('Agotado. Vuelve en unos 20 minutos')).toBeInTheDocument()
  expect(screen.getByText('Ahora mismo no se sabe cuánto queda.')).toBeInTheDocument()
})

test('si falla, lo dice', async () => {
  llamar.mockResolvedValue({ error: 'No se ha podido saber cuánto queda.' })
  render(<UsoIA />)
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido saber')
})
