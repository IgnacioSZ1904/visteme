import { useState } from 'react'
import Campo from './Campo.tsx'
import { CAMPO, ENLACE } from './estilos.ts'

type Props = { inicial?: number; nota?: string }

// De 1 a 5 estrellas y, si se quiere, por qué. Forma parte del formulario de la prenda.
export default function Valoracion({ inicial, nota }: Props) {
  const [estrellas, setEstrellas] = useState(inicial)

  return (
    <>
      <fieldset>
        <legend>¿Cómo te queda?</legend>
        <div className="mt-1 flex items-center">
          {[1, 2, 3, 4, 5].map((n) => (
            <label
              key={n}
              className={`rounded px-1 text-4xl leading-none has-focus-visible:outline-2 ${
                estrellas && n <= estrellas ? 'text-amber-500' : 'text-stone-300'
              }`}
            >
              <input
                type="radio"
                name="valoracion"
                value={n}
                checked={estrellas === n}
                onChange={() => setEstrellas(n)}
                aria-label={n === 1 ? '1 estrella' : `${n} estrellas`}
                className="sr-only"
              />
              <span aria-hidden="true">★</span>
            </label>
          ))}
          {estrellas && (
            <button type="button" onClick={() => setEstrellas(undefined)} className={ENLACE}>
              Quitar
            </button>
          )}
        </div>
      </fieldset>
      {estrellas && (
        <Campo titulo="¿Por qué? (opcional)">
          <input
            name="nota"
            defaultValue={nota}
            maxLength={200}
            placeholder="Larga de mangas, me aprieta…"
            className={CAMPO}
          />
        </Campo>
      )}
    </>
  )
}
