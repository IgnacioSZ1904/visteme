import { useEffect, useRef, useState } from 'react'
import { BOTON, ENLACE } from './estilos.ts'

type Props = {
  final: string // Lo que pone el botón del último paso.
  alTerminar: () => void
  alSaltar: () => void
}

const PASOS: { titulo: string; textos: string[]; ejemplos: [string, string][] }[] = [
  {
    titulo: 'Conoce Vísteme',
    textos: [
      'Organiza tu armario digital y utiliza la inteligencia artificial para descubrir combinaciones de ropa adaptadas a tu estilo y a cada ocasión.',
    ],
    ejemplos: [
      ['Armario', 'Gestiona todas tus prendas.'],
      ['Conjuntos', 'Descubre nuevas combinaciones.'],
      ['Recomendaciones', 'Encuentra prendas que complementen tu armario.'],
    ],
  },
  {
    titulo: 'Registra tus prendas',
    textos: [
      'Añade prendas indicando su marca y modelo o describiendo sus características. Selecciona una imagen de referencia para completar cada ficha.',
      'Cuantas más prendas registres, más completas y precisas serán las combinaciones que podrás generar.',
    ],
    ejemplos: [
      ['Camiseta', 'Blanca, talla M.'],
      ['Vaquero', 'Azul, talla 40.'],
    ],
  },
  {
    titulo: 'Genera tus conjuntos',
    textos: [
      'Utiliza la IA para combinar las prendas de tu armario y obtener propuestas adaptadas a tus preferencias.',
      'Indica la ocasión, el estilo que buscas o una prenda concreta para personalizar cada recomendación.',
    ],
    ejemplos: [
      ['Camiseta blanca y vaquero azul', 'Una combinación versátil para el día a día.'],
    ],
  },
  {
    titulo: 'Completa tu armario',
    textos: [
      'Descubre prendas que encajan con tu estilo y complementan las que ya tienes.',
      'En la sección de recomendaciones encontrarás propuestas de compra basadas en las prendas registradas en tu armario.',
    ],
    ejemplos: [
      ['Zapatillas blancas', 'Complementan tus combinaciones con camisetas y vaqueros.'],
    ],
  },
]

export default function Guia({ final, alTerminar, alSaltar }: Props) {
  const [paso, setPaso] = useState(0)
  const titulo = useRef<HTMLHeadingElement>(null)
  const { titulo: nombre, textos, ejemplos } = PASOS[paso]
  const ultimo = paso === PASOS.length - 1

  // Para que los lectores de pantalla lean cada paso.
  useEffect(() => {
    titulo.current?.focus()
  }, [paso])

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Guía de uso"
      className="fixed inset-0 z-10 overflow-y-auto bg-stone-50"
    >
      <div className="mx-auto flex min-h-full max-w-sm flex-col gap-4 p-6 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <p className="text-sm text-stone-600">
            {paso + 1} de {PASOS.length}
          </p>
          <button type="button" onClick={alSaltar} className={`${ENLACE} pr-0`}>
            Saltar
          </button>
        </div>
        <div className="flex flex-1 flex-col justify-center gap-4">
          <h2 ref={titulo} tabIndex={-1} className="text-2xl font-semibold outline-none">
            {nombre}
          </h2>
          {textos.map((texto) => (
            <p key={texto} className="text-stone-600">
              {texto}
            </p>
          ))}
          <dl className="mt-2 divide-y divide-stone-200 rounded-xl bg-white text-left shadow-sm">
            {ejemplos.map(([ejemplo, detalle]) => (
              <div key={ejemplo} className="px-4 py-3">
                <dt className="font-medium">{ejemplo}</dt>
                <dd className="text-sm text-stone-600">{detalle}</dd>
              </div>
            ))}
          </dl>
        </div>
        <button
          type="button"
          onClick={() => (ultimo ? alTerminar() : setPaso(paso + 1))}
          className={BOTON}
        >
          {ultimo ? final : 'Siguiente'}
        </button>
        <button
          type="button"
          onClick={() => setPaso(paso - 1)}
          className={`${ENLACE} ${paso === 0 ? 'invisible' : ''}`}
        >
          Atrás
        </button>
      </div>
    </div>
  )
}
