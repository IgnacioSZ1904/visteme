import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import BorrarCuenta from './BorrarCuenta.tsx'

const { llamar, signOut } = vi.hoisted(() => ({ llamar: vi.fn(), signOut: vi.fn() }))
vi.mock('./llamar.ts', () => ({ llamar }))
vi.mock('./supabase.ts', () => ({ supabase: { auth: { signOut } } }))

const alIrACopia = vi.fn()
const boton = () => screen.getByRole('button', { name: 'Eliminar mi cuenta' })
const escribir = (value: string) =>
  fireEvent.change(screen.getByLabelText('Escribe ELIMINAR para confirmar'), { target: { value } })

beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  localStorage.setItem('outfits-ana', '[1]')
  localStorage.setItem('copia-ana', '["2026-12-31"]')
  localStorage.setItem('outfits-luis', '[2]')
  render(<BorrarCuenta usuario="ana" alIrACopia={alIrACopia} />)
})
afterEach(cleanup)

test('solo borra tras escribir ELIMINAR, y deja el móvil limpio', async () => {
  llamar.mockResolvedValue({ datos: { ok: true } })
  expect(boton()).toBeDisabled()
  escribir('borra')
  expect(boton()).toBeDisabled()
  fireEvent.submit(boton().closest('form')!)
  expect(llamar).not.toHaveBeenCalled()

  escribir('eliminar ')
  fireEvent.click(boton())
  await vi.waitFor(() => expect(signOut).toHaveBeenCalledWith({ scope: 'local' }))
  expect(llamar).toHaveBeenCalledWith(
    '/api/borrar-cuenta',
    { confirmacion: 'ELIMINAR' },
    expect.anything(),
  )
  expect(Object.keys(localStorage)).toEqual(['outfits-luis'])
})

test('si falla lo dice, no sale y se puede repetir', async () => {
  llamar.mockResolvedValue({ error: 'No se ha podido borrar todo.' })
  escribir('ELIMINAR')
  fireEvent.click(boton())
  expect(await screen.findByRole('alert')).toHaveTextContent('No se ha podido borrar todo.')
  expect(signOut).not.toHaveBeenCalled()
  expect(localStorage).toHaveLength(3)
  expect(boton()).toBeEnabled()
})

test('lleva a la copia', () => {
  fireEvent.click(screen.getByRole('button', { name: 'Ir a la copia' }))
  expect(alIrACopia).toHaveBeenCalled()
})
