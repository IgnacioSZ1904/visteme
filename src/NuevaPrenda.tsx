import { type FormEvent, type ReactNode, useState } from 'react'
import ElegirFoto from './ElegirFoto.tsx'
import { BOTON, CAMPO, ENLACE, ERROR } from './estilos.ts'
import { type Alta, COLORES, validarAlta } from './prenda.ts'
import { guardarPrenda } from './prendas.ts'
import SelectorTipo from './SelectorTipo.tsx'

type Props = { alGuardar: (id: string) => void; alCancelar: () => void }

const VACIO = { marca: '', modelo: '', talla: '', color: '', tipo: '', detalle: '' }

export default function NuevaPrenda({ alGuardar, alCancelar }: Props) {
  const [conModelo, setConModelo] = useState(true)
  const [datos, setDatos] = useState(VACIO)
  const [alta, setAlta] = useState<Alta>() // Con datos válidos, a falta de elegir la foto.
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  const campo = (nombre: keyof typeof VACIO) => ({
    value: datos[nombre],
    onChange: (e: { target: { value: string } }) =>
      setDatos({ ...datos, [nombre]: e.target.value }),
    className: CAMPO,
  })

  async function guardar(prenda: Alta) {
    setGuardando(true)
    setErrores({})
    try {
      alGuardar(await guardarPrenda(prenda))
    } catch (error) {
      console.error(error)
      setErrores({ general: 'No se ha podido guardar. Inténtalo de nuevo.' })
      setGuardando(false)
    }
  }

  async function enviar(evento: FormEvent) {
    evento.preventDefault()
    const { marca, modelo, talla, color, tipo, detalle } = datos
    const resultado = validarAlta(
      conModelo ? { marca, modelo, talla, color } : { tipo, detalle, talla, color },
    )
    setErrores(resultado.ok ? {} : resultado.errores)
    if (!resultado.ok) return
    if (conModelo) setAlta(resultado.valor)
    else await guardar(resultado.valor)
  }

  const errorGeneral = errores.general && (
    <p role="alert" className={ERROR}>
      {errores.general}
    </p>
  )

  if (alta?.marca && alta.modelo) {
    return (
      <>
        <ElegirFoto
          busqueda={{ marca: alta.marca, modelo: alta.modelo, color: alta.color }}
          sinFoto="Guardar sin foto"
          ocupado={guardando}
          alElegir={(fotoUrl) => guardar({ ...alta, fotoUrl })}
          alSeguirSinFoto={() => guardar(alta)}
        />
        {errorGeneral}
        <button
          type="button"
          onClick={() => setAlta(undefined)}
          disabled={guardando}
          className={ENLACE}
        >
          Cambiar los datos
        </button>
      </>
    )
  }

  return (
    <form onSubmit={enviar} noValidate className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Añadir una prenda</h2>
      {conModelo ? (
        <>
          <Campo titulo="Marca" error={errores.marca}>
            <input {...campo('marca')} maxLength={80} />
          </Campo>
          <Campo titulo="Modelo" error={errores.modelo}>
            <input {...campo('modelo')} maxLength={80} />
          </Campo>
        </>
      ) : (
        <Campo titulo="Tipo" error={errores.tipo}>
          <SelectorTipo {...campo('tipo')} vacio="Elige el tipo" />
        </Campo>
      )}
      <Campo titulo="Talla" error={errores.talla}>
        <input {...campo('talla')} />
      </Campo>
      <Campo titulo="Color" error={errores.color}>
        <select {...campo('color')}>
          <option value="">Elige el color</option>
          {COLORES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Campo>
      {!conModelo && (
        <Campo titulo="Detalle (opcional)">
          <input {...campo('detalle')} maxLength={200} placeholder="Ancha, cuello alto…" />
        </Campo>
      )}
      <button
        type="button"
        onClick={() => {
          setConModelo(!conModelo)
          setErrores({})
        }}
        disabled={guardando}
        className={ENLACE}
      >
        {conModelo ? 'No sé el modelo' : 'Sé la marca y el modelo'}
      </button>
      {errorGeneral}
      <button type="submit" disabled={guardando} className={BOTON}>
        {guardando ? 'Guardando…' : conModelo ? 'Buscar fotos' : 'Guardar'}
      </button>
      <button type="button" onClick={alCancelar} disabled={guardando} className={ENLACE}>
        Cancelar
      </button>
    </form>
  )
}

function Campo({ titulo, error, children }: { titulo: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <label className="block">
        {titulo}
        {children}
      </label>
      {error && <p className={ERROR}>{error}</p>}
    </div>
  )
}
