import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import Login from './Login.tsx'
import { supabase } from './supabase.ts'

export default function App() {
  // undefined: todavía no se sabe si hay sesión.
  const [sesion, setSesion] = useState<Session | null>()

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => setSesion(sesion))
    return () => data.subscription.unsubscribe()
  }, [])

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-2 bg-stone-50 p-6 text-center text-stone-900">
      <h1 className="text-3xl font-semibold">Visteme</h1>
      {sesion === null && <Login />}
      {sesion && (
        <>
          <p className="text-stone-600">Tu armario está vacío.</p>
          <button
            type="button"
            onClick={() => supabase.auth.signOut({ scope: 'local' })}
            className="mt-4 px-4 py-2 text-stone-600 underline"
          >
            Salir
          </button>
        </>
      )}
    </main>
  )
}
