import { type CSSProperties, useState } from 'react'
import ImagenPrenda from './ImagenPrenda.tsx'
import { TIPOS, type Zona } from './prenda.ts'
import type { PrendaGuardada } from './prendas.ts'

// Cada columna, de arriba abajo, con las partes de su altura que ocupa cada zona.
const PUESTO: [Zona, number][] = [
  ['arriba', 5],
  ['abajo', 6],
  ['cuerpo entero', 11],
  ['calzado', 3],
]
const AL_LADO: [Zona, number][] = [
  ['abrigo', 6],
  ['accesorio', 3],
]
const ALTURA = 14

const partes = (cuantas: number): CSSProperties => ({ flex: `${cuantas} 1 0` })

function colocar(prendas: PrendaGuardada[], zonas: [Zona, number][]) {
  return zonas.flatMap(([zona, alto]) =>
    prendas.filter((p) => p.tipo && TIPOS[p.tipo] === zona).map((prenda) => ({ prenda, alto })),
  )
}

const nombre = ({ marca, modelo, detalle }: PrendaGuardada) =>
  marca ? `${marca} ${modelo}` : detalle

// Las prendas de un outfit juntas, colocadas como si estuvieran puestas.
export default function ImagenOutfit({ prendas }: { prendas: PrendaGuardada[] }) {
  const [idTocada, setIdTocada] = useState<string>()
  const tocada = prendas.find((p) => p.id === idTocada)
  const alLado = colocar(prendas, AL_LADO)

  const columna = (colocadas: typeof alLado, ancho: number) => {
    const libre = ALTURA - colocadas.reduce((suma, { alto }) => suma + alto, 0)
    return (
      <div className="flex min-w-0 flex-col gap-1" style={partes(ancho)}>
        {colocadas.map(({ prenda, alto }) => (
          <button
            key={prenda.id}
            type="button"
            aria-pressed={prenda.id === idTocada}
            onClick={() => setIdTocada(prenda.id === idTocada ? undefined : prenda.id)}
            className="min-h-0 w-full"
            style={partes(alto)}
          >
            <ImagenPrenda
              prenda={prenda}
              sinFoto={[prenda.tipo, nombre(prenda)].filter(Boolean).join(' ')}
              // El blanco de la foto se funde con el de la tarjeta.
              className="size-full rounded-lg mix-blend-multiply"
            />
          </button>
        ))}
        {libre > 0 && <div style={partes(libre)} />}
      </div>
    )
  }

  return (
    <div>
      <div className="isolate flex h-[min(28rem,55dvh)] gap-2 rounded-xl bg-white p-3 shadow-sm">
        {columna(colocar(prendas, PUESTO), 3)}
        {alLado.length > 0 && columna(alLado, 2)}
      </div>
      <p role="status" className="mt-2 truncate text-sm text-stone-600">
        {tocada ? (
          <>
            <span className="inline-block font-medium text-stone-900 first-letter:uppercase">
              {tocada.tipo}
            </span>{' '}
            {nombre(tocada)}
          </>
        ) : (
          'Toca una prenda para ver cuál es'
        )}
      </p>
    </div>
  )
}
