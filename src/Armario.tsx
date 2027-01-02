import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import BarraFiltros from './BarraFiltros.tsx'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import { filtrar, SIN_FILTROS } from './filtros.ts'
import Guia from './Guia.tsx'
import ImagenPrenda from './ImagenPrenda.tsx'
import NuevaPrenda from './NuevaPrenda.tsx'
import { estaPendiente } from './prenda.ts'
import { analizarPrenda, cargarPrendas, type PrendaGuardada } from './prendas.ts'
import { recordado, recordar } from './recordar.ts'
import RevisarPrenda from './RevisarPrenda.tsx'

type Vista =
  | { nombre: 'lista' }
  | { nombre: 'nueva' }
  | { nombre: 'prenda'; id: string; recienAnadida: boolean }

type Props = {
  usuario: string
  activo: boolean // Si se está viendo.
  alCombinar: (id: string) => void
}

export default function Armario({ usuario, activo, alCombinar }: Props) {
  const [prendas, setPrendas] = useState<PrendaGuardada[]>()
  const [vista, setVista] = useState<Vista>({ nombre: 'lista' })
  const [archivadas, setArchivadas] = useState(false)
  const [filtros, setFiltros] = useState(SIN_FILTROS)
  const [analizando, setAnalizando] = useState<string>()
  const [error, setError] = useState('')
  const claveGuia = `guia-${usuario}`
  const [guiaVista, setGuiaVista] = useState(() => recordado(claveGuia).length > 0)
  const alturaLista = useRef(0)

  // Cada pantalla empieza arriba, y la lista vuelve a donde estaba.
  useLayoutEffect(() => {
    window.scrollTo(0, vista.nombre === 'lista' ? alturaLista.current : 0)
  }, [vista.nombre])

  function salirDeLista(nueva: Vista) {
    alturaLista.current = window.scrollY
    setVista(nueva)
  }

  function cerrarGuia() {
    recordar(claveGuia, ['vista'])
    setGuiaVista(true)
  }

  function avisarDeCarga(e: unknown) {
    console.error(e)
    setError('No se ha podido cargar el armario.')
  }

  // Cada vez que se entra, porque en Outfits se apunta lo que se pone.
  useEffect(() => {
    if (activo) cargarPrendas().then(setPrendas, avisarDeCarga)
  }, [activo])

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
    else if (cargado) {
      setVista((v) => (v.nombre === 'lista' ? { nombre: 'prenda', id, recienAnadida: true } : v))
    }
  }

  if (vista.nombre === 'nueva') {
    return (
      <NuevaPrenda
        paraInicial={prendas?.[0]?.para} // Como la última que añadió.
        alCancelar={() => setVista({ nombre: 'lista' })}
        alGuardar={async (id) => {
          setVista({ nombre: 'lista' })
          await cargar()
          await analizar(id)
        }}
      />
    )
  }

  const abierta = vista.nombre === 'prenda' && prendas?.find((p) => p.id === vista.id)
  if (abierta) {
    return (
      <RevisarPrenda
        key={abierta.id}
        prenda={abierta}
        recienAnadida={vista.recienAnadida}
        alCombinar={() => alCombinar(abierta.id)}
        alApuntar={(cambiada) =>
          setPrendas((todas) => todas?.map((p) => (p.id === cambiada.id ? cambiada : p)))
        }
        alVolver={() => setVista({ nombre: 'lista' })}
        alTerminar={async () => {
          setError('')
          await cargar()
          setVista({ nombre: 'lista' })
        }}
      />
    )
  }

  const deEstaLista = prendas?.filter((p) => p.archivada === archivadas)
  const visibles = deEstaLista && filtrar(deEstaLista, filtros)
  const cuantasArchivadas = prendas?.filter((p) => p.archivada).length ?? 0

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      {prendas?.length === 0 && !guiaVista && (
        <Guia
          final="Añadir mi primera prenda"
          alSaltar={cerrarGuia}
          alTerminar={() => {
            cerrarGuia()
            salirDeLista({ nombre: 'nueva' })
          }}
        />
      )}
      {archivadas ? (
        <h2 className="text-left text-xl font-semibold">Archivadas</h2>
      ) : (
        <button
          type="button"
          onClick={() => salirDeLista({ nombre: 'nueva' })}
          disabled={analizando !== undefined}
          className={BOTON}
        >
          {prendas?.length === 0 ? 'Añadir primera prenda' : 'Añadir prenda'}
        </button>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {!prendas && !error && <p className="text-stone-600">Cargando…</p>}
      {deEstaLista?.length === 0 && (
        <p className="text-stone-600">
          {archivadas
            ? 'No tienes prendas archivadas.'
            : prendas?.length === 0
              ? 'Todavía no has añadido ninguna prenda.'
              : 'Todas tus prendas están archivadas.'}
        </p>
      )}
      {deEstaLista && deEstaLista.length > 0 && (
        <BarraFiltros filtros={filtros} alCambiar={setFiltros} />
      )}
      {deEstaLista && deEstaLista.length > 0 && visibles?.length === 0 && (
        <p className="text-stone-600">Ninguna prenda coincide.</p>
      )}
      <ul className="grid grid-cols-2 gap-3 text-left">
        {visibles?.map((prenda) => (
          <li key={prenda.id} className="min-w-0 rounded-xl bg-white p-2 shadow-sm">
            <button
              type="button"
              onClick={() => salirDeLista({ nombre: 'prenda', id: prenda.id, recienAnadida: false })}
              className="block w-full text-left"
            >
              <ImagenPrenda prenda={prenda} className="aspect-[3/4] w-full rounded-lg" />
              <span className="mt-2 block font-medium first-letter:uppercase">
                {prenda.tipo ?? prenda.modelo}
              </span>
              <span className="block truncate text-sm text-stone-600">
                {prenda.marca ? `${prenda.marca} ${prenda.modelo}` : prenda.detalle}
              </span>
              <span className="block text-sm text-stone-600">Talla {prenda.talla}</span>
            </button>
            {analizando === prenda.id ? (
              <p className="py-2 text-sm text-stone-600">Completando los datos…</p>
            ) : (
              estaPendiente(prenda) && (
                <button
                  type="button"
                  onClick={() => analizar(prenda.id)}
                  disabled={analizando !== undefined}
                  className="py-2 text-left text-sm text-stone-600 underline"
                >
                  Completar los datos
                </button>
              )
            )}
          </li>
        ))}
      </ul>
      {(archivadas || cuantasArchivadas > 0) && (
        <button
          type="button"
          onClick={() => {
            setArchivadas(!archivadas)
            setFiltros(SIN_FILTROS)
          }}
          className={ENLACE}
        >
          {archivadas ? 'Volver al armario' : `Ver archivadas (${cuantasArchivadas})`}
        </button>
      )}
    </div>
  )
}
