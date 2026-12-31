import { expect, test } from 'vitest'
import { avisoDeCupo, duracion } from './cupo.ts'

test.each([
  [10, 'unos 5 minutos'],
  [864, 'unos 15 minutos'],
  [3500, 'una hora'],
  [3601, 'unas 2 horas'],
])('%i segundos son %s', (segundos, texto) => expect(duracion(segundos)).toBe(texto))

test('solo avisa si queda poco', () => {
  expect(avisoDeCupo('outfits', { quedan: 20, parte: 0.2 })).toBeUndefined()
  expect(avisoDeCupo('outfits', { quedan: 8, parte: 0.1 })).toMatch(/Queda poca.*unas 8 peticiones/)
  expect(avisoDeCupo('outfits', { quedan: 0, parte: 0.01, espera: 1100 })).toMatch(
    /agotado.*Vuelve en unos 20 minutos/,
  )
  expect(avisoDeCupo('busquedas', { quedan: 100, parte: 0.1 })).toMatch(/pocas.*100/)
  // Una petición de sugerencias gasta tres.
  expect(avisoDeCupo('busquedas', { quedan: 2, parte: 0.002 })).toMatch(/agotado/)
})
