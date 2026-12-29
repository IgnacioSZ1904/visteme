const LADO = 320 // El tamaño con el que trabaja el modelo.
const ESPERA = 60_000
const MEDIA = [0.485, 0.456, 0.406]
const DESVIACION = [0.229, 0.224, 0.225]

function lienzo(ancho: number, alto: number) {
  const canvas = document.createElement('canvas')
  canvas.width = ancho
  canvas.height = alto
  const pincel = canvas.getContext('2d', { willReadFrequently: true })!
  pincel.imageSmoothingQuality = 'high'
  return { canvas, pincel }
}

// Los colores de la foto, por canales y en la escala con la que se entrenó el modelo.
export function normalizar(puntos: Uint8ClampedArray): Float32Array {
  const total = puntos.length / 4
  const foto = new Float32Array(total * 3)
  let maximo = 1
  for (let i = 0; i < puntos.length; i++) {
    if (i % 4 !== 3 && puntos[i] > maximo) maximo = puntos[i]
  }
  for (let i = 0; i < total; i++) {
    for (let c = 0; c < 3; c++) {
      foto[c * total + i] = (puntos[i * 4 + c] / maximo - MEDIA[c]) / DESVIACION[c]
    }
  }
  return foto
}

// La zona que ocupa la prenda, o undefined si no se ha encontrado ninguna.
export function encuadrar(puntos: Uint8ClampedArray, ancho: number) {
  const alto = puntos.length / 4 / ancho
  let [izquierda, arriba, derecha, abajo, visibles] = [ancho, alto, -1, -1, 0]
  for (let i = 0; i < ancho * alto; i++) {
    if (puntos[i * 4 + 3] < 128) continue
    const x = i % ancho
    const y = Math.floor(i / ancho)
    izquierda = Math.min(izquierda, x)
    derecha = Math.max(derecha, x)
    arriba = Math.min(arriba, y)
    abajo = Math.max(abajo, y)
    visibles++
  }
  if (visibles < ancho * alto * 0.02) return undefined
  return { x: izquierda, y: arriba, ancho: derecha - izquierda + 1, alto: abajo - arriba + 1 }
}

// En un proceso aparte que se cierra al acabar: no congela la pantalla y libera la memoria.
function buscarPrenda(foto: Float32Array): Promise<Float32Array> {
  const worker = new Worker(new URL('./recorte.worker.ts', import.meta.url), { type: 'module' })
  return new Promise<Float32Array>((resolver, rechazar) => {
    const reloj = setTimeout(() => rechazar(new Error('El recorte tarda demasiado')), ESPERA)
    const fallar = (mensaje: string) => {
      clearTimeout(reloj)
      rechazar(new Error(mensaje))
    }
    worker.onerror = (e) => fallar(e.message || 'No se ha podido cargar el recorte')
    worker.onmessage = ({ data }: MessageEvent<{ mascara?: Float32Array; error?: string }>) => {
      if (!data.mascara) return fallar(data.error ?? 'Sin resultado')
      clearTimeout(reloj)
      resolver(data.mascara)
    }
    worker.postMessage({ foto, lado: LADO }, [foto.buffer])
  }).finally(() => worker.terminate())
}

// Quita el fondo de una foto en el propio dispositivo.
export async function recortar(original: Blob): Promise<Blob> {
  const foto = await createImageBitmap(original)
  const { width, height } = foto

  const pequena = lienzo(LADO, LADO)
  pequena.pincel.drawImage(foto, 0, 0, LADO, LADO)
  const puntos = pequena.pincel.getImageData(0, 0, LADO, LADO)
  const mascara = await buscarPrenda(normalizar(puntos.data))

  let [minimo, maximo] = [Infinity, -Infinity]
  for (const v of mascara) {
    minimo = Math.min(minimo, v)
    maximo = Math.max(maximo, v)
  }
  mascara.forEach((v, i) => {
    puntos.data[i * 4 + 3] = ((v - minimo) / (maximo - minimo || 1)) * 255
  })
  pequena.pincel.putImageData(puntos, 0, 0)

  const grande = lienzo(width, height)
  grande.pincel.drawImage(foto, 0, 0)
  grande.pincel.globalCompositeOperation = 'destination-in'
  grande.pincel.drawImage(pequena.canvas, 0, 0, width, height)
  foto.close()

  const zona = encuadrar(grande.pincel.getImageData(0, 0, width, height).data, width)
  if (!zona) throw new Error('No se ha encontrado la prenda')
  const final = lienzo(zona.ancho, zona.alto)
  final.pincel.drawImage(grande.canvas, -zona.x, -zona.y)
  return new Promise((resolver, rechazar) =>
    final.canvas.toBlob((b) => (b ? resolver(b) : rechazar(new Error('Sin imagen'))), 'image/png'),
  )
}
