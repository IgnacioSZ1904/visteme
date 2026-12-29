import { useEffect, useState } from 'react'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import ImagenPrenda from './ImagenPrenda.tsx'
import { type Plan, queFalta } from './outfit.ts'
import { pedirOutfits, recordarOutfits, ultimosOutfits } from './outfits.ts'
import { ESTILOS, estaPendiente } from './prenda.ts'
import { cargarPrendas, type PrendaGuardada } from './prendas.ts'

type Props = { usuario: string }

export default function Outfits({ usuario }: Props) {
  const [prendas, setPrendas] = useState<PrendaGuardada[]>()
  const [outfits, setOutfits] = useState(() => ultimosOutfits(usuario))
  const [actual, setActual] = useState(0)
  const [plan, setPlan] = useState<Plan>()
  const [pidiendo, setPidiendo] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    cargarPrendas().then(setPrendas, (e) => {
      console.error(e)
      setError('No se ha podido cargar el armario.')
    })
  }, [])

  async function pedir() {
    setError('')
    setPidiendo(true)
    const r = await pedirOutfits(plan)
    setPidiendo(false)
    if (r.error !== undefined) return setError(r.error)
    recordarOutfits(usuario, r.datos.outfits)
    setOutfits(r.datos.outfits)
    setActual(0)
  }

  const disponibles = prendas?.filter((p) => !p.archivada && !estaPendiente(p)) ?? []
  const falta = prendas && queFalta(disponibles)
  // Fuera los que llevan algo que ya se ha archivado o borrado.
  const visibles = outfits
    .map(({ prendas: ids, motivo }) => ({
      motivo,
      prendas: ids.flatMap((id) => disponibles.find((p) => p.id === id) ?? []),
      completo: ids.every((id) => disponibles.some((p) => p.id === id)),
    }))
    .filter((o) => o.completo)
  const visible = visibles[actual] ?? visibles[0]

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      {!prendas && !error && <p className="text-stone-600">Cargando…</p>}
      {falta && (
        <p>
          Para un outfit te falta {falta}. Añádelo en «Armario»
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
          <button type="button" onClick={pedir} disabled={pidiendo} className={BOTON}>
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
        <section aria-label="Outfit" className="flex flex-col gap-4">
          <ul className="grid grid-cols-2 gap-3 text-left">
            {visible.prendas.map((prenda) => (
              <li key={prenda.id} className="min-w-0 rounded-xl bg-white p-2 shadow-sm">
                <ImagenPrenda prenda={prenda} className="aspect-square w-full rounded-lg" />
                <span className="mt-2 block font-medium first-letter:uppercase">{prenda.tipo}</span>
                <span className="block truncate text-sm text-stone-600">
                  {prenda.marca ? `${prenda.marca} ${prenda.modelo}` : prenda.detalle}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-left">{visible.motivo}</p>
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
