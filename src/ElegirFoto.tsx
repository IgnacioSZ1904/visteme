import { useEffect, useState } from 'react'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import { type Prenda, textoDeBusqueda } from './prenda.ts'
import { buscarFotos, type FotoElegida } from './prendas.ts'
import QuitarFondo from './QuitarFondo.tsx'

type Props = {
  prenda: Prenda
  sinFoto: string
  ocupado: boolean
  alElegir: (foto: FotoElegida) => void
  alSeguirSinFoto: () => void
}

const LADO_MINIMO = 150

export default function ElegirFoto({ prenda, sinFoto, ocupado, alElegir, alSeguirSinFoto }: Props) {
  const consulta = textoDeBusqueda(prenda)
  const [fotos, setFotos] = useState<string[]>()
  const [elegida, setElegida] = useState<string>()
  const [error, setError] = useState('')

  // Con llaves: en algunos navegadores scrollTo devuelve una promesa y React la tomaría por limpieza.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    let vigente = true
    buscarFotos(consulta).then((r) => {
      if (!vigente) return
      if (r.error !== undefined) setError(r.error)
      setFotos(r.error === undefined ? r.datos.fotos : [])
    })
    return () => {
      vigente = false
    }
  }, [consulta])

  // Fuera las que la tienda no deja ver y las que son iconos.
  const descartar = (foto: string) => setFotos((antes) => antes?.filter((f) => f !== foto))

  if (elegida) {
    return (
      <QuitarFondo
        fotoUrl={elegida}
        otra="Elegir otra foto"
        ocupado={ocupado}
        alElegir={alElegir}
        alVolver={() => setElegida(undefined)}
      />
    )
  }

  return (
    <section className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">
        {prenda.modelo ? 'Elige la foto' : 'Elige la que más se parezca'}
      </h2>
      <p className="text-stone-600">{consulta}</p>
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
              onClick={() => setElegida(foto)}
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
