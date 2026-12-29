import type { ReactNode } from 'react'
import { ERROR } from './estilos.ts'

type Props = { titulo: string; error?: string; children: ReactNode }

export default function Campo({ titulo, error, children }: Props) {
  return (
    <div>
      <label className="block">
        {titulo}
        {children}
      </label>
      {error && <p className={ERROR}>{error}</p>}
    </div>
  )
}
