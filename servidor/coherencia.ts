import type { Analisis, Estilo, Temporada, Tipo } from '../src/prenda.js'
import { TEMPORADAS } from '../src/prenda.js'

// Lo que el LLM no puede proponer para cada tipo. La persona sí puede marcarlo al revisar.
const NUNCA: Partial<Record<Tipo, (Temporada | Estilo)[]>> = {
  camisa: ['deporte'],
  jersey: ['verano', 'deporte'],
  sudadera: ['verano', 'elegante'],
  vaquero: ['deporte'],
  'pantalón corto': ['otoño', 'invierno', 'elegante'],
  chándal: ['elegante', 'fiesta'],
  vestido: ['deporte'],
  mono: ['deporte'],
  chaqueta: ['verano'],
  americana: ['deporte'],
  abrigo: ['verano', 'deporte'],
  zapatos: ['deporte'],
  botas: ['verano'],
  sandalias: ['otoño', 'invierno', 'deporte'],
  cinturón: ['deporte'],
  gorra: ['elegante', 'fiesta'],
  gorro: ['verano', 'elegante', 'fiesta'],
  bufanda: ['verano', 'deporte'],
  blusa: ['deporte'],
  top: ['invierno'],
  'camiseta de tirantes': ['otoño', 'invierno', 'elegante'],
  body: ['deporte'],
  'pantalón de vestir': ['deporte'],
  leggings: ['elegante', 'fiesta'],
  cazadora: ['verano', 'deporte'],
  plumífero: ['verano', 'elegante', 'fiesta'],
  parka: ['verano', 'deporte', 'elegante', 'fiesta'],
  gabardina: ['verano', 'deporte'],
  cortavientos: ['elegante', 'fiesta'],
  cárdigan: ['verano', 'deporte'],
  chaleco: ['verano'],
  mocasines: ['deporte'],
  botines: ['verano', 'deporte'],
  tacones: ['deporte'],
  bailarinas: ['deporte'],
  chanclas: ['otoño', 'invierno', 'elegante', 'deporte', 'fiesta'],
  pañuelo: ['deporte'],
  guantes: ['verano'],
  sombrero: ['deporte'],
  corbata: ['deporte'],
  bolso: ['deporte'],
  mochila: ['elegante', 'fiesta'],
  medias: ['verano', 'deporte'],
}

export function quitarIncoherencias({ tipo, temporadas, estilos }: Analisis): Analisis {
  const vale = (valor: Temporada | Estilo) => !NUNCA[tipo]?.includes(valor)
  const temporadasValidas = temporadas.filter(vale)
  const estilosValidos = estilos.filter(vale)
  return {
    tipo,
    // Si no queda nada, lo más prudente para ese tipo.
    temporadas: temporadasValidas.length > 0 ? temporadasValidas : TEMPORADAS.filter(vale),
    estilos: estilosValidos.length > 0 ? estilosValidos : ['casual'],
  }
}
