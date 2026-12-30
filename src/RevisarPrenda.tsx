import { type FormEvent, useRef, useState } from 'react'
import Campo from './Campo.tsx'
import ElegirFoto from './ElegirFoto.tsx'
import { BOTON, CAMPO, ENLACE, ERROR } from './estilos.ts'
import ImagenPrenda from './ImagenPrenda.tsx'
import MeLoPongo from './MeLoPongo.tsx'
import {
  type Busqueda,
  COLORES,
  ESTILOS,
  estaPendiente,
  PUBLICOS,
  TEMPORADAS,
  validarFicha,
} from './prenda.ts'
import { archivarPrenda, borrarPrenda, corregirPrenda, type PrendaGuardada } from './prendas.ts'
import Recortar from './Recortar.tsx'
import { type Foto, SinRecorte } from './recorte.ts'
import SelectorTipo from './SelectorTipo.tsx'
import { haceCuanto, hoy, ultimoUso } from './uso.ts'
import Valoracion from './Valoracion.tsx'
import VistaRecorte from './VistaRecorte.tsx'

type Props = {
  prenda: PrendaGuardada
  recienAnadida: boolean
  alCombinar: () => void
  alApuntar: (cambiada: PrendaGuardada) => void
  alTerminar: () => void
  alVolver: () => void
}

function leer(formulario: HTMLFormElement) {
  const datos = new FormData(formulario)
  const texto = (nombre: string) => String(datos.get(nombre) ?? '')
  return {
    para: texto('para'),
    marca: texto('marca'),
    modelo: texto('modelo'),
    detalle: texto('detalle'),
    talla: texto('talla'),
    tipo: texto('tipo'),
    color: texto('color'),
    colorSecundario: texto('colorSecundario'),
    temporadas: datos.getAll('temporadas'),
    estilos: datos.getAll('estilos'),
    valoracion: texto('valoracion'),
    nota: texto('nota'),
  }
}

