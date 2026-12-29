import { expect, test } from 'vitest'
import { filtrar, SIN_FILTROS, type Filtros } from './filtros.ts'
import type { Prenda } from './prenda.ts'

const PRENDAS: Prenda[] = [
  {
    marca: "Levi's",
    modelo: '501 Original',
    talla: '42',
    color: 'azul',
    tipo: 'vaquero',
    temporadas: ['otoño', 'invierno'],
    estilos: ['casual'],
  },
  {
    detalle: 'de hombre, cuello alto',
    talla: 'M',
    color: 'blanco',
    colorSecundario: 'azul',
    tipo: 'jersey',
    temporadas: ['invierno'],
    estilos: ['casual', 'elegante'],
  },
  { marca: 'Nike', modelo: 'Pantalón Tech', talla: 'M', color: 'negro' }, // Pendiente.
]

const buscar = (filtros: Partial<Filtros>) =>
  filtrar(PRENDAS, { ...SIN_FILTROS, ...filtros }).map((p) => PRENDAS.indexOf(p))

test('sin filtros salen todas, también las pendientes', () => {
  expect(buscar({})).toEqual([0, 1, 2])
})

test.each<[Partial<Filtros>, number[]]>([
  [{ zona: 'arriba' }, [1]],
  [{ color: 'azul' }, [0, 1]],
  [{ temporada: 'otoño' }, [0]],
  [{ estilo: 'elegante' }, [1]],
  [{ color: 'azul', temporada: 'invierno', estilo: 'casual', zona: 'abajo' }, [0]],
  [{ zona: 'calzado' }, []],
])('filtra por %j', (filtros, esperadas) => {
  expect(buscar(filtros)).toEqual(esperadas)
})

test.each([
  ['LEVI', [0]],
  ['pantalon', [2]],
  ['  azul   501 ', [0]],
  ['cuello alto', [1]],
  ['vaquero nike', []],
])('busca «%s» sin fijarse en mayúsculas, tildes ni orden', (texto, esperadas) => {
  expect(buscar({ texto })).toEqual(esperadas)
})
