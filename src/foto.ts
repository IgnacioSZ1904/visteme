const LADO_MAXIMO = 1200
const CALIDAD = 0.8

export function medidas(ancho: number, alto: number): { ancho: number; alto: number } {
  const escala = Math.min(1, LADO_MAXIMO / Math.max(ancho, alto))
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) }
}

export async function reducirFoto(archivo: Blob): Promise<Blob> {
  const imagen = await createImageBitmap(archivo)
  const { ancho, alto } = medidas(imagen.width, imagen.height)
  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const contexto = lienzo.getContext('2d')!
  // El JPEG no tiene transparencia: sin esto, un PNG recortado saldría con fondo negro.
  contexto.fillStyle = 'white'
  contexto.fillRect(0, 0, ancho, alto)
  contexto.drawImage(imagen, 0, 0, ancho, alto)
  imagen.close()
  return new Promise((resolver, rechazar) => {
    lienzo.toBlob(
      (foto) => (foto ? resolver(foto) : rechazar(new Error('No se ha podido crear el JPEG'))),
      'image/jpeg',
      CALIDAD,
    )
  })
}
