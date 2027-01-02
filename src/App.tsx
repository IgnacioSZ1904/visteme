import type { Session } from '@supabase/supabase-js'
import { Fragment, useEffect, useState } from 'react'
import Armario from './Armario.tsx'
import Login from './Login.tsx'
import Outfits from './Outfits.tsx'
import Perfil from './Perfil.tsx'
import Sugerencias from './Sugerencias.tsx'
import { supabase } from './supabase.ts'

// Cada pestaña con el título de su pantalla.
const SECCIONES = {
  Armario: 'Mi armario',
  Conjuntos: 'Mis conjuntos',
  Recomendaciones: 'Recomendaciones',
  Perfil: 'Mi perfil',
}
type Seccion = keyof typeof SECCIONES
const PESTANAS = Object.keys(SECCIONES) as Seccion[]

export default function App() {
  // undefined: todavía no se sabe si hay sesión.
  const [sesion, setSesion] = useState<Session | null>()
  const [seccion, setSeccion] = useState<Seccion>('Armario')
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
      <h1 className="text-3xl font-semibold">{sesion ? SECCIONES[seccion] : 'Vísteme'}</h1>
      {sesion === null && <Login />}
      {sesion && (
        <Fragment key={sesion.user.id}>
          {seccion === 'Conjuntos' && (
            <Outfits usuario={sesion.user.id} idFija={fija} alFijar={setFija} />
          )}
          {/* Se esconde en vez de quitarse, para no perder lo que se esté añadiendo. */}
          <div className={seccion === 'Armario' ? 'contents' : 'hidden'}>
            <Armario
              usuario={sesion.user.id}
              activo={seccion === 'Armario'}
              alCombinar={(id) => {
                setFija(id)
                ir('Conjuntos')
              }}
            />
          </div>
          {seccion === 'Recomendaciones' && <Sugerencias usuario={sesion.user.id} />}
          {seccion === 'Perfil' && <Perfil usuario={sesion.user} />}
          <nav className="fixed inset-x-0 bottom-0 flex border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]">
            {PESTANAS.map((nombre) => (
              <button
                key={nombre}
                type="button"
                aria-current={nombre === seccion ? 'page' : undefined}
                onClick={() => ir(nombre)}
                className={`flex-auto px-1 py-4 text-sm max-[359px]:text-xs ${nombre === seccion ? 'font-semibold' : 'text-stone-500'}`}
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
