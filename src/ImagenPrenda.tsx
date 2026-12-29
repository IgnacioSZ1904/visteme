import { useState } from 'react'
import type { PrendaGuardada } from './prendas.ts'

type Props = {
  prenda: Pick<PrendaGuardada, 'vista' | 'fotoUrl' | 'tipo' | 'modelo'>
  className: string
}

// La imagen guardada, la de la tienda o, si no se puede ver ninguna, un hueco que lo dice.
export default function ImagenPrenda({ prenda, className }: Props) {
  const [rotas, setRotas] = useState<string[]>([])
  const foto = [prenda.vista, prenda.fotoUrl].find((f) => f && !rotas.includes(f))

  if (!foto) {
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
      src={foto}
      alt={prenda.tipo ?? prenda.modelo ?? 'Prenda'}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setRotas([...rotas, foto])}
      className={`bg-white object-contain ${className}`}
    />
  )
}
