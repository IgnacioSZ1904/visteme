import { useEffect, useState } from 'react'
import { apuntarAgotado, useCupo } from './cupos.ts'
import { BOTON, CAMPO, ERROR } from './estilos.ts'
import ImagenPrenda from './ImagenPrenda.tsx'
import type { Perfil } from './perfil.ts'
import { cargarPerfil } from './perfiles.ts'
import { estaPendiente, type Tipo, TIPOS } from './prenda.ts'
import { cargarPrendas, type PrendaGuardada } from './prendas.ts'
import SelectorTipo from './SelectorTipo.tsx'
import type { Sugerencia } from './sugerencia.ts'
import { pedirSugerencias, recordarSugerencias, ultimasSugerencias } from './sugerencias.ts'

export default function Sugerencias({ usuario }: { usuario: string }) {
  const [prendas, setPrendas] = useState<PrendaGuardada[]>()
  const [perfil, setPerfil] = useState<Perfil>({})
  const [sugerencias, setSugerencias] = useState(() => ultimasSugerencias(usuario))
  const [tipo, setTipo] = useState<Tipo>()
  const [pidiendo, setPidiendo] = useState(false)
  const [error, setError] = useState('')
  const cupo = useCupo('outfits', 'prendas', 'busquedas')

  useEffect(() => {
    cargarPrendas().then(setPrendas, (e) => {
      console.error(e)
      setError('No se ha podido cargar el armario.')
    })
    cargarPerfil().then(setPerfil, console.error) // Sin él, solo falta recordar la talla.
  }, [])

  const disponibles = prendas?.filter((p) => !p.archivada && !estaPendiente(p)) ?? []

  async function pedir() {
    setError('')
    setPidiendo(true)
    const r = await pedirSugerencias(tipo)
    setPidiendo(false)
    const sinCupo = apuntarAgotado(r)
    void cupo.actualizar()
    if (r.error !== undefined) return setError(sinCupo ? '' : r.error)
    recordarSugerencias(usuario, r.datos.sugerencias)
    setSugerencias(r.datos.sugerencias)
  }

  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      {!prendas && !error && <p className="text-stone-600">Cargando…</p>}
      {prendas && disponibles.length === 0 && (
        <p>
          Registra tus prendas para recibir recomendaciones de artículos que complementen tu
          armario.
        </p>
      )}
      {disponibles.length > 0 && (
        <>
          <label className="text-left">
            ¿Qué buscas?
            <SelectorTipo
              vacio="Lo que mejor me venga"
              value={tipo ?? ''}
              onChange={(e) => setTipo((e.target.value || undefined) as Tipo | undefined)}
              disabled={pidiendo}
              className={CAMPO}
            />
          </label>
          {cupo.aviso && (
            <p className="rounded-xl bg-amber-100 px-4 py-2 text-left">{cupo.aviso}</p>
          )}
          <button
            type="button"
            onClick={pedir}
            disabled={pidiendo || cupo.agotado}
            className={BOTON}
          >
            {pidiendo ? 'Mirando en las tiendas…' : 'Buscar recomendaciones'}
          </button>
        </>
      )}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {prendas && !pidiendo && sugerencias.length > 0 && (
        <>
          <ul className="flex flex-col gap-4 text-left">
            {sugerencias.map((sugerencia) => (
              <Tarjeta
                key={sugerencia.enlace}
                sugerencia={sugerencia}
                combina={disponibles.filter((p) => sugerencia.combina.includes(p.id))}
                talla={tallaPara(sugerencia.tipo, perfil)}
              />
            ))}
          </ul>
          <p className="text-sm text-stone-600">
            El precio y las tallas que quedan los verás en la tienda.
          </p>
        </>
      )}
    </div>
  )
}

function tallaPara(tipo: Tipo, perfil: Perfil): string | undefined {
  const zona = TIPOS[tipo]
  if (zona === 'accesorio') return undefined
  if (zona === 'abajo') return perfil.tallaAbajo
  return zona === 'calzado' ? perfil.tallaCalzado : perfil.tallaArriba
}

type TarjetaProps = { sugerencia: Sugerencia; combina: PrendaGuardada[]; talla?: string }

function Tarjeta({ sugerencia, combina, talla }: TarjetaProps) {
  const { tipo, nombre, tienda, enlace, foto, motivo } = sugerencia
  return (
    <li className="flex flex-col gap-3 rounded-xl bg-white p-4 shadow-sm">
      <ImagenPrenda prenda={{ tipo, fotoUrl: foto }} className="h-64 w-full rounded-lg" />
      <div>
        <h2 className="font-medium">{nombre}</h2>
        <p className="text-sm text-stone-600">
          {tienda}
          {talla && ` · Tu talla: ${talla}`}
        </p>
      </div>
      <p>{motivo}</p>
      {combina.length > 0 && (
        <div>
          <p className="text-sm text-stone-600">Combina con</p>
          <ul className="mt-1 flex gap-2 overflow-x-auto">
            {combina.map((prenda) => (
              <li key={prenda.id} className="shrink-0">
                <ImagenPrenda
                  prenda={prenda}
                  sinFoto={prenda.tipo}
                  className="size-16 rounded-lg border border-stone-200 text-center"
                />
              </li>
            ))}
          </ul>
        </div>
      )}
      <a
        href={enlace}
        target="_blank"
        rel="noreferrer"
        className="rounded-full border border-stone-900 px-6 py-3 text-center font-medium"
      >
        Ver en {tienda}
      </a>
    </li>
  )
}
