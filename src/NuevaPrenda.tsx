import { type FormEvent, useState } from 'react'
import Campo from './Campo.tsx'
import ElegirFoto from './ElegirFoto.tsx'
import { BOTON, CAMPO, ENLACE, ERROR } from './estilos.ts'
import { type Alta, COLORES, PUBLICOS, type Publico, validarAlta } from './prenda.ts'
import { guardarPrenda } from './prendas.ts'
import Recortar from './Recortar.tsx'
import { type Foto, SinRecorte } from './recorte.ts'
import SelectorTipo from './SelectorTipo.tsx'

type Props = {
  paraInicial?: Publico
  alGuardar: (id: string) => void
  alCancelar: () => void
}

const VACIO = { para: '', marca: '', modelo: '', talla: '', color: '', tipo: '', detalle: '' }

export default function NuevaPrenda({ paraInicial, alGuardar, alCancelar }: Props) {
  const [conModelo, setConModelo] = useState(true)
  const [datos, setDatos] = useState({ ...VACIO, para: paraInicial ?? '' })
  const [alta, setAlta] = useState<Alta>() // Con datos válidos, a falta de elegir la foto.
  const [elegida, setElegida] = useState<string>() // La foto, a falta de encuadrarla.
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  const campo = (nombre: keyof typeof VACIO) => ({
    value: datos[nombre],
    onChange: (e: { target: { value: string } }) =>
      setDatos({ ...datos, [nombre]: e.target.value }),
    className: CAMPO,
  })

  async function guardar(prenda: Alta, foto?: Foto) {
    setGuardando(true)
    setErrores({})
    try {
      alGuardar(await guardarPrenda(prenda, foto))
    } catch (error) {
      console.error(error)
      setErrores({
        general:
          error instanceof SinRecorte
            ? error.message
            : 'No se ha podido guardar. Inténtalo de nuevo.',
      })
      setGuardando(false)
    }
  }

  function enviar(evento: FormEvent) {
    evento.preventDefault()
    const resultado = validarAlta(datos, conModelo)
    setErrores(resultado.ok ? {} : resultado.errores)
    if (resultado.ok) setAlta(resultado.valor)
  }

  if (alta) {
    return (
      <>
        {elegida && (
          <Recortar
            fotos={[elegida]}
            boton="Guardar"
            ocupado={guardando}
            error={errores.general}
            alUsar={(foto) => guardar(alta, foto)}
            alVolver={() => {
              setElegida(undefined)
              setErrores({})
            }}
          />
        )}
        {/* Se esconde en vez de quitarse, para no repetir la búsqueda al volver. */}
        <div className={elegida ? 'hidden' : 'contents'}>
          <ElegirFoto
            prenda={alta}
            sinFoto="Guardar sin foto"
            ocupado={guardando}
            alElegir={setElegida}
            alSeguirSinFoto={() => guardar(alta)}
          />
          {errores.general && !elegida && (
            <p role="alert" className={ERROR}>
              {errores.general}
            </p>
          )}
          <button
            type="button"
            onClick={() => setAlta(undefined)}
            disabled={guardando}
            className={ENLACE}
          >
            Cambiar los datos
          </button>
        </div>
      </>
    )
  }

  return (
    <form onSubmit={enviar} noValidate className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Añadir una prenda</h2>
      <fieldset>
        <legend>¿Para quién es?</legend>
        <div className="mt-1 grid grid-cols-4 gap-2">
          {PUBLICOS.map((publico) => (
            <label
              key={publico}
              className={`rounded-full border py-2 text-center text-sm first-letter:uppercase has-focus-visible:outline-2 ${
                datos.para === publico
                  ? 'border-stone-900 bg-stone-900 text-white'
                  : 'border-stone-300 bg-white'
              }`}
            >
              <input
                type="radio"
                name="para"
                value={publico}
                checked={datos.para === publico}
                onChange={() => setDatos({ ...datos, para: publico })}
                className="sr-only"
              />
              {publico}
            </label>
          ))}
        </div>
        {errores.para && <p className={ERROR}>{errores.para}</p>}
      </fieldset>
      <Campo titulo="Tipo" error={errores.tipo}>
        <SelectorTipo {...campo('tipo')} vacio="Elige el tipo" />
      </Campo>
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
        <Campo titulo="Descripción" error={errores.detalle}>
          <input {...campo('detalle')} maxLength={200} placeholder="Ancha, cuello alto…" />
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
      <button
        type="button"
        onClick={() => {
          setConModelo(!conModelo)
          setErrores({})
        }}
        className={ENLACE}
      >
        {conModelo ? 'No sé el modelo' : 'Sé la marca y el modelo'}
      </button>
      <button type="submit" className={BOTON}>
        Buscar fotos
      </button>
      <button type="button" onClick={alCancelar} className={ENLACE}>
        Cancelar
      </button>
    </form>
  )
}
