import { useState } from 'react'
import { ENLACE, ERROR } from './estilos.ts'
import { marcarUso, type PrendaGuardada } from './prendas.ts'
import { conUso, hoy } from './uso.ts'

type Props = {
  prendas: PrendaGuardada[]
  alCambiar: (cambiadas: PrendaGuardada[]) => void
}

// Marca que hoy se pone esas prendas, o lo deshace.
export default function MeLoPongo({ prendas, alCambiar }: Props) {
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  const puestas = prendas.every((p) => p.usos.includes(hoy()))

  async function marcar(puesta: boolean) {
    const dia = hoy()
    setError('')
    setOcupado(true)
    try {
      await marcarUso(
        prendas.map((p) => p.id),
        dia,
        puesta,
      )
      alCambiar(prendas.map((p) => conUso(p, dia, puesta)))
    } catch (e) {
      console.error(e)
      setError('No se ha podido apuntar. Inténtalo de nuevo.')
    }
    setOcupado(false)
  }

  return (
    <div className="text-center">
      {puestas ? (
        <p>
          Apuntado para hoy.
          <button
            type="button"
            onClick={() => marcar(false)}
            disabled={ocupado}
            className={ENLACE}
          >
            Deshacer
          </button>
        </p>
      ) : (
        <button
          type="button"
          onClick={() => marcar(true)}
          disabled={ocupado}
          className="w-full rounded-full border border-stone-900 px-6 py-3 font-medium disabled:opacity-50"
        >
          Me lo pongo hoy
        </button>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </div>
  )
}
