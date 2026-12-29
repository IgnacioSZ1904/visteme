import * as ort from 'onnxruntime-web/wasm'
import wasm from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url'
import modelo from './modelo/u2netp.onnx?url'

ort.env.wasm.wasmPaths = { wasm }
ort.env.wasm.numThreads = 1

// Recibe la foto como números y devuelve cuánto hay de prenda en cada punto.
self.onmessage = async ({ data }: MessageEvent<{ foto: Float32Array; lado: number }>) => {
  try {
    const sesion = await ort.InferenceSession.create(modelo)
    const entrada = new ort.Tensor('float32', data.foto, [1, 3, data.lado, data.lado])
    const salida = await sesion.run({ [sesion.inputNames[0]]: entrada })
    self.postMessage({ mascara: salida[sesion.outputNames[0]].data })
  } catch (error) {
    self.postMessage({ error: String(error) })
  }
}
