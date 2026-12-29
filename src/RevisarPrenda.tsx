import { type FormEvent, useState } from 'react'
import { corregirPrenda, type PrendaGuardada } from './prendas.ts'
import { BOTON, CAMPO, ERROR } from './estilos.ts'
import ImagenPrenda from './ImagenPrenda.tsx'
import { type Color, COLORES, ESTILOS, TEMPORADAS, validarAnalisis } from './prenda.ts'
import SelectorTipo from './SelectorTipo.tsx'

type Props = { prenda: PrendaGuardada; alTerminar: () => void }

export default function RevisarPrenda({ prenda, alTerminar }: Props) {
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    const datos = new FormData(evento.currentTarget)
    const analisis = validarAnalisis({
      tipo: datos.get('tipo'),
      temporadas: datos.getAll('temporadas'),
      estilos: datos.getAll('estilos'),
    })
    setErrores(analisis.ok ? {} : analisis.errores)
    if (!analisis.ok) return

    setGuardando(true)
    try {
      await corregirPrenda(prenda.id, {
        ...analisis.valor,
        color: datos.get('color') as Color,
        colorSecundario: (datos.get('colorSecundario') as Color) || undefined,
      })
      alTerminar()
    } catch (error) {
      console.error(error)
      setErrores({ general: 'No se ha podido guardar. Inténtalo de nuevo.' })
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">¿Está bien?</h2>
      <ImagenPrenda prenda={prenda} className="h-64 w-full rounded-xl" />
      <label className="block">
        Tipo
        <SelectorTipo name="tipo" defaultValue={prenda.tipo} className={CAMPO} />
      </label>
      <label className="block">
        Color
        <select name="color" defaultValue={prenda.color} className={CAMPO}>
          {COLORES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      <label className="block">
        Color secundario
        <select name="colorSecundario" defaultValue={prenda.colorSecundario ?? ''} className={CAMPO}>
          <option value="">Ninguno</option>
          {COLORES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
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
      <button type="submit" disabled={guardando} className={BOTON}>
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
    </form>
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
