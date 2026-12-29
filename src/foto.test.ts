import { expect, test } from 'vitest'
import { medidas } from './foto.ts'

test.each([
  ['vertical', 3024, 4032, { ancho: 900, alto: 1200 }],
  ['horizontal', 4032, 3024, { ancho: 1200, alto: 900 }],
  ['pequeña, sin ampliarla', 800, 600, { ancho: 800, alto: 600 }],
])('reduce una foto %s', (_caso, ancho, alto, esperado) => {
  expect(medidas(ancho, alto)).toEqual(esperado)
})
