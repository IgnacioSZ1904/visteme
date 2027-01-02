import type { User } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { ERROR } from './estilos.ts'
import ImagenPrenda from './ImagenPrenda.tsx'
import { cargarPrendas, type PrendaGuardada } from './prendas.ts'
import { estadisticas } from './uso.ts'

export default function CabeceraPerfil({ usuario }: { usuario: User }) {
  const [prendas, setPrendas] = useState<PrendaGuardada[]>()
  const [error, setError] = useState(false)

  useEffect(() => {
    cargarPrendas().then(setPrendas, (e) => {
      console.error(e)
      setError(true)
    })
  }, [])

  const nombre = usuario.user_metadata.full_name as string | undefined // El de su cuenta de Google.
  const datos = prendas && estadisticas(prendas)
  const favorita = datos?.masPuesta
  const cifras = [
    [datos?.prendas, 'Prendas'],
    [datos?.dias, 'Días registrados'],
    [datos?.valoradas, 'Valoraciones'],
  ] as const

  return (
    <>
      <div className="flex items-center gap-4 text-left">
        <span
          aria-hidden="true"
          className="flex size-16 shrink-0 items-center justify-center rounded-full bg-stone-900 text-2xl font-semibold text-white uppercase"
        >
          {(nombre ?? usuario.email ?? '?')[0]}
        </span>
        <div className="min-w-0">
          {nombre && <h2 className="truncate text-xl font-semibold">{nombre}</h2>}
          <p className="truncate text-stone-600">{usuario.email}</p>
        </div>
      </div>
      <dl className="grid grid-cols-3 rounded-2xl bg-white py-4 shadow-sm">
        {cifras.map(([cifra, titulo]) => (
          <div key={titulo} className="flex flex-col-reverse justify-end px-1">
            <dt className="text-xs text-stone-600">{titulo}</dt>
            <dd className="text-2xl font-semibold">{cifra ?? '–'}</dd>
          </div>
        ))}
      </dl>
      {favorita && (
        <div className="flex items-center gap-4 rounded-2xl bg-white p-3 text-left shadow-sm">
          <ImagenPrenda prenda={favorita} className="size-16 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <p className="text-xs text-stone-600">Lo que más te pones</p>
            <p className="truncate font-medium first-letter:uppercase">
              {[favorita.tipo, favorita.marca, favorita.modelo].filter(Boolean).join(' ')}
            </p>
            <p className="text-sm text-stone-600">
              {favorita.usos.length === 1 ? '1 día' : `${favorita.usos.length} días`}
            </p>
          </div>
        </div>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          No se han podido cargar tus estadísticas.
        </p>
      )}
    </>
  )
}
