import type { Color, Tipo } from './prenda.ts'

const TINTAS: Record<Color, string> = {
  negro: '#292524',
  blanco: '#ffffff',
  gris: '#9ca3af',
  beige: '#e2d3b5',
  marrón: '#7c4a24',
  'azul marino': '#1e2a4a',
  azul: '#2f62c4',
  celeste: '#9ccbee',
  verde: '#2f8a4c',
  'verde oliva': '#6b7038',
  amarillo: '#f2cc3a',
  naranja: '#ea7a2a',
  rojo: '#cb2a2a',
  burdeos: '#6f1a2f',
  rosa: '#f0a3bd',
  morado: '#7440a8',
}

// Cada dibujo: la silueta y, después, las líneas de detalle. Caben en un cuadro de 100 × 100.
const MANGA_CORTA = 'M36 16 L14 28 L22 46 L30 42 V86 H70 V42 L78 46 L86 28 L64 16 Q50 28 36 16 Z'
const MANGA_LARGA =
  'M36 14 L20 22 L10 76 L21 79 L30 44 V88 H70 V44 L79 79 L90 76 L80 22 L64 14 Q50 24 36 14 Z'
const PANTALON = 'M32 10 H68 L74 90 H56 L50 34 L44 90 H26 Z'
const ZAPATO = 'M12 40 Q22 48 36 38 L58 56 Q86 58 88 72 H12 Z'

const DIBUJOS: Record<Tipo, [silueta: string, detalles?: string]> = {
  camiseta: [MANGA_CORTA],
  camisa: [MANGA_LARGA, 'M36 14 L46 28 L50 21 L54 28 L64 14 M50 21 V88 M50 40 H51 M50 56 H51 M50 72 H51'],
  polo: [MANGA_CORTA, 'M36 16 L45 30 L50 23 L55 30 L64 16 M50 23 V46'],
  jersey: [MANGA_LARGA, 'M38 18 Q50 30 62 18 M30 81 H70 M13 69 L24 72 M87 69 L76 72'],
  sudadera: [MANGA_LARGA, 'M34 15 Q50 46 66 15 M46 32 V44 M54 32 V44 M38 76 L42 62 H58 L62 76 Z'],
  vaquero: [PANTALON, 'M31 17 H69 M50 10 V34 M33 26 Q41 26 42 17 M67 26 Q59 26 58 17 M27 82 H45 M55 82 H73'],
  pantalón: [PANTALON, 'M31 17 H69 M50 17 V34 M38 28 L36 88 M62 28 L64 88'],
  'pantalón corto': ['M28 24 H72 L80 72 H55 L50 48 L45 72 H20 Z', 'M27 32 H73 M50 32 V48'],
  chándal: ['M32 10 H68 L72 84 H58 L50 34 L42 84 H28 Z', 'M31 17 H69 M46 17 V27 M54 17 V27 M34 20 L31 78 M66 20 L69 78 M28 78 H43 M57 78 H72'],
  falda: ['M34 20 H66 L82 82 H18 Z', 'M33 28 H67 M42 28 L36 82 M58 28 L64 82'],
  vestido: ['M38 10 L36 26 Q32 34 38 44 L22 90 H78 L62 44 Q68 34 64 26 L62 10 L56 10 Q50 28 44 10 Z', 'M38 44 H62'],
  mono: ['M38 8 L34 26 V46 L28 92 H46 L50 58 L54 92 H72 L66 46 V26 L62 8 L56 8 Q50 24 44 8 Z', 'M34 46 H66'],
  chaqueta: [MANGA_LARGA, 'M36 14 L40 24 H60 L64 14 M50 24 V88 M36 60 L42 72 M64 60 L58 72 M30 81 H70'],
  americana: [MANGA_LARGA, 'M36 14 L34 32 L50 58 L66 32 L64 14 M50 58 V88 M34 66 H43 M57 66 H66 M53 66 H54'],
  abrigo: ['M36 8 L22 15 L12 66 L23 69 L30 40 L26 94 H74 L70 40 L77 69 L88 66 L78 15 L64 8 Q50 16 36 8 Z', 'M36 8 L38 26 L50 38 L62 26 L64 8 M50 38 V94 M44 50 H45 M44 64 H45 M33 70 H41 M59 70 H67'],
  zapatillas: [ZAPATO, 'M12 65 H87 M40 42 L34 49 M46 47 L40 54 M52 52 L46 59'],
  zapatos: ['M12 42 Q24 50 38 42 L58 57 Q86 58 88 70 H36 V75 H12 Z', 'M12 68 H88 M38 42 L34 56 L54 60 M68 58 Q64 63 66 68'],
  botas: ['M24 14 H54 V52 Q84 54 86 74 V80 H24 Z', 'M24 73 H86 M24 22 H54 M46 34 H54 M46 42 H54 M46 50 H54'],
  sandalias: ['M10 62 Q50 72 90 62 Q92 74 84 74 H16 Q8 74 10 62 Z M54 65 Q60 42 70 40 Q82 46 84 63 L76 64 Q74 52 69 51 Q64 54 62 65 Z M12 62 Q12 44 26 40 L30 47 Q21 50 20 64 Z'],
  cinturón: ['M6 42 H94 V58 H6 Z', 'M20 36 H40 V64 H20 Z M30 50 H48 M58 50 H59 M68 50 H69 M78 50 H79'],
  gorra: ['M16 60 Q16 26 48 26 Q78 26 78 58 Q94 60 94 68 Q70 62 16 64 Z', 'M48 26 Q40 40 42 61 M78 58 Q50 54 16 60'],
  gorro: ['M20 66 Q20 24 50 24 Q80 24 80 66 V82 H20 Z M44 20 A6 6 0 1 1 56 20 A6 6 0 1 1 44 20 Z', 'M20 66 H80 M35 66 V82 M50 66 V82 M65 66 V82'],
  bufanda: ['M28 16 Q50 32 72 16 L76 32 Q66 42 58 42 L64 88 H44 L42 42 Q32 40 24 32 Z', 'M42 42 H58 M43 78 H63 M49 78 V88 M54 78 V88 M59 78 V88'],
}

const PERCHA: [string, string] = ['M50 40 L90 70 H10 Z', 'M50 40 V32 Q60 30 58 22 Q54 14 45 20']

type Props = { tipo?: Tipo; color: Color; className?: string }

// Dibujo de la prenda en su color, para cuando no hay foto.
export default function Dibujo({ tipo, color, className }: Props) {
  const [silueta, detalles] = tipo ? DIBUJOS[tipo] : PERCHA
  const oscuro = ['negro', 'azul marino', 'burdeos', 'marrón', 'morado'].includes(color)
  return (
    <svg
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Dibujo: ${tipo ?? 'prenda'}, ${color}`}
      className={className}
      strokeWidth="1.5"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d={silueta} fill={TINTAS[color]} stroke="#57534e" />
      {detalles && (
        <path d={detalles} fill="none" stroke={oscuro && tipo ? '#d6d3d1' : '#57534e'} />
      )}
    </svg>
  )
}
