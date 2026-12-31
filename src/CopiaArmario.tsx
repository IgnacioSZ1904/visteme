import { type ChangeEvent, useState } from 'react'
import { CopiaNoValida } from './copia.ts'
import { prepararCopia, type Recuperado, recuperarCopia } from './copias.ts'
import { BOTON, ERROR } from './estilos.ts'
import { recordado, recordar } from './recordar.ts'
import { haceCuanto, hoy } from './uso.ts'

type Props = {
  usuario: string
  alRecuperarTallas: () => void
}

const SECUNDARIO =
  'w-full rounded-full border border-stone-900 px-6 py-3 text-center font-medium has-disabled:opacity-50'

export default function CopiaArmario({ usuario, alRecuperarTallas }: Props) {
  const clave = `copia-${usuario}`
  const [ultima, setUltima] = useState(() => recordado<string>(clave)[0])
  const [ocupado, setOcupado] = useState<'preparando' | 'recuperando'>()
  const [lista, setLista] = useState<Awaited<ReturnType<typeof prepararCopia>>>()
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  async function hacer(que: 'preparando' | 'recuperando', tarea: () => Promise<void>) {
    setMensaje('')
    setError('')
    setOcupado(que)
    try {
      await tarea()
    } catch (e) {
      console.error(e)
      if (e instanceof CopiaNoValida) setError('Ese archivo no es una copia de Visteme o está dañado.')
      else if (que === 'preparando') setError('No se ha podido preparar la copia. Prueba otra vez.')
      else setError('No se ha podido recuperar la copia. Prueba otra vez.')
    }
    setOcupado(undefined)
  }

  // El iPhone solo deja guardar justo después de tocar un botón, y preparar la copia tarda.
  async function guardar(archivo: File) {
    setError('')
    try {
      await entregar(archivo)
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return // Ha cerrado el menú.
      console.error(e)
      setError('No se ha podido guardar el archivo. Prueba otra vez.')
      return
    }
    recordar(clave, [hoy()])
    setUltima(hoy())
    setLista(undefined)
    setMensaje('Copia guardada')
  }

  function recuperar(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0]
    evento.target.value = '' // Para poder elegir otra vez el mismo.
    if (!archivo) return
    void hacer('recuperando', async () => {
      const resultado = await recuperarCopia(archivo)
      if (resultado.perfil) alRecuperarTallas()
      setMensaje(resumen(resultado))
      const { fallidas } = resultado
      if (fallidas > 0) {
        setError(`No se ${han(fallidas)} podido recuperar ${prendas(fallidas)}. Repítelo con la misma copia.`)
      }
    })
  }

  return (
    <section className="flex w-full max-w-sm flex-col gap-4 border-t border-stone-200 pt-6 text-left">
      <h2 className="text-xl font-semibold">Copia de tu armario</h2>
      <p className="text-stone-600">
        Guarda en un archivo tus prendas, sus fotos y tus tallas. Al recuperarlo se añade lo que
        falte, sin cambiar lo que ya tienes. Quien tenga el archivo podrá ver tu armario.
      </p>
      <p className="text-stone-600">
        {ultima
          ? `Última copia en este dispositivo: ${haceCuanto(ultima, hoy())}`
          : 'Aún no has guardado ninguna copia en este dispositivo.'}
      </p>
      {lista ? (
        <>
          <p role="status">
            Copia lista, con {prendas(lista.prendas)}.
            {lista.sinFoto > 0 && ` Fotos que no se han podido descargar: ${lista.sinFoto}.`}
          </p>
          <button type="button" onClick={() => guardar(lista.archivo)} className={BOTON}>
            Guardar archivo
          </button>
        </>
      ) : (
        <button
          type="button"
          disabled={Boolean(ocupado)}
          onClick={() => hacer('preparando', async () => setLista(await prepararCopia()))}
          className={BOTON}
        >
          {ocupado === 'preparando' ? 'Preparando…' : 'Preparar copia'}
        </button>
      )}
      <label className={`${SECUNDARIO} focus-within:outline-2`}>
        {ocupado === 'recuperando' ? 'Recuperando…' : 'Recuperar una copia'}
        <input
          type="file"
          accept=".zip,application/zip"
          disabled={Boolean(ocupado)}
          onChange={recuperar}
          className="sr-only"
        />
      </label>
      {ocupado === 'recuperando' && (
        <p role="status" className="text-stone-600">
          Puede tardar un poco. No cierres la app.
        </p>
      )}
      {mensaje && <p role="status">{mensaje}</p>}
      {error && (
        <p role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </section>
  )
}

const prendas = (n: number) => (n === 1 ? '1 prenda' : `${n} prendas`)
const han = (n: number) => (n === 1 ? 'ha' : 'han')

function resumen({ nuevas, yaEstaban, ilegibles, sinFoto, perfil }: Recuperado): string {
  return [
    `Recuperado: ${prendas(nuevas)}.`,
    yaEstaban > 0 && `Sin cambios, porque ya estaban: ${prendas(yaEstaban)}.`,
    ilegibles > 0 && `Dañadas en el archivo: ${prendas(ilegibles)}.`,
    sinFoto > 0 && `Fotos que faltan en la copia: ${sinFoto}.`,
    perfil && 'También tus tallas.',
  ]
    .filter(Boolean)
    .join(' ')
}

// En el móvil, el menú de compartir, que tiene «Guardar en Archivos». En el ordenador, se descarga.
async function entregar(archivo: File): Promise<void> {
  const datos = { files: [archivo] }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.(datos)) {
    await navigator.share(datos)
    return
  }
  const enlace = document.createElement('a')
  enlace.href = URL.createObjectURL(archivo)
  enlace.download = archivo.name
  enlace.click()
  setTimeout(() => URL.revokeObjectURL(enlace.href), 60_000)
}
