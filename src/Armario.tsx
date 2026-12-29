import { useEffect, useState } from 'react'
import { analizarPrenda, cargarPrendas, type PrendaGuardada } from './prendas.ts'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import NuevaPrenda from './NuevaPrenda.tsx'
import { estaPendiente } from './prenda.ts'
import RevisarPrenda from './RevisarPrenda.tsx'

type Vista = { nombre: 'lista' } | { nombre: 'nueva' } | { nombre: 'revisar'; id: string }

export default function Armario({ usuario }: { usuario: string }) {
  const [prendas, setPrendas] = useState<PrendaGuardada[]>()
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' })
  const [analizando, setAnalizando] = useState<string>()
  const [error, setError] = useState('')

  function avisarDeCarga(e: unknown) {
    console.error(e)
    setError('No se ha podido cargar el armario.')
  }

  useEffect(() => {
    cargarPrendas().then(setPrendas, avisarDeCarga)
  }, [])

  async function cargar() {
    try {
      setPrendas(await cargarPrendas())
      return true
    } catch (e) {
      avisarDeCarga(e)
      return false
    }
  }

  async function analizar(id: string) {
    setError('')
    setAnalizando(id)
    const fallo = await analizarPrenda(id)
    const cargado = await cargar()
    setAnalizando(undefined)
    if (fallo) setError(fallo)
    // Si mientras tanto se ha abierto otra pantalla, no se interrumpe.
    else if (cargado) setVista((v) => (v.nombre === 'lista' ? { nombre: 'revisar', id } : v))
  }

  if (vista.nombre === 'nueva') {
    return (
      <NuevaPrenda
        usuario={usuario}
        alCancelar={() => setVista({ nombre: 'lista' })}
        alGuardar={async (id) => {
          setVista({ nombre: 'lista' })
          await cargar()
          await analizar(id)
        }}
      />
    )
  }

  const enRevision = vista.nombre === 'revisar' && prendas?.find((p) => p.id === vista.id)
  if (enRevision) {
    return (
      <RevisarPrenda
        prenda={enRevision}
        alTerminar={async () => {
          await cargar()
          setVista({ nombre: 'lista' })
        }}
      />
    )
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <button
        type="button"
        onClick={() => setVista({ nombre: 'nueva' })}
        disabled={analizando !== undefined}
        className={BOTON}
      >
        Añadir prenda
      </button>
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {!prendas && !error && <p className="text-stone-600">Cargando…</p>}
      {prendas?.length === 0 && <p className="text-stone-600">Tu armario está vacío.</p>}
      <ul className="flex flex-col gap-3 text-left">
        {prendas?.map((prenda) => (
          <li key={prenda.id} className="flex gap-4 rounded-xl bg-white p-3 shadow-sm">
            <img
              src={prenda.fotoUrl}
              alt={prenda.tipo ?? 'Prenda sin analizar'}
              className="size-24 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0">
              <p className="font-medium first-letter:uppercase">
                {[prenda.tipo ?? prenda.modelo ?? 'Prenda', prenda.color].filter(Boolean).join(' · ')}
              </p>
              <p className="text-sm text-stone-600">Talla {prenda.talla}</p>
              {prenda.temporadas && (
                <p className="text-sm text-stone-600">{prenda.temporadas.join(', ')}</p>
              )}
              {prenda.estilos && (
                <p className="text-sm text-stone-600">{prenda.estilos.join(', ')}</p>
              )}
              {analizando === prenda.id ? (
                <p className="text-sm text-stone-600">Analizando la foto…</p>
              ) : (
                estaPendiente(prenda) && (
                  <button
                    type="button"
                    onClick={() => analizar(prenda.id)}
                    disabled={analizando !== undefined}
                    className={`-ml-4 text-sm ${ENLACE}`}
                  >
                    Analizar la foto
                  </button>
                )
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
