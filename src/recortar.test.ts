import { expect, test } from 'vitest'
import { encuadrar, normalizar } from './recortar.ts'

// Una imagen de 10 × 10 donde solo se ven los puntos que se digan.
function imagen(visible: (x: number, y: number) => boolean) {
  const puntos = new Uint8ClampedArray(400)
  for (let i = 0; i < 100; i++) puntos[i * 4 + 3] = visible(i % 10, Math.floor(i / 10)) ? 255 : 0
  return puntos
}

test('encuadra la prenda', () => {
  const puntos = imagen((x, y) => x >= 2 && x <= 5 && y >= 3 && y <= 8)
  expect(encuadrar(puntos, 10)).toEqual({ x: 2, y: 3, ancho: 4, alto: 6 })
})

test('si casi no queda nada, no da el recorte por bueno', () => {
  expect(encuadrar(imagen(() => false), 10)).toBeUndefined()
  expect(encuadrar(imagen((x, y) => x === 1 && y === 1), 10)).toBeUndefined()
})

test('separa los colores por canales', () => {
  const foto = normalizar(new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255]))
  expect(foto).toHaveLength(6)
  expect(foto[0]).toBeCloseTo((1 - 0.485) / 0.229) // Rojo del primer punto.
  expect(foto[1]).toBeCloseTo(-0.485 / 0.229) // Rojo del segundo.
  expect(foto[5]).toBeCloseTo((1 - 0.406) / 0.225) // Azul del segundo.
})
