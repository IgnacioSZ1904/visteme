import { useState } from 'react'
import type { Prenda } from './prenda.ts'

type Props = { prenda: Prenda; className: string; alFallar?: () => void }

// La foto de internet o, si no hay o ya no se puede ver, un hueco que lo dice.
export default function ImagenPrenda({ prenda, className, alFallar }: Props) {
  const [rota, setRota] = useState<string>()

  if (!prenda.fotoUrl || rota === prenda.fotoUrl) {
    return (
      <div
        className={`flex items-center justify-center bg-stone-100 text-sm text-stone-500 ${className}`}
      >
        Sin foto
      </div>
    )
  }
  return (
    <img
      src={prenda.fotoUrl}
      alt={prenda.tipo ?? prenda.modelo ?? 'Prenda'}
      referrerPolicy="no-referrer"
      onError={() => {
        setRota(prenda.fotoUrl)
        alFallar?.()
      }}
      className={`bg-white object-contain ${className}`}
    />
  )
}
