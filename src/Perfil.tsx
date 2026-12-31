import { useState } from 'react'
import CopiaArmario from './CopiaArmario.tsx'
import { ENLACE } from './estilos.ts'
import MisTallas from './MisTallas.tsx'
import { supabase } from './supabase.ts'

export default function Perfil({ usuario }: { usuario: string }) {
  const [recuperadas, setRecuperadas] = useState(0) // Para volver a cargar las tallas.

  return (
    <>
      <MisTallas key={recuperadas} />
      <CopiaArmario usuario={usuario} alRecuperarTallas={() => setRecuperadas((n) => n + 1)} />
      <button
        type="button"
        onClick={() => supabase.auth.signOut({ scope: 'local' })}
        className={ENLACE}
      >
        Salir
      </button>
    </>
  )
}
