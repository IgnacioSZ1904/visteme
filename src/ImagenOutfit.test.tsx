import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import ImagenOutfit from './ImagenOutfit.tsx'
import type { Tipo } from './prenda.ts'
import type { PrendaGuardada } from './prendas.ts'

const prenda = (tipo: Tipo, mas: Partial<PrendaGuardada> = {}): PrendaGuardada => ({
  id: tipo,
  tipo,
  talla: 'M',
  color: 'azul',
  archivada: false,
  usos: [],
  fotoUrl: `https://tienda.es/${tipo}.jpg`,
  ...mas,
})
const orden = () => screen.getAllByRole('img').map((img) => img.getAttribute('alt'))

afterEach(cleanup)

test('coloca las prendas como puestas, sea cual sea el orden del LLM', () => {
  const tipos: Tipo[] = ['gorra', 'zapatos', 'vaquero', 'bufanda', 'abrigo', 'camisa']
  render(<ImagenOutfit prendas={tipos.map((t) => prenda(t))} />)
  expect(orden()).toEqual(['camisa', 'vaquero', 'zapatos', 'abrigo', 'gorra', 'bufanda'])
})

test('vale con un vestido solo', () => {
  render(<ImagenOutfit prendas={[prenda('vestido')]} />)
  expect(orden()).toEqual(['vestido'])
})

test('al tocar una prenda dice cuál es, y al volver a tocarla lo quita', () => {
  render(
    <ImagenOutfit
      prendas={[
        prenda('camisa', { marca: 'Zara', modelo: 'Oxford' }),
        prenda('falda', { detalle: 'de cuadros' }),
      ]}
    />,
  )
  const tocar = (name: string) => fireEvent.click(screen.getByRole('button', { name }))
  tocar('camisa')
  expect(screen.getByRole('status')).toHaveTextContent('camisa Zara Oxford')
  tocar('falda')
  expect(screen.getByRole('status')).toHaveTextContent('falda de cuadros')
  tocar('falda')
  expect(screen.getByRole('status')).toHaveTextContent('Toca una prenda')
})

test('la que no tiene foto sale con su nombre', () => {
  render(<ImagenOutfit prendas={[prenda('polo', { fotoUrl: undefined, detalle: 'ancho' })]} />)
  expect(screen.getByRole('button', { name: 'polo ancho' })).toBeInTheDocument()
})
