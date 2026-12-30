import ImagenPrenda from './ImagenPrenda.tsx'
import type { PrendaGuardada } from './prendas.ts'

// La foto de una prenda, con lo justo para reconocerla.
export default function TarjetaPrenda({ prenda }: { prenda: PrendaGuardada }) {
  return (
    <>
      <ImagenPrenda prenda={prenda} className="aspect-square w-full rounded-lg" />
      <span className="mt-2 block font-medium first-letter:uppercase">{prenda.tipo}</span>
      <span className="block truncate text-sm text-stone-600">
        {prenda.marca ? `${prenda.marca} ${prenda.modelo}` : prenda.detalle}
      </span>
    </>
  )
}
