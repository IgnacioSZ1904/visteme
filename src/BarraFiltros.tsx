import { useState } from 'react'
import { CAMPO, ENLACE } from './estilos.ts'
import { type Filtros, SIN_FILTROS } from './filtros.ts'
import { COLORES, ESTILOS, TEMPORADAS, ZONAS } from './prenda.ts'

type Props = { filtros: Filtros; alCambiar: (filtros: Filtros) => void }

const DESPLEGABLES = [
  ['color', 'Color', COLORES],
  ['temporada', 'Temporada', TEMPORADAS],
  ['estilo', 'Estilo', ESTILOS],
] as const

export default function BarraFiltros({ filtros, alCambiar }: Props) {
  const [abierta, setAbierta] = useState(false)
  const activos = DESPLEGABLES.filter(([nombre]) => filtros[nombre]).length
  const hayFiltros = Object.values(filtros).some(Boolean)

  return (
    <div className="flex flex-col gap-3 text-left">
      <input
        type="search"
        aria-label="Buscar en el armario"
        placeholder="Buscar por marca, modelo…"
        value={filtros.texto}
        onChange={(e) => alCambiar({ ...filtros, texto: e.target.value })}
        className={CAMPO}
      />
      <div role="group" aria-label="Zona" className="flex flex-wrap gap-2">
        {ZONAS.map((zona) => {
          const elegida = filtros.zona === zona
          return (
            <button
              key={zona}
              type="button"
              aria-pressed={elegida}
              onClick={() => alCambiar({ ...filtros, zona: elegida ? '' : zona })}
              className={`rounded-full border px-4 py-2 text-sm first-letter:uppercase ${
                elegida ? 'border-stone-900 bg-stone-900 text-white' : 'border-stone-300 bg-white'
              }`}
            >
              {zona}
            </button>
          )
        })}
      </div>
      <div className="flex justify-between">
        <button
          type="button"
          aria-expanded={abierta}
          onClick={() => setAbierta(!abierta)}
          className={`-ml-4 ${ENLACE}`}
        >
          {activos > 0 ? `Filtros (${activos})` : 'Filtros'}
        </button>
        {hayFiltros && (
          <button
            type="button"
            onClick={() => alCambiar(SIN_FILTROS)}
            className={`-mr-4 ${ENLACE}`}
          >
            Quitar filtros
          </button>
        )}
      </div>
      {abierta &&
        DESPLEGABLES.map(([nombre, titulo, opciones]) => (
          <label key={nombre} className="block">
            {titulo}
            <select
              value={filtros[nombre]}
              onChange={(e) => alCambiar({ ...filtros, [nombre]: e.target.value })}
              className={CAMPO}
            >
              <option value="">Cualquiera</option>
              {opciones.map((opcion) => (
                <option key={opcion}>{opcion}</option>
              ))}
            </select>
          </label>
        ))}
    </div>
  )
}
