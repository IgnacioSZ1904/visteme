import { useState } from 'react'
import BarraFiltros from './BarraFiltros.tsx'
import { ENLACE } from './estilos.ts'
import { filtrar, SIN_FILTROS } from './filtros.ts'
import type { PrendaGuardada } from './prendas.ts'
import TarjetaPrenda from './TarjetaPrenda.tsx'

type Props = {
  prendas: PrendaGuardada[]
  alElegir: (id: string) => void
  alVolver: () => void
}

export default function ElegirPrenda({ prendas, alElegir, alVolver }: Props) {
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const visibles = filtrar(prendas, filtros)

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <h2 className="text-left text-xl font-semibold">¿Qué prenda te quieres poner?</h2>
      <BarraFiltros filtros={filtros} alCambiar={setFiltros} />
      {visibles.length === 0 && <p className="text-stone-600">Ninguna prenda coincide.</p>}
      <ul className="grid grid-cols-2 gap-3 text-left">
        {visibles.map((prenda) => (
          <li key={prenda.id} className="min-w-0 rounded-xl bg-white p-2 shadow-sm">
            <button
              type="button"
              onClick={() => alElegir(prenda.id)}
              className="block w-full text-left"
            >
              <TarjetaPrenda prenda={prenda} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={alVolver} className={ENLACE}>
        Volver sin elegir
      </button>
    </div>
  )
}
