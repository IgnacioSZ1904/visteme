import { useEffect, useState } from 'react'
import { supabase } from './supabase.ts'

const ERROR_GENERAL = 'No se ha podido entrar. Inténtalo de nuevo.'

// Códigos con los que Google o Supabase devuelven a la app cuando el login no termina.
function mensaje(error: { message: string; details?: { error: string; code: string } | null }) {
  if (error.details?.error === 'access_denied' && error.details.code !== 'signup_disabled') {
    return 'Has cancelado la entrada con Google.'
  }
  if (error.details?.code === 'signup_disabled') return 'Ahora mismo no se admiten cuentas nuevas.'
  return ERROR_GENERAL
}

export default function Login() {
  const [error, setError] = useState('')
  const [entrando, setEntrando] = useState(false)

  useEffect(() => {
    void supabase.auth.initialize().then(({ error }) => {
      if (!error) return
      setError(mensaje(error))
      window.history.replaceState(null, '', window.location.pathname)
    })
  }, [])

  async function entrar() {
    setError('')
    setEntrando(true)
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin },
    })
    if (error) {
      setError(ERROR_GENERAL)
      setEntrando(false)
    }
  }

  return (
    <>
      <p className="text-stone-600">Tu armario, siempre contigo.</p>
      <button
        type="button"
        onClick={entrar}
        disabled={entrando}
        className="mt-4 rounded-full bg-stone-900 px-6 py-3 font-medium text-white disabled:opacity-50"
      >
        Entrar con Google
      </button>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
    </>
  )
}
