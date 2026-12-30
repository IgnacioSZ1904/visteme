import { expect, test } from 'vitest'
import type { Tipo } from './prenda.ts'
import { avisoDeRepetir, conUso, haceCuanto, ultimoUso } from './uso.ts'

const HOY = '2027-01-02'
const prenda = (tipo: Tipo, ...usos: string[]) => ({ tipo, usos })

test.each([
  [prenda('camisa', '2026-12-31'), 'Llevaste la camisa hace 2 días.'],
  [prenda('camiseta de tirantes', '2027-01-01'), 'Llevaste la camiseta de tirantes ayer.'],
  [prenda('vestido', HOY), 'Llevaste el vestido hoy.'],
  [prenda('polo', '2026-12-26'), 'Llevaste el polo hace 7 días.'],
  [prenda('polo', '2026-12-25'), undefined],
  [prenda('polo'), undefined],
  [prenda('vaquero', HOY), undefined],
  [prenda('abrigo', HOY), undefined],
  [prenda('zapatillas', HOY), undefined],
])('avisa solo de lo de arriba o cuerpo entero, durante 7 días (%#)', (p, aviso) => {
  expect(avisoDeRepetir([prenda('botas', HOY), p], HOY)).toBe(aviso)
})

test('cuenta bien los días cuando cambia la hora', () => {
  expect(haceCuanto('2026-10-24', '2026-10-26')).toBe('hace 2 días')
})

test('el último uso es el más reciente, y marcar dos veces no lo duplica', () => {
  const p = conUso(conUso(prenda('polo', HOY, '2026-12-01'), HOY, true), HOY, true)
  expect(p.usos).toHaveLength(2)
  expect(ultimoUso(p)).toBe(HOY)
  expect(conUso(p, HOY, false).usos).toEqual(['2026-12-01'])
})
