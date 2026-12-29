import { useState } from 'react'
import Dibujo from './Dibujo.tsx'
import type { Prenda } from './prenda.ts'

type Props = { prenda: Prenda; className: string; alFallar?: () => void }

// La foto de internet o, si no hay o ya no se puede ver, el dibujo.
export default function ImagenPrenda({ prenda, className, alFallar }: Props) {
  const [rota, setRota] = useState<string>()

  if (!prenda.fotoUrl || rota === prenda.fotoUrl) {
    return <Dibujo tipo={prenda.tipo} color={prenda.color} className={className} />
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