export default function RevisarPrenda({
  prenda,
  recienAnadida,
  alCombinar,
  alApuntar,
  alTerminar,
  alVolver,
}: Props) {
  const formulario = useRef<HTMLFormElement>(null)
  const [foto, setFoto] = useState<Foto>() // Solo si se cambia.
  const [aBuscar, setABuscar] = useState<Busqueda>() // Lo escrito, mientras se elige otra foto.
  const [aRecortar, setARecortar] = useState<string[]>() // La foto que se está encuadrando.
  const [confirmando, setConfirmando] = useState(false)
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [ocupado, setOcupado] = useState(false)

  async function hacer(accion: () => Promise<void>, fallo: string) {
    setErrores({})
    setOcupado(true)
    try {
      await accion()
      alTerminar()
    } catch (error) {
      console.error(error)
      setErrores({ general: error instanceof SinRecorte ? error.message : fallo })
      setOcupado(false)
    }
  }

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const ficha = validarFicha(leer(evento.currentTarget), estaPendiente(prenda))
    if (!ficha.ok) {
      setErrores(ficha.errores)
      return
    }
    await hacer(
      () => corregirPrenda(prenda, ficha.valor, foto),
      'No se ha podido guardar. Inténtalo de nuevo.',
    )
  }

  const ultimo = ultimoUso(prenda)
  const veces = prenda.usos.length

  // Primero la original, que puede tener más que la guardada.
  const recortables = foto ? [foto.url] : [prenda.fotoUrl, prenda.vista].filter((f) => f !== undefined)

  return (
    <>
      {aRecortar && (
        <Recortar
          fotos={aRecortar}
          boton="Usar esta foto"
          alUsar={(elegida) => {
            setFoto(elegida)
            setARecortar(undefined)
            setABuscar(undefined)
          }}
          alVolver={() => setARecortar(undefined)}
        />
      )}
      {aBuscar && (
        <div className={aRecortar ? 'hidden' : 'contents'}>
          <ElegirFoto
            prenda={aBuscar}
            sinFoto="Volver sin cambiarla"
            ocupado={false}
            alElegir={(elegida) => setARecortar([elegida])}
            alSeguirSinFoto={() => setABuscar(undefined)}
          />
        </div>
      )}
      {/* Se esconde en vez de quitarse, para no perder lo escrito. */}
      <form
        ref={formulario}
        onSubmit={guardar}
        noValidate
        className={aBuscar || aRecortar ? 'hidden' : 'flex w-full max-w-sm flex-col gap-4 text-left'}
      >
        <h2 className="text-xl font-semibold">{recienAnadida ? '¿Está bien?' : 'Editar prenda'}</h2>
        {foto?.recorte ? (
          <VistaRecorte
            foto={{ url: foto.url, recorte: foto.recorte }}
            className="h-64 w-full rounded-xl"
          />
        ) : (
          <ImagenPrenda
            prenda={foto ? { ...prenda, vista: undefined, fotoUrl: foto.url } : prenda}
            className="h-64 w-full rounded-xl"
          />
        )}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setABuscar(leer(formulario.current!) as Busqueda)}
            disabled={ocupado}
            className={ENLACE}
          >
            Cambiar foto
          </button>
          {recortables.length > 0 && (
            <button
              type="button"
              onClick={() => setARecortar(recortables)}
              disabled={ocupado}
              className={ENLACE}
            >
              Recortar foto
            </button>
          )}
        </div>
        {!recienAnadida && !prenda.archivada && !estaPendiente(prenda) && (
          <button
            type="button"
            onClick={alCombinar}
            disabled={ocupado}
            className="w-full rounded-full border border-stone-900 px-6 py-3 font-medium"
          >
            Combinar
          </button>
        )}
        {!recienAnadida && !prenda.archivada && (
          <MeLoPongo prendas={[prenda]} alCambiar={([cambiada]) => alApuntar(cambiada)} />
        )}
        {!recienAnadida && (
          <p className="text-center text-stone-600">
            {ultimo
              ? `Último uso: ${haceCuanto(ultimo, hoy())} · ${veces} ${veces === 1 ? 'vez' : 'veces'}`
              : 'Todavía no te la has puesto.'}
          </p>
        )}
        <Valoracion inicial={prenda.valoracion} nota={prenda.nota} />
        <Campo titulo="Para">
          <select name="para" defaultValue={prenda.para ?? ''} className={CAMPO}>
            {!prenda.para && <option value="">Sin indicar</option>}
            {PUBLICOS.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Campo>
        <Campo titulo="Marca" error={errores.marca}>
          <input name="marca" defaultValue={prenda.marca} maxLength={80} className={CAMPO} />
        </Campo>
        <Campo titulo="Modelo" error={errores.modelo}>
          <input name="modelo" defaultValue={prenda.modelo} maxLength={80} className={CAMPO} />
        </Campo>
        <Campo titulo="Descripción" error={errores.detalle}>
          <input name="detalle" defaultValue={prenda.detalle} maxLength={200} className={CAMPO} />
        </Campo>
        <Campo titulo="Talla" error={errores.talla}>
          <input name="talla" defaultValue={prenda.talla} className={CAMPO} />
        </Campo>
        <Campo titulo="Tipo" error={errores.tipo}>
          <SelectorTipo
            name="tipo"
            defaultValue={prenda.tipo ?? ''}
            vacio={prenda.tipo ? undefined : 'Elige el tipo'}
            className={CAMPO}
          />
        </Campo>
        <Campo titulo="Color">
          <select name="color" defaultValue={prenda.color} className={CAMPO}>
            {COLORES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Campo>
        <Campo titulo="Color secundario">
          <select
            name="colorSecundario"
            defaultValue={prenda.colorSecundario ?? ''}
            className={CAMPO}
          >
            <option value="">Ninguno</option>
            {COLORES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Campo>
        <Casillas
          titulo="Temporadas"
          nombre="temporadas"
          opciones={TEMPORADAS}
          marcadas={prenda.temporadas}
          error={errores.temporadas && 'Marca al menos una temporada'}
        />
        <Casillas
          titulo="Estilos"
          nombre="estilos"
          opciones={ESTILOS}
          marcadas={prenda.estilos}
          error={errores.estilos && 'Marca al menos un estilo'}
        />
        {errores.general && (
          <p role="alert" className={ERROR}>
            {errores.general}
          </p>
        )}
        <button type="submit" disabled={ocupado} className={BOTON}>
          {ocupado ? 'Guardando…' : 'Guardar'}
        </button>
        {!recienAnadida && (
          <>
            <button type="button" onClick={alVolver} disabled={ocupado} className={ENLACE}>
              Volver sin guardar
            </button>
            <button
              type="button"
              onClick={() =>
                hacer(
                  () => archivarPrenda(prenda.id, !prenda.archivada),
                  'No se ha podido mover. Inténtalo de nuevo.',
                )
              }
              disabled={ocupado}
              className={ENLACE}
            >
              {prenda.archivada ? 'Recuperar' : 'Archivar'}
            </button>
            {confirmando ? (
              <div role="group" aria-label="Confirmar borrado" className="text-center">
                <p>¿Borrar para siempre? No se puede recuperar.</p>
                <button
                  type="button"
                  onClick={() =>
                    hacer(
                      () => borrarPrenda(prenda),
                      'No se ha podido borrar. Inténtalo de nuevo.',
                    )
                  }
                  disabled={ocupado}
                  className="px-4 py-2 font-medium text-red-700 underline"
                >
                  Sí, borrar
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmando(false)}
                  disabled={ocupado}
                  className={ENLACE}
                >
                  No
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmando(true)}
                disabled={ocupado}
                className="px-4 py-2 text-red-700 underline"
              >
                Borrar
              </button>
            )}
          </>
        )}
      </form>
    </>
  )
}

type CasillasProps = {
  titulo: string
  nombre: string
  opciones: readonly string[]
  marcadas?: readonly string[]
  error?: string
}

function Casillas({ titulo, nombre, opciones, marcadas = [], error }: CasillasProps) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      <div className="mt-1 grid grid-cols-2 gap-x-4">
        {opciones.map((opcion) => (
          <label key={opcion} className="flex items-center gap-2 py-2">
            <input
              type="checkbox"
              name={nombre}
              value={opcion}
              defaultChecked={marcadas.includes(opcion)}
              className="size-5 accent-stone-900"
            />
            {opcion}
          </label>
        ))}
      </div>
      {error && <p className={ERROR}>{error}</p>}
    </fieldset>
  )
}
