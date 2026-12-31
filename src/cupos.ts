import { useCallback, useEffect, useState } from 'react'
import { avisoDeCupo, type Cupos, estaAgotado, type NombreCupo } from './cupo.ts'
import { llamar } from './llamar.ts'

export function cargarCupos() {
  return llamar<Cupos>('/api/cupo', {}, 'No se ha podido saber cuánto queda. Prueba más tarde.')
}

const DEL_DIA = 120 // Una espera más corta es del límite por minuto: basta con el error.

// Cuándo se podrá volver a pedir, según el propio proveedor. Manda sobre el cálculo.
const agotadosHasta = new Map<NombreCupo, number>()

export function olvidarAgotados() {
  agotadosHasta.clear()
}

// El aviso si queda poco de alguno de los cupos. Si no se sabe cuánto queda, no molesta.
export function useCupo(...nombres: NombreCupo[]) {
  const [cupos, setCupos] = useState<Cupos>({})

  const actualizar = useCallback(async () => {
    const { datos = {} } = await cargarCupos()
    const ahora = Date.now()
    for (const [nombre, hasta] of agotadosHasta) {
      const espera = (hasta - ahora) / 1000
      if (espera > 0) datos[nombre] = { quedan: 0, parte: 0, espera }
    }
    setCupos(datos)
  }, [])

  useEffect(() => {
    void Promise.resolve().then(actualizar)
  }, [actualizar])

  const suyos = nombres.flatMap((nombre) => {
    const cupo = cupos[nombre]
    return cupo ? { nombre, cupo } : []
  })
  const agotado = suyos.find(({ nombre, cupo }) => estaAgotado(nombre, cupo))
  const espera = agotado?.cupo.espera

  // Pasada la espera, se vuelve a mirar.
  useEffect(() => {
    if (espera === undefined) return
    const reloj = setTimeout(actualizar, (Math.min(espera, 3600) + 5) * 1000)
    return () => clearTimeout(reloj)
  }, [espera, actualizar])

  return {
    aviso: agotado
      ? avisoDeCupo(agotado.nombre, agotado.cupo)
      : suyos.map(({ nombre, cupo }) => avisoDeCupo(nombre, cupo)).find(Boolean),
    agotado: agotado !== undefined,
    actualizar,
  }
}

// Apunta que el proveedor ha dicho que se ha agotado. Devuelve si es así.
export function apuntarAgotado(r: { error?: string; espera?: number; cupo?: NombreCupo }): boolean {
  if (!r.cupo || !r.espera || r.espera <= DEL_DIA) return false
  agotadosHasta.set(r.cupo, Date.now() + r.espera * 1000)
  return true
}
