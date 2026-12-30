import { type PointerEvent, useEffect, useRef, useState } from 'react'
import { BOTON, ENLACE, ERROR } from './estilos.ts'
import { arrastrar, ENTERA, ESQUINAS, type Esquina, type Foto, type Recorte } from './recorte.ts'

type Props = {
  fotos: string[] // La misma foto en varios sitios: se usa la primera que se vea.
  boton: string
  ocupado?: boolean
  error?: string
  alUsar: (foto: Foto) => void
  alVolver: () => void
}

const porcentaje = (fraccion: number) => `${fraccion * 100}%`

export default function Recortar({ fotos, boton, ocupado, error, alUsar, alVolver }: Props) {
  const [rotas, setRotas] = useState(0)
  const [recorte, setRecorte] = useState(ENTERA)
  const marco = useRef<HTMLDivElement>(null)
  const arrastre = useRef<{ parte: Esquina | 'todo'; x: number; y: number; desde: Recorte }>(null)
  const foto = fotos.at(rotas)
  const entera = recorte.ancho > 0.99 && recorte.alto > 0.99

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  const alArrastrar = (parte: Esquina | 'todo') => ({
    onPointerDown: (e: PointerEvent) => {
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      arrastre.current = { parte, x: e.clientX, y: e.clientY, desde: recorte }
    },
    onPointerMove: (e: PointerEvent) => {
      const caja = marco.current?.getBoundingClientRect()
      if (!arrastre.current || !caja) return
      e.stopPropagation()
      const { x, y, desde } = arrastre.current
      setRecorte(
        arrastrar(
          desde,
          arrastre.current.parte,
          (e.clientX - x) / caja.width,
          (e.clientY - y) / caja.height,
        ),
      )
    },
    onPointerUp: () => (arrastre.current = null),
    onPointerCancel: () => (arrastre.current = null),
  })

  return (
    <section className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Encuadra la prenda</h2>
      {foto ? (
        <>
          <p className="text-stone-600">
            Si sale un modelo, arrastra las esquinas hasta dejar solo la prenda. Si no, sigue.
          </p>
          <div
            ref={marco}
            className="relative mx-auto touch-none overflow-hidden rounded-lg select-none"
          >
            <img
              src={foto}
              alt="Foto elegida"
              referrerPolicy="no-referrer"
              draggable={false}
              onError={() => setRotas(rotas + 1)}
              className="pointer-events-none max-h-[50dvh] max-w-full"
            />
            <div
              data-testid="recuadro"
              className="absolute cursor-move border-2 border-white shadow-[0_0_0_100vmax_#0008]"
              style={{
                left: porcentaje(recorte.x),
                top: porcentaje(recorte.y),
                width: porcentaje(recorte.ancho),
                height: porcentaje(recorte.alto),
              }}
              {...alArrastrar('todo')}
            >
              {ESQUINAS.map((esquina) => (
                <div
                  key={esquina}
                  data-testid={esquina}
                  className={`absolute flex size-11 ${esquina.startsWith('arriba') ? 'top-0 items-start' : 'bottom-0 items-end'} ${
                    esquina.endsWith('izquierda') ? 'left-0 justify-start' : 'right-0 justify-end'
                  }`}
                  {...alArrastrar(esquina)}
                >
                  <span className="size-5 rounded-full border-2 border-stone-900 bg-white" />
                </div>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p>Esta foto ya no se puede ver. Elige otra.</p>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {foto && (
        <button
          type="button"
          onClick={() => alUsar(entera ? { url: foto } : { url: foto, recorte })}
          disabled={ocupado}
          className={BOTON}
        >
          {ocupado ? 'Guardando…' : boton}
        </button>
      )}
      {!entera && (
        <button
          type="button"
          onClick={() => setRecorte(ENTERA)}
          disabled={ocupado}
          className={ENLACE}
        >
          Usarla entera
        </button>
      )}
      <button type="button" onClick={alVolver} disabled={ocupado} className={ENLACE}>
        Volver
      </button>
    </section>
  )
}
