import { useState } from 'react'
import type { Foto } from './recorte.ts'

type Props = { foto: Required<Foto>; className: string }

// Cómo queda una foto recortada antes de guardarla.
export default function VistaRecorte({ foto: { url, recorte }, className }: Props) {
  const [proporcion, setProporcion] = useState(1)
  const { x, y, ancho, alto } = recorte

  return (
    <div className={`flex justify-center bg-white ${className}`}>
      <div
        className="relative h-full max-w-full overflow-hidden"
        style={{ aspectRatio: (proporcion * ancho) / alto }}
      >
        <img
          src={url}
          alt="Foto recortada"
          referrerPolicy="no-referrer"
          onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
            setProporcion(naturalWidth / naturalHeight || 1)
          }
          className="absolute max-w-none"
          style={{
            width: `${100 / ancho}%`,
            height: `${100 / alto}%`,
            left: `${(-100 * x) / ancho}%`,
            top: `${(-100 * y) / alto}%`,
          }}
        />
      </div>
    </div>
  )
}
