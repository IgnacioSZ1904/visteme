import { useEffect, useState } from 'react'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import { buscarFotos, type Busqueda } from './prendas.ts'

type Props = {
  busqueda: Busqueda
  sinFoto: string
  ocupado: boolean
  alElegir: (foto: string) => void
  alSeguirSinFoto: () => void
}

const LADO_MINIMO = 150

export default function ElegirFoto({ busqueda, sinFoto, ocupado, alElegir, alSeguirSinFoto }: Props) {
  const { marca, modelo, color } = busqueda
  const [fotos, setFotos] = useState<string[]>()
  const [error, setError] = useState('')

  useEffect(() => {
    let vigente = true
    buscarFotos({ marca, modelo, color }).then((r) => {
      if (!vigente) return
      if (r.error !== undefined) setError(r.error)
      setFotos(r.error === undefined ? r.datos.fotos : [])
    })
    return () => {
      vigente = false
    }
  }, [marca, modelo, color])

  // Fuera las que la tienda no deja ver y las que son iconos.
  const descartar = (foto: string) => setFotos((antes) => antes?.filter((f) => f !== foto))

  return (
    <section className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Elige la foto</h2>
      <p className="text-stone-600">
        {marca} {modelo}, {color}
      </p>
      {!fotos && <p role="status">Buscando fotos…</p>}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {fotos?.length === 0 && !error && <p>No hay ninguna foto que valga.</p>}
      <ul className="grid grid-cols-2 gap-3">
        {fotos?.map((foto, i) => (
          <li key={foto}>
            <button
              type="button"
              aria-label={`Elegir la foto ${i + 1}`}
              onClick={() => alElegir(foto)}
              disabled={ocupado}
              className="block w-full overflow-hidden rounded-xl bg-white shadow-sm disabled:opacity-50"
            >
              <img
                src={foto}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => descartar(foto)}
                onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => {
                  if (Math.min(naturalWidth, naturalHeight) < LADO_MINIMO) descartar(foto)
                }}
                className="aspect-[3/4] w-full object-contain"
              />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={alSeguirSinFoto}
        disabled={ocupado || !fotos}
        className={fotos?.length === 0 ? BOTON : ENLACE}
      >
        {sinFoto}
      </button>
    </section>
  )
}
