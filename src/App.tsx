import type { Session } from '@supabase/supabase-js'
import { Fragment, useEffect, useState } from 'react'
import Armario from './Armario.tsx'
import { ENLACE } from './estilos.ts'
import Login from './Login.tsx'
import MisTallas from './MisTallas.tsx'
import Outfits from './Outfits.tsx'
import Sugerencias from './Sugerencias.tsx'
import { supabase } from './supabase.ts'

const SECCIONES = ['Outfits', 'Armario', 'Sugerencias', 'Mis tallas'] as const
type Seccion = (typeof SECCIONES)[number]

export default function App() {
  // undefined: todavía no se sabe si hay sesión.
  const [sesion, setSesion] = useState<Session | null>()
  const [seccion, setSeccion] = useState<Seccion>('Outfits')
  const [fija, setFija] = useState<string>() // La prenda que tienen que llevar los outfits.

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_evento, sesion) => setSesion(sesion))
    return () => data.subscription.unsubscribe()
  }, [])

  function ir(nueva: Seccion) {
    setSeccion(nueva)
    window.scrollTo(0, 0)
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-stone-50 p-6 pb-28 text-center text-stone-900">
      <h1 className="text-3xl font-semibold">Visteme</h1>
      {sesion === null && <Login />}
      {sesion && (
        <Fragment key={sesion.user.id}>
          {seccion === 'Outfits' && (
            <Outfits usuario={sesion.user.id} idFija={fija} alFijar={setFija} />
          )}
          {/* Se esconde en vez de quitarse, para no perder lo que se esté añadiendo. */}
          <div className={seccion === 'Armario' ? 'contents' : 'hidden'}>
            <Armario
              activo={seccion === 'Armario'}
              alCombinar={(id) => {
                setFija(id)
                ir('Outfits')
              }}
            />
          </div>
          {seccion === 'Sugerencias' && <Sugerencias usuario={sesion.user.id} />}
          {seccion === 'Mis tallas' && (
            <>
              <MisTallas />
              <button
                type="button"
                onClick={() => supabase.auth.signOut({ scope: 'local' })}
                className={ENLACE}
              >
                Salir
              </button>
            </>
          )}
          <nav className="fixed inset-x-0 bottom-0 flex border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
            {SECCIONES.map((nombre) => (
              <button
                key={nombre}
                type="button"
                aria-current={nombre === seccion ? 'page' : undefined}
                onClick={() => ir(nombre)}
                className={`flex-1 py-4 text-sm ${nombre === seccion ? 'font-semibold' : 'text-stone-500'}`}
              >
                {nombre}
              </button>
            ))}
          </nav>
        </Fragment>
      )}
    </main>
  )
}
