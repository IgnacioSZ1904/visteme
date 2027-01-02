import { useEffect, useRef, useState } from 'react'
import { apuntarAgotado, useCupo } from './cupos.ts'
import ElegirPrenda from './ElegirPrenda.tsx'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import ImagenOutfit from './ImagenOutfit.tsx'
import ImagenPrenda from './ImagenPrenda.tsx'
import MeLoPongo from './MeLoPongo.tsx'
import { compatibles, type Plan, queFalta } from './outfit.ts'
import { pedirOutfits, recordarOutfits, ultimosOutfits } from './outfits.ts'
import { ESTILOS, estaPendiente } from './prenda.ts'
import { cargarPrendas, type PrendaGuardada } from './prendas.ts'
import { avisoDeRepetir, hoy } from './uso.ts'

type Props = {
  usuario: string
  idFija?: string
  alFijar: (id: string | undefined) => void
}

export default function Outfits({ usuario, idFija, alFijar }: Props) {
  const [prendas, setPrendas] = useState<PrendaGuardada[]>()
  const [outfits, setOutfits] = useState(() => ultimosOutfits(usuario))
  const [actual, setActual] = useState(0)
  const [plan, setPlan] = useState<Plan>()
  const [eligiendo, setEligiendo] = useState(false)
  const [pidiendo, setPidiendo] = useState(false)
  const [error, setError] = useState('')
  const cupo = useCupo('outfits')
  const seccion = useRef<HTMLElement>(null)
  const recienPedidos = useRef(false)

  // Al llegar las propuestas, que se vean enteras.
  useEffect(() => {
    if (recienPedidos.current) seccion.current?.scrollIntoView({ block: 'nearest' })
    recienPedidos.current = false
  }, [outfits])

  useEffect(() => {
    cargarPrendas().then(setPrendas, (e) => {
      console.error(e)
      setError('No se ha podido cargar el armario.')
    })
  }, [])

  const disponibles = prendas?.filter((p) => !p.archivada && !estaPendiente(p)) ?? []
  const vacio = prendas?.every((p) => p.archivada)
  const falta = prendas && queFalta(disponibles)
  const fija = disponibles.find((p) => p.id === idFija)
  const faltaConFija = fija && queFalta(compatibles(disponibles, fija))

  function cerrarSelector() {
    setEligiendo(false)
    window.scrollTo(0, 0)
  }

  async function pedir() {
    setError('')
    setPidiendo(true)
    const r = await pedirOutfits(plan, fija?.id)
    setPidiendo(false)
    const sinCupo = apuntarAgotado(r)
    void cupo.actualizar()
    if (r.error !== undefined) return setError(sinCupo ? '' : r.error)
    recordarOutfits(usuario, r.datos.outfits)
    recienPedidos.current = true
    setOutfits(r.datos.outfits)
    setActual(0)
  }

  // Fuera los que llevan algo que ya se ha archivado o borrado.
  const visibles = outfits
    .map(({ prendas: ids, motivo }) => ({
      motivo,
      prendas: ids.flatMap((id) => disponibles.find((p) => p.id === id) ?? []),
      completo: ids.every((id) => disponibles.some((p) => p.id === id)),
    }))
    .filter((o) => o.completo)
  const visible = visibles[actual] ?? visibles[0]
  const clave = visible?.prendas.map((p) => p.id).join()
  // Si ya ha apuntado este outfit para hoy, no hay de qué avisar.
  const aviso =
    visible?.prendas.some((p) => !p.usos.includes(hoy())) && avisoDeRepetir(visible.prendas, hoy())

  if (eligiendo) {
    return (
      <ElegirPrenda
        prendas={disponibles}
        alElegir={(id) => {
          alFijar(id)
          cerrarSelector()
        }}
        alVolver={cerrarSelector}
      />
    )
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      {!prendas && !error && <p className="text-stone-600">Cargando…</p>}
      {vacio && (
        <p>Añade prendas a tu armario para generar combinaciones y descubrir nuevos conjuntos.</p>
      )}
      {falta && !vacio && (
        <p>
          Para un conjunto te falta {falta}. Añádelo en «Armario»
          {prendas.some((p) => !p.archivada && estaPendiente(p)) &&
            ' o completa los datos de las prendas pendientes'}
          .
        </p>
      )}
      {prendas && !falta && (
        <>
          <div role="group" aria-label="Plan" className="flex flex-wrap justify-center gap-2">
            {[undefined, ...ESTILOS].map((opcion) => (
              <button
                key={opcion ?? ''}
                type="button"
                aria-pressed={plan === opcion}
                onClick={() => setPlan(opcion)}
                disabled={pidiendo}
                className={`rounded-full border px-4 py-2 text-sm first-letter:uppercase ${
                  plan === opcion
                    ? 'border-stone-900 bg-stone-900 text-white'
                    : 'border-stone-300 bg-white'
                }`}
              >
                {opcion ?? 'Me da igual'}
              </button>
            ))}
          </div>
          {fija ? (
            <div
              role="group"
              aria-label="Prenda fijada"
              className="flex items-center gap-3 rounded-xl bg-white p-2 text-left shadow-sm"
            >
              <ImagenPrenda prenda={fija} className="size-16 shrink-0 rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">Con {fija.tipo}</span>
                <span className="block truncate text-sm text-stone-600">
                  {fija.marca ? `${fija.marca} ${fija.modelo}` : fija.detalle}
                </span>
              </span>
              <button
                type="button"
                onClick={() => alFijar(undefined)}
                disabled={pidiendo}
                className={ENLACE}
              >
                Quitar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setEligiendo(true)
                window.scrollTo(0, 0)
              }}
              disabled={pidiendo}
              className={ENLACE}
            >
              Partir de una prenda
            </button>
          )}
          {faltaConFija && <p>Para combinarla te falta {faltaConFija}.</p>}
          {cupo.aviso && (
            <p className="rounded-xl bg-amber-100 px-4 py-2 text-left">{cupo.aviso}</p>
          )}
          <button
            type="button"
            onClick={pedir}
            disabled={pidiendo || faltaConFija !== undefined || cupo.agotado}
            className={BOTON}
          >
            {pidiendo ? 'Eligiendo tu ropa…' : '¿Qué me pongo?'}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {visible && !pidiendo && (
        <section ref={seccion} aria-label="Conjunto" className="flex scroll-mb-24 flex-col gap-4">
          <ImagenOutfit key={clave} prendas={visible.prendas} />
          {aviso && <p className="rounded-xl bg-amber-100 px-4 py-2 text-left">{aviso}</p>}
          <p className="text-left">{visible.motivo}</p>
          <MeLoPongo
            key={`uso-${clave}`}
            prendas={visible.prendas}
            alCambiar={(cambiadas) =>
              setPrendas((todas) => todas?.map((p) => cambiadas.find((c) => c.id === p.id) ?? p))
            }
          />
          {visibles.length > 1 && (
            <button
              type="button"
              onClick={() => setActual((visibles.indexOf(visible) + 1) % visibles.length)}
              className={ENLACE}
            >
              Otro ({visibles.indexOf(visible) + 1} de {visibles.length})
            </button>
          )}
        </section>
      )}
    </div>
  )
}
