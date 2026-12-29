import { type FormEvent, useEffect, useState } from 'react'
import { guardarPrenda } from './prendas.ts'
import { BOTON, CAMPO, ENLACE, ERROR } from './estilos.ts'
import { reducirFoto } from './foto.ts'
import { COLORES, validarAlta } from './prenda.ts'

type Props = { usuario: string; alGuardar: (id: string) => void; alCancelar: () => void }

export default function NuevaPrenda({ usuario, alGuardar, alCancelar }: Props) {
  const [foto, setFoto] = useState<File>()
  const [vista, setVista] = useState('')
  const [talla, setTalla] = useState('')
  const [modelo, setModelo] = useState('')
  const [color, setColor] = useState('')
  const [errores, setErrores] = useState<Record<string, string>>({})
  const [guardando, setGuardando] = useState(false)

  useEffect(() => () => URL.revokeObjectURL(vista), [vista])

  function elegir(archivo: File | undefined) {
    setFoto(archivo)
    setVista(archivo ? URL.createObjectURL(archivo) : '')
  }

  async function guardar(evento: FormEvent) {
    evento.preventDefault()
    const alta = validarAlta({ talla, modelo, color, foto: foto?.name })
    const nuevos = alta.ok ? {} : alta.errores
    if (!foto) nuevos.foto = 'Falta la foto'
    setErrores(nuevos)
    if (!alta.ok || !foto) return

    setGuardando(true)
    try {
      const reducida = await reducirFoto(foto).catch(() => null)
      if (!reducida) {
        setErrores({ foto: 'No se puede leer esta foto. Prueba con otra.' })
        return
      }
      alGuardar(await guardarPrenda(usuario, alta.valor, reducida))
    } catch (error) {
      console.error(error)
      setErrores({ general: 'No se ha podido guardar. Inténtalo de nuevo.' })
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form onSubmit={guardar} noValidate className="flex w-full max-w-sm flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Añadir una prenda</h2>
      <div>
        <label className="block">
          Foto
          <input
            type="file"
            accept="image/*"
            onChange={(e) => elegir(e.target.files?.[0])}
            className={CAMPO}
          />
        </label>
        {errores.foto && <p className={ERROR}>{errores.foto}</p>}
        {vista && (
          <img src={vista} alt="Foto elegida" className="mt-2 max-h-64 w-full rounded-xl object-contain" />
        )}
      </div>
      <div>
        <label className="block">
          Talla
          <input value={talla} onChange={(e) => setTalla(e.target.value)} className={CAMPO} />
        </label>
        {errores.talla && <p className={ERROR}>{errores.talla}</p>}
      </div>
      <label className="block">
        Modelo (opcional)
        <input value={modelo} onChange={(e) => setModelo(e.target.value)} className={CAMPO} />
      </label>
      <label className="block">
        Color (opcional)
        <select value={color} onChange={(e) => setColor(e.target.value)} className={CAMPO}>
          <option value="">Que lo diga la foto</option>
          {COLORES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </label>
      {errores.general && (
        <p role="alert" className={ERROR}>
          {errores.general}
        </p>
      )}
      <button type="submit" disabled={guardando} className={BOTON}>
        {guardando ? 'Guardando…' : 'Guardar'}
      </button>
      <button type="button" onClick={alCancelar} disabled={guardando} className={ENLACE}>
        Cancelar
      </button>
    </form>
  )
}
