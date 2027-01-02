import { expect, test } from 'vitest'
import { compatibles, esConjunto, hayConjunto } from './outfit.ts'
import type { Tipo } from './prenda.ts'

const ropa = (...tipos: Tipo[]) => tipos.map((tipo) => ({ tipo }))

test.each([
  [ropa('camisa', 'vaquero'), true],
  [ropa('vestido'), true],
  [ropa('camisa', 'botas'), false],
  [ropa('falda'), false],
  [ropa('gorra'), false],
  [[], false],
])('dice si da para vestirse (%#)', (prendas, da) => {
  expect(hayConjunto(prendas)).toBe(da)
})

test.each([
  [ropa('camisa', 'vaquero', 'zapatos'), true],
  [ropa('camisa', 'vaquero', 'zapatos', 'abrigo', 'bufanda', 'gorro'), true],
  [ropa('vestido', 'sandalias'), true],
  [ropa('camisa', 'vaquero'), false],
  [ropa('camisa', 'zapatos'), false],
  [ropa('camisa', 'polo', 'vaquero', 'zapatos'), false],
  [ropa('vestido', 'vaquero', 'zapatos'), false],
  [ropa('camisa', 'vaquero', 'zapatos', 'botas'), false],
  [ropa('camisa', 'vaquero', 'zapatos', 'abrigo', 'chaqueta'), false],
])('distingue lo que es un conjunto (%#)', (prendas, vale) => {
  expect(esConjunto(prendas, true)).toBe(vale)
})

test.each([
  ['camisa', ['camisa', 'vaquero', 'zapatos', 'botas', 'gorra']],
  ['vaquero', ['camisa', 'polo', 'vaquero', 'zapatos', 'botas', 'gorra']],
  ['vestido', ['vestido', 'zapatos', 'botas', 'gorra']],
  ['botas', ['camisa', 'polo', 'vaquero', 'vestido', 'botas', 'gorra']],
  ['gorra', ['camisa', 'polo', 'vaquero', 'vestido', 'zapatos', 'botas', 'gorra']],
] as [Tipo, Tipo[]][])('con %s solo pueden ir las que no la repiten', (fijada, esperadas) => {
  const armario = ropa('camisa', 'polo', 'vaquero', 'vestido', 'zapatos', 'botas', 'gorra')
  const fija = armario.find((p) => p.tipo === fijada)!
  expect(compatibles(armario, fija).map((p) => p.tipo)).toEqual(esperadas)
})

test('una camisa no se completa con un vestido', () => {
  const armario = ropa('camisa', 'vestido', 'zapatos')
  expect(hayConjunto(armario)).toBe(true)
  expect(hayConjunto(compatibles(armario, armario[0]))).toBe(false)
})

test('sin calzado en el armario, no lo exige', () => {
  expect(esConjunto(ropa('camisa', 'vaquero'), false)).toBe(true)
})
