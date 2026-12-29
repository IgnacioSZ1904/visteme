import { useEffect, useState } from 'react'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import { descargarFoto, type FotoElegida } from './prendas.ts'
import { recortar } from './recortar.ts'

type Props = {
  fotoUrl: string
  otra: string
  ocupado: boolean
  alElegir: (foto: FotoElegida) => void
  alVolver: () => void
}

type Imagen = { blob: Blob; vista: string }

const conVista = (blob: Blob): Imagen => ({ blob, vista: URL.createObjectURL(blob) })

// Enseña la prenda recortada antes de guardarla y deja quedarse con la foto entera.
export default function QuitarFondo({ fotoUrl, otra, ocupado, alElegir, alVolver }: Props) {
  const [original, setOriginal] = useState<Imagen>()
  const [recortada, setRecortada] = useState<Imagen>()
  const [error, setError] = useState('')

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  useEffect(() => {
    let vigente = true
    async function preparar() {
      const r = await descargarFoto(fotoUrl)
      if (!vigente) return
      if (r.error !== undefined) return setError(`${r.error} Puedes usarla con fondo.`)
      setOriginal(conVista(r.datos))
      try {
        const sinFondo = await recortar(r.datos)
        if (vigente) setRecortada(conVista(sinFondo))
      } catch (e) {
        console.error(e)
        if (vigente) setError('No se ha podido quitar el fondo de esta foto.')
      }
    }
    preparar()
    return () => {
      vigente = false
    }
  }, [fotoUrl])

  const elegir = (imagen?: Imagen) =>
    alElegir({ fotoUrl, imagen: imagen?.blob, vista: imagen?.vista })

  return (
    <section className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Quitar el fondo</h2>
      <img
        src={recortada?.vista ?? original?.vista ?? fotoUrl}
        alt={recortada ? 'Prenda sin fondo' : 'Foto con fondo'}
        referrerPolicy="no-referrer"
        className="h-80 w-full rounded-xl bg-white object-contain"
      />
      {!recortada && !error && <p role="status">Quitando el fondo…</p>}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {recortada && (
        <button
          type="button"
          onClick={() => elegir(recortada)}
          disabled={ocupado}
          className={BOTON}
        >
          Usar sin fondo
        </button>
      )}
      <button
        type="button"
        onClick={() => elegir(original)}
        disabled={ocupado || (!original && !error)}
        className={error ? BOTON : ENLACE}
      >
        Usar con fondo
      </button>
      <button type="button" onClick={alVolver} disabled={ocupado} className={ENLACE}>
        {otra}
      </button>
    </section>
  )
}
