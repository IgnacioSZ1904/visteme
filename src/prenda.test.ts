import { describe, expect, test } from 'vitest'
import {
  completarPrenda,
  estaPendiente,
  TIPOS,
  validarAlta,
  validarAnalisis,
  ZONAS,
  type Analisis,
} from './prenda.ts'

const analisis: Analisis = {
  tipo: 'camisa',
  color: 'blanco',
  colorSecundario: 'azul',
  temporadas: ['primavera', 'verano'],
  estilos: ['casual', 'elegante'],
}

describe('alta de una prenda', () => {
  test('acepta foto y talla', () => {
    expect(validarAlta({ foto: 'camisa.jpg', talla: ' M ' })).toEqual({
      ok: true,
      valor: { foto: 'camisa.jpg', talla: 'M' },
    })
  })

  test('acepta modelo, talla y color sin foto', () => {
    expect(validarAlta({ modelo: "Levi's 501", talla: '42', color: 'azul' })).toEqual({
      ok: true,
      valor: { modelo: "Levi's 501", talla: '42', color: 'azul' },
    })
  })

  test('rechaza un alta sin talla', () => {
    expect(validarAlta({ foto: 'camisa.jpg', talla: '  ' })).toEqual({
      ok: false,
      errores: { talla: 'Falta la talla' },
    })
  })

  test('sin foto, indica si falta el modelo o el color', () => {
    expect(validarAlta({ talla: '42', color: 'azul' })).toEqual({
      ok: false,
      errores: { modelo: 'Sin foto hace falta el modelo' },
    })
    expect(validarAlta({ talla: '42', modelo: "Levi's 501" })).toEqual({
      ok: false,
      errores: { color: 'Sin foto hace falta el color' },
    })
  })

  test('rechaza un color fuera de la paleta', () => {
    expect(validarAlta({ foto: 'camisa.jpg', talla: 'M', color: 'fosforito' })).toEqual({
      ok: false,
      errores: { color: 'El color no está en la lista' },
    })
  })
})

describe('análisis del LLM', () => {
  test('acepta un análisis válido, con o sin color secundario', () => {
    expect(validarAnalisis(analisis)).toEqual({ ok: true, valor: analisis })
    expect(validarAnalisis({ ...analisis, colorSecundario: null }).ok).toBe(true)
  })

  test.each([
    ['tipo', 'pantalón raro'],
    ['tipo', 'toString'],
    ['color', 'fosforito'],
    ['colorSecundario', 'fosforito'],
    ['temporadas', ['verano', 'monzón']],
    ['temporadas', []],
    ['estilos', ['gótico']],
    ['estilos', 'casual'],
  ])('rechaza %s = %j', (campo, valor) => {
    const resultado = validarAnalisis({ ...analisis, [campo]: valor })

    expect(resultado.ok ? [] : Object.keys(resultado.errores)).toEqual([campo])
  })

  test.each([null, 'hola', 3, []])('rechaza una respuesta que no es un objeto: %j', (datos) => {
    expect(validarAnalisis(datos).ok).toBe(false)
  })
})

describe('prenda', () => {
  test('está pendiente hasta que se analiza', () => {
    const alta = { foto: 'camisa.jpg', talla: 'M' }

    expect(estaPendiente(alta)).toBe(true)
    expect(completarPrenda(alta, analisis)).toEqual({ ...alta, ...analisis })
    expect(estaPendiente(completarPrenda(alta, analisis))).toBe(false)
  })

  test('conserva el color que indicó el usuario', () => {
    const alta = { modelo: 'Oxford', talla: 'M', color: 'celeste' } as const

    expect(completarPrenda(alta, analisis).color).toBe('celeste')
  })

  test('cada tipo pertenece a una zona conocida', () => {
    for (const zona of Object.values(TIPOS)) expect(ZONAS).toContain(zona)
  })
})
