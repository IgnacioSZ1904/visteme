import { useEffect, useState } from 'react'
import { type Cupo, type Cupos, duracion, type NombreCupo, peticiones } from './cupo.ts'
import { cargarCupos } from './cupos.ts'
import { ERROR } from './estilos.ts'

const TITULOS: [NombreCupo, string][] = [
  ['outfits', 'Conjuntos y recomendaciones'],
  ['prendas', 'Completar prendas y elegir en tiendas'],
  ['busquedas', 'Búsquedas de fotos y tiendas'],
]

export default function UsoIA() {
  const [cupos, setCupos] = useState<Cupos>()
  const [error, setError] = useState('')

  useEffect(() => {
    void cargarCupos().then((r) => {
      if (r.error !== undefined) setError(r.error)
      else setCupos(r.datos)
    })
  }, [])

  return (
    <section className="flex flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Configuración de IA</h2>
      <p className="text-stone-600">
        La IA es gratis y se reparte entre todos los que usan Vísteme. Lo gastado se recupera poco a
        poco durante las 24 horas siguientes, y las búsquedas, cada mes. Las cifras son aproximadas.
      </p>
      {!cupos && !error && <p role="status">Cargando…</p>}
      {cupos && (
        <ul className="flex flex-col gap-4">
          {TITULOS.map(([nombre, titulo]) => (
            <li key={nombre} className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm">
              <h3 className="font-medium">{titulo}</h3>
              <Barra titulo={titulo} nombre={nombre} cupo={cupos[nombre]} />
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </section>
  )
}

const cifra = (n: number) => n.toLocaleString('es-ES', { useGrouping: 'always' })

type Props = { titulo: string; nombre: NombreCupo; cupo?: Cupo }

function Barra({ titulo, nombre, cupo }: Props) {
  if (!cupo) return <p className="text-stone-600">Ahora mismo no se sabe cuánto queda.</p>
  const { quedan, parte, tokens, espera } = cupo
  const cuantas = nombre === 'busquedas' ? `${cifra(quedan)} búsquedas` : peticiones(quedan)
  const agotado = espera === undefined ? 'Agotado' : `Agotado. Vuelve en ${duracion(espera)}`
  return (
    <>
      <div
        role="meter"
        aria-label={titulo}
        aria-valuenow={Math.round(parte * 100)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2 overflow-hidden rounded-full bg-stone-200"
      >
        <div className="h-full rounded-full bg-stone-900" style={{ width: `${parte * 100}%` }} />
      </div>
      <p>{quedan > 0 ? `Quedan ${cuantas}` : agotado}</p>
      {tokens && (
        <p className="text-sm text-stone-600">
          {cifra(tokens.quedan)} de {cifra(tokens.total)} tokens. Tú has gastado{' '}
          {cifra(tokens.tuyos)} en las últimas 24 horas.
        </p>
      )}
    </>
  )
}
