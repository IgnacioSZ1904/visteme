import { expect, test } from 'vitest'
import { ESTILOS, TEMPORADAS, TIPOS, type Tipo } from '../src/prenda.ts'
import { quitarIncoherencias } from './coherencia.ts'

const TODO = { temporadas: [...TEMPORADAS], estilos: [...ESTILOS] }

test('un abrigo no es de verano ni de deporte', () => {
  expect(quitarIncoherencias({ tipo: 'abrigo', ...TODO })).toEqual({
    tipo: 'abrigo',
    temporadas: ['primavera', 'otoño', 'invierno'],
    estilos: ['casual', 'elegante', 'fiesta'],
  })
})

test.each(['camisa', 'zapatos', 'americana'] as const)('%s no es de deporte', (tipo) => {
  expect(quitarIncoherencias({ tipo, ...TODO }).estilos).not.toContain('deporte')
})

test('no toca lo que tiene sentido', () => {
  const zapatillas = { tipo: 'zapatillas', temporadas: ['verano'], estilos: ['deporte'] } as const
  const analisis = { ...zapatillas, temporadas: [...zapatillas.temporadas], estilos: [...zapatillas.estilos] }
  expect(quitarIncoherencias(analisis)).toEqual(analisis)
})

test('si todo lo propuesto era incoherente, deja lo prudente', () => {
  expect(
    quitarIncoherencias({ tipo: 'bufanda', temporadas: ['verano'], estilos: ['deporte'] }),
  ).toEqual({ tipo: 'bufanda', temporadas: ['primavera', 'otoño', 'invierno'], estilos: ['casual'] })
})

test('ningún tipo se queda sin temporadas ni estilos', () => {
  for (const tipo of Object.keys(TIPOS) as Tipo[]) {
    const { temporadas, estilos } = quitarIncoherencias({ tipo, ...TODO })
    expect(temporadas.length).toBeGreaterThan(0)
    expect(estilos.length).toBeGreaterThan(0)
  }
})
