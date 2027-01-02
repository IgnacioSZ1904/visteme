import { type FormEvent, useState } from 'react'
import Campo from './Campo.tsx'
import { CAMPO, ERROR } from './estilos.ts'
import { llamar } from './llamar.ts'
import { olvidar } from './recordar.ts'
import { supabase } from './supabase.ts'

type Props = {
  usuario: string
  alIrACopia: () => void
}

const CONFIRMACION = 'ELIMINAR'

export default function BorrarCuenta({ usuario, alIrACopia }: Props) {
  const [texto, setTexto] = useState('')
  const [borrando, setBorrando] = useState(false)
  const [error, setError] = useState('')
  const confirmado = texto.trim().toUpperCase() === CONFIRMACION

  async function borrar(evento: FormEvent) {
    evento.preventDefault()
    if (!confirmado || borrando) return
    setError('')
    setBorrando(true)
    const r = await llamar(
      '/api/borrar-cuenta',
      { confirmacion: CONFIRMACION },
      'No se ha podido eliminar la cuenta. Prueba más tarde.',
    )
    if (r.error !== undefined) {
      setError(r.error)
      setBorrando(false)
      return
    }
    olvidar(usuario)
    await supabase.auth.signOut({ scope: 'local' })
  }

  return (
    <form onSubmit={borrar} className="flex flex-col gap-4 text-left">
      <h2 className="text-xl font-semibold">Eliminar cuenta</h2>
      <p>
        Se eliminarán ahora mismo tu cuenta, tus prendas con sus fotos, lo que has apuntado y tus
        tallas. No se puede deshacer.
      </p>
      <p>
        Si quieres conservar tu armario, guarda antes una copia.{' '}
        <button type="button" onClick={alIrACopia} disabled={borrando} className="underline">
          Ir a la copia
        </button>
      </p>
      <Campo titulo={`Escribe ${CONFIRMACION} para confirmar`}>
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          disabled={borrando}
          autoCapitalize="characters"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          className={CAMPO}
        />
      </Campo>
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={!confirmado || borrando}
        className="w-full rounded-full bg-red-700 px-6 py-3 font-medium text-white disabled:opacity-50"
      >
        {borrando ? 'Eliminando…' : 'Eliminar mi cuenta'}
      </button>
    </form>
  )
}
