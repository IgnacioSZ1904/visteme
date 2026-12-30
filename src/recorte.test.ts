import { expect, test } from 'vitest'
import { arrastrar, ENTERA, ESQUINAS, esRecorte } from './recorte.ts'

const CENTRO = { x: 0.25, y: 0.25, ancho: 0.5, alto: 0.5 }

test.each([
  ['arriba izquierda', { x: 0.375, y: 0.5, ancho: 0.375, alto: 0.25 }],
  ['arriba derecha', { x: 0.25, y: 0.5, ancho: 0.625, alto: 0.25 }],
  ['abajo izquierda', { x: 0.375, y: 0.25, ancho: 0.375, alto: 0.75 }],
  ['abajo derecha', { x: 0.25, y: 0.25, ancho: 0.625, alto: 0.75 }],
  ['todo', { x: 0.375, y: 0.5, ancho: 0.5, alto: 0.5 }],
] as const)('arrastra %s', (parte, esperado) => {
  expect(arrastrar(CENTRO, parte, 0.125, 0.25)).toEqual(esperado)
})

test('no se sale de la foto ni se queda en nada', () => {
  for (const parte of [...ESQUINAS, 'todo'] as const) {
    for (const [dx, dy] of [[5, 5], [-5, -5], [5, -5], [-5, 5]]) {
      const r = arrastrar(CENTRO, parte, dx, dy)
      expect(esRecorte(r)).toBe(true)
      expect(Math.min(r.ancho, r.alto)).toBeGreaterThan(0.099)
    }
  }
  expect(arrastrar(ENTERA, 'todo', 0.3, 0.3)).toEqual(ENTERA)
})
