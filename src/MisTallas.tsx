import { type FormEvent, useEffect, useState } from 'react'
import Campo from './Campo.tsx'
import { BOTON, CAMPO, ERROR } from './estilos.ts'
import { AJUSTES, type Perfil, validarPerfil } from './perfil.ts'
import { cargarPerfil, guardarPerfil } from './perfiles.ts'

export default function MisTallas() {
  const [perfil, setPerfil] = useState<Perfil>()
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [ocupado, setOcupado] = useState(false)
  const [guardado, setGuardado] = useState(false)

  useEffect(() => {
    cargarPerfil().then(setPerfil, (error) => {
      console.error(error)
      setErrores({ general: 'No se han podido cargar tus tallas.' })
    })
  }, [])

  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault()
    setGuardado(false)
    const datos = new FormData(evento.currentTarget)
    const texto = (nombre: string) => String(datos.get(nombre) ?? '')
    const resultado = validarPerfil({
      altura: texto('altura'),
      tallaArriba: texto('tallaArriba'),
      tallaAbajo: texto('tallaAbajo'),
      tallaCalzado: texto('tallaCalzado'),
      ajuste: texto('ajuste'),
    })
    if (!resultado.ok) {
      setErrores(resultado.errores)
      return
    }
    setErrores({})
    setOcupado(true)
    try {
      await guardarPerfil(resultado.valor)
      setGuardado(true)
    } catch (error) {
      console.error(error)
      setErrores({ general: 'No se ha podido guardar. Inténtalo de nuevo.' })
    }
    setOcupado(false)
  }

  return (
    <form onSubmit={guardar} noValidate className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Mis tallas</h2>
      <p className="text-stone-600">
        Rellena solo lo que quieras. La altura y cómo te gusta la ropa se enviarán a la IA para
        elegir tus conjuntos, sin tu nombre ni tu correo.
      </p>
      {!perfil && !errores.general && <p role="status">Cargando…</p>}
      {perfil && (
        <>
          <Campo titulo="Altura (cm)" error={errores.altura}>
            <input
              name="altura"
              defaultValue={perfil.altura}
              inputMode="numeric"
              maxLength={5}
              className={CAMPO}
            />
          </Campo>
          <Campo titulo="Talla de arriba">
            <input
              name="tallaArriba"
              defaultValue={perfil.tallaArriba}
              maxLength={20}
              placeholder="M"
              className={CAMPO}
            />
          </Campo>
          <Campo titulo="Talla de abajo">
            <input
              name="tallaAbajo"
              defaultValue={perfil.tallaAbajo}
              maxLength={20}
              placeholder="42"
              className={CAMPO}
            />
          </Campo>
          <Campo titulo="Talla de calzado">
            <input
              name="tallaCalzado"
              defaultValue={perfil.tallaCalzado}
              maxLength={20}
              placeholder="43"
              className={CAMPO}
            />
          </Campo>
          <Campo titulo="Me gusta la ropa">
            <select name="ajuste" defaultValue={perfil.ajuste ?? ''} className={CAMPO}>
              <option value="">Sin preferencia</option>
              {AJUSTES.map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </Campo>
        </>
      )}
      {errores.general && (
        <p role="alert" className={ERROR}>
          {errores.general}
        </p>
      )}
      {perfil && (
        <button type="submit" disabled={ocupado} className={BOTON}>
          {ocupado ? 'Guardando…' : 'Guardar'}
        </button>
      )}
      {guardado && (
        <p role="status" className="text-center text-stone-600">
          Guardado
        </p>
      )}
    </form>
  )
}
