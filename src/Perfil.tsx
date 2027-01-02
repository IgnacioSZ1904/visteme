import type { User } from '@supabase/supabase-js'
import { useLayoutEffect, useState } from 'react'
import BorrarCuenta from './BorrarCuenta.tsx'
import CabeceraPerfil from './CabeceraPerfil.tsx'
import CopiaArmario from './CopiaArmario.tsx'
import { ENLACE } from './estilos.ts'
import Guia from './Guia.tsx'
import MisTallas from './MisTallas.tsx'
import { supabase } from './supabase.ts'
import UsoIA from './UsoIA.tsx'

const OPCIONES = [
  'Mis tallas',
  'Cómo se usa',
  'Copia de seguridad',
  'Configuración de IA',
  'Eliminar cuenta',
] as const
type Opcion = (typeof OPCIONES)[number]

const FILA = 'flex w-full items-center justify-between px-4 py-4 text-left'

export default function Perfil({ usuario }: { usuario: User }) {
  const [abierta, setAbierta] = useState<Opcion>()

  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [abierta])

  return (
    <div className="flex w-full max-w-sm flex-1 flex-col gap-4">
      {abierta ? (
        <button
          type="button"
          onClick={() => setAbierta(undefined)}
          className={`${ENLACE} self-start pl-0`}
        >
          Volver al perfil
        </button>
      ) : (
        <>
          <CabeceraPerfil usuario={usuario} />
          <ul className="divide-y divide-stone-200 rounded-2xl bg-white shadow-sm">
            {OPCIONES.map((opcion) => (
              <li key={opcion}>
                <button type="button" onClick={() => setAbierta(opcion)} className={FILA}>
                  {opcion}
                  <span aria-hidden="true" className="text-xl text-stone-400">
                    ›
                  </span>
                </button>
              </li>
            ))}
            <li>
              <a href="/privacidad" className={FILA}>
                Privacidad y cookies
                <span aria-hidden="true" className="text-xl text-stone-400">
                  ›
                </span>
              </a>
            </li>
            <li>
              <button
                type="button"
                onClick={() => supabase.auth.signOut({ scope: 'local' })}
                className={`${FILA} text-red-700`}
              >
                Salir
              </button>
            </li>
          </ul>
        </>
      )}
      {abierta === 'Mis tallas' && <MisTallas />}
      {abierta === 'Cómo se usa' && (
        <Guia
          final="Entendido"
          alTerminar={() => setAbierta(undefined)}
          alSaltar={() => setAbierta(undefined)}
        />
      )}
      {abierta === 'Copia de seguridad' && <CopiaArmario usuario={usuario.id} />}
      {abierta === 'Configuración de IA' && <UsoIA />}
      {abierta === 'Eliminar cuenta' && (
        <BorrarCuenta
          usuario={usuario.id}
          alIrACopia={() => setAbierta('Copia de seguridad')}
        />
      )}
    </div>
  )
}
