import type { ComponentProps } from 'react'
import { TIPOS, ZONAS } from './prenda.ts'

const TIPOS_Y_ZONAS = Object.entries(TIPOS)

export default function SelectorTipo({ vacio, ...props }: ComponentProps<'select'> & { vacio?: string }) {
  return (
    <select {...props}>
      {vacio && <option value="">{vacio}</option>}
      {ZONAS.map((zona) => (
        <optgroup key={zona} label={zona}>
          {TIPOS_Y_ZONAS.filter(([, z]) => z === zona).map(([tipo]) => (
            <option key={tipo}>{tipo}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
