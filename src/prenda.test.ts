import { describe, expect, test } from 'vitest'
import {
  estaPendiente,
  textoDeBusqueda,
  TIPOS,
  validarAlta,
  validarAnalisis,
  validarFicha,
  ZONAS,
  type Analisis,
} from './prenda.ts'

const analisis: Analisis = {
  tipo: 'camisa',
  temporadas: ['primavera', 'verano'],
  estilos: ['casual', 'elegante'],
}
const CON_MODELO = { marca: "Levi's", modelo: '501', talla: '42', color: 'azul' }
const SIN_MODELO = { tipo: 'camiseta', talla: 'M', color: 'negro', detalle: 'de hombre, ancha' }

const errores = (datos: Parameters<typeof validarAlta>[0]) => {
  const r = validarAlta(datos)
  return r.ok ? {} : r.errores
}

describe('alta de una prenda', () => {
  test('acepta marca, modelo, talla y color, sin espacios de sobra', () => {
    expect(validarAlta({ ...CON_MODELO, modelo: ' 501 ' })).toEqual({ ok: true, valor: CON_MODELO })
  })

  test('sin modelo, acepta tipo, descripción, talla y color', () => {
    expect(validarAlta(SIN_MODELO)).toEqual({ ok: true, valor: SIN_MODELO })
  })

  test('dice todo lo que falta', () => {
    expect(errores({ marca: ' ', modelo: '', talla: '', color: '' })).toEqual({
      marca: 'Falta la marca',
      modelo: 'Falta el modelo',
      talla: 'Falta la talla',
      color: 'Falta el color',
    })
    expect(errores({ tipo: '', talla: 'M', color: 'negro' })).toEqual({
      tipo: 'Falta el tipo de prenda',
      detalle: 'Falta la descripción',
    })
  })

  test('rechaza un color o un tipo fuera de la lista', () => {
    expect(Object.keys(errores({ ...CON_MODELO, color: 'fosforito' }))).toEqual(['color'])
    expect(Object.keys(errores({ ...SIN_MODELO, tipo: 'toString' }))).toEqual(['tipo'])
  })
})

describe('análisis del LLM', () => {
  test('acepta un análisis válido y descarta lo que sobra', () => {
    expect(validarAnalisis({ ...analisis, color: 'rojo' })).toEqual({ ok: true, valor: analisis })
  })

  test.each([
    ['tipo', 'pantalón raro'],
    ['tipo', 'toString'],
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

describe('ficha de una prenda guardada', () => {
  const FICHA = {
    ...CON_MODELO,
    ...analisis,
    detalle: '',
    colorSecundario: '',
  }
  const VACIA = { ...FICHA, tipo: '', temporadas: [], estilos: [] }
  const fallos = (datos: Parameters<typeof validarFicha>[0], pendiente = false) => {
    const r = validarFicha(datos, pendiente)
    return r.ok ? [] : Object.keys(r.errores)
  }

  test('acepta todos los datos', () => {
    expect(
      validarFicha({ ...FICHA, detalle: ' rotos ', colorSecundario: 'blanco' }, false),
    ).toEqual({
      ok: true,
      valor: { ...CON_MODELO, ...analisis, detalle: 'rotos', colorSecundario: 'blanco' },
    })
  })

  test('guarda las estrellas y su explicación, que es opcional', () => {
    const valorar = (valoracion: string, nota: string) => {
      const r = validarFicha({ ...FICHA, valoracion, nota }, false)
      return r.ok && [r.valor.valoracion, r.valor.nota]
    }
    expect(valorar('4', ' larga ')).toEqual([4, 'larga'])
    expect(valorar('4', ' ')).toEqual([4, undefined])
    expect(valorar('', 'larga')).toEqual([undefined, undefined])
    expect(valorar('6', '')).toEqual([undefined, undefined])
  })

  test('no deja vaciar lo obligatorio', () => {
    expect(fallos({ ...FICHA, talla: ' ' })).toEqual(['talla'])
    expect(fallos({ ...FICHA, marca: '' })).toEqual(['marca'])
    expect(fallos({ ...FICHA, marca: '', modelo: '' })).toEqual(['detalle'])
    expect(fallos(VACIA)).toEqual(['tipo', 'temporadas', 'estilos'])
  })

  test('una pendiente se puede corregir y sigue pendiente', () => {
    const r = validarFicha({ ...VACIA, talla: '44' }, true)
    expect(r.ok && r.valor.talla).toBe('44')
    expect(r.ok && estaPendiente(r.valor)).toBe(true)
    expect(fallos({ ...VACIA, temporadas: ['verano'] }, true)).toEqual(['tipo', 'estilos'])
  })
})

describe('prenda', () => {
  test('está pendiente hasta que se completa, aunque ya tenga tipo', () => {
    const alta = { talla: 'M', color: 'negro', tipo: 'camisa' } as const

    expect(estaPendiente(alta)).toBe(true)
    expect(estaPendiente({ ...alta, ...analisis })).toBe(false)
  })

  test('su foto se busca por marca y modelo o por la descripción', () => {
    const comun = { talla: 'M', color: 'negro', tipo: 'polo' } as const

    expect(textoDeBusqueda({ ...comun, marca: 'Lacoste', modelo: 'L.12.12' })).toBe(
      'Lacoste L.12.12 negro',
    )
    expect(textoDeBusqueda({ ...comun, detalle: 'ancho' })).toBe('polo ancho negro')
    expect(textoDeBusqueda(comun)).toBe('polo negro')
  })

  test('cada tipo pertenece a una zona conocida', () => {
    for (const zona of Object.values(TIPOS)) expect(ZONAS).toContain(zona)
  })
})
