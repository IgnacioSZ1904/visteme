import type { ReactNode } from 'react'

const NOMBRE = import.meta.env.VITE_CONTACT_NAME as string | undefined
const CORREO = import.meta.env.VITE_CONTACT_EMAIL as string | undefined

const SERVICIOS = [
  ['Google', 'el inicio de sesión', 'https://policies.google.com/privacy'],
  ['Supabase', 'la base de datos y las fotos guardadas', 'https://supabase.com/privacy'],
  ['Vercel', 'el servidor de la app', 'https://vercel.com/legal/privacy-policy'],
  [
    'Groq',
    'la IA. Recibe los datos de tus prendas, cómo te quedan, cuándo te las pusiste, tu altura y cómo te gusta la ropa. Nunca tu nombre ni tu correo',
    'https://groq.com/privacy',
  ],
  [
    'Tavily',
    'el buscador de fotos y tiendas. Recibe la descripción de la prenda que se busca',
    'https://www.tavily.com/privacy',
  ],
] as const

// Pública, para poder leerla antes de entrar. Si la app guarda o envía algo nuevo, va aquí.
export default function Privacidad() {
  return (
    <main className="mx-auto flex max-w-prose flex-col gap-6 bg-stone-50 p-6 pb-16 text-stone-900">
      <a href="/" className="text-stone-600 underline">
        Volver a Vísteme
      </a>
      <h1 className="text-3xl font-semibold">Privacidad y cookies</h1>
      <p className="text-sm text-stone-600">Última actualización: 2 de enero de 2027</p>

      <section className="flex flex-col gap-2 rounded-2xl bg-white p-4 shadow-sm">
        <h2 className="text-xl font-semibold">En resumen</h2>
        <Lista>
          <li>Guardamos tu cuenta, tu ropa y tus tallas para recomendarte qué ponerte.</li>
          <li>No vendemos tus datos, no hay publicidad y no te seguimos por internet.</li>
          <li>La IA recibe los datos de tu ropa, sin tu nombre ni tu correo.</li>
          <li>Puedes llevarte una copia o eliminarlo todo cuando quieras, desde «Perfil».</li>
        </Lista>
      </section>

      <Apartado titulo="Quién es el responsable">
        <p>
          {NOMBRE ?? 'La persona que desarrolla Vísteme'}
          {CORREO && (
            <>
              . Para cualquier duda o para ejercer tus derechos, escribe a{' '}
              <a href={`mailto:${CORREO}`} className="wrap-anywhere underline">
                {CORREO}
              </a>
            </>
          )}
          .
        </p>
      </Apartado>

      <Apartado titulo="Qué guardamos">
        <Lista>
          <li>
            <b>Tu cuenta de Google:</b> nombre, correo y enlace a tu foto. No vemos tu contraseña.
          </li>
          <li>
            <b>Tu armario:</b> los datos de cada prenda, su foto, cómo te queda, tus notas y los días
            que la llevas.
          </li>
          <li>
            <b>Tus tallas,</b> tu altura y cómo te gusta la ropa, si las rellenas.
          </li>
          <li>
            <b>Cuánta IA gastas,</b> para repartir el cupo gratuito.
          </li>
        </Lista>
        <p>
          Solo la cuenta de Google es obligatoria, porque sin ella no se puede guardar tu armario. En
          las notas y descripciones, no escribas datos personales tuyos ni de otras personas.
        </p>
      </Apartado>

      <Apartado titulo="Para qué y con qué base legal">
        <Lista>
          <li>
            <b>Darte el servicio que pides:</b> guardar tu armario y recomendarte ropa.
          </li>
          <li>
            <b>Interés legítimo:</b> que la app funcione, sea segura y el cupo de IA llegue para
            todos.
          </li>
        </Lista>
        <p>
          Las recomendaciones las elige una IA de forma automática. Son solo orientativas y no tienen
          ningún efecto legal.
        </p>
      </Apartado>

      <Apartado titulo="Quién recibe datos">
        <p>Estas empresas nos dan el servicio y solo reciben lo que necesitan:</p>
        <Lista>
          {SERVICIOS.map(([nombre, para, politica]) => (
            <li key={nombre}>
              <b>{nombre}:</b> {para}.{' '}
              <a href={politica} target="_blank" rel="noreferrer" className="underline">
                Su política
              </a>
            </li>
          ))}
        </Lista>
        <p>
          Algunas están en Estados Unidos o pueden tratar allí los datos, con las garantías que
          explican en sus políticas.
        </p>
        <p>
          Algunas fotos se cargan directamente desde la web de la tienda, que puede ver tu dirección
          IP, igual que si la visitaras.
        </p>
        <p>
          Otras personas que usan Vísteme no pueden ver tu armario. El responsable puede acceder a la
          base de datos para mantener la app.
        </p>
      </Apartado>

      <Apartado titulo="Cuánto tiempo">
        <Lista>
          <li>
            Tus datos, hasta que los borres. Al eliminar la cuenta desaparecen en el momento, y del
            gasto de IA queda solo la cifra, sin saber de quién era.
          </li>
          <li>
            Groq no conserva lo que recibe, salvo registros de hasta 30 días para investigar fallos o
            abusos.
          </li>
          <li>
            Los demás servicios pueden guardar un tiempo registros técnicos, según sus políticas.
          </li>
        </Lista>
      </Apartado>

      <Apartado titulo="Tus derechos">
        <p>
          Puedes acceder a tus datos, corregirlos, borrarlos, llevártelos, limitar su uso u oponerte.
          Casi todo se hace desde la app: edita tus prendas en «Armario», y en «Perfil» guarda una
          copia o elimina tu cuenta. Para lo demás, escríbenos.
        </p>
        <p>
          Si crees que no los hemos respetado, puedes reclamar ante la{' '}
          <a href="https://www.aepd.es" target="_blank" rel="noreferrer" className="underline">
            Agencia Española de Protección de Datos
          </a>
          .
        </p>
      </Apartado>

      <Apartado titulo="Edad mínima">
        <p>Hay que tener 14 años o más para usar Vísteme.</p>
      </Apartado>

      <Apartado titulo="Cookies">
        <p>
          Vísteme no usa cookies de publicidad ni de medición, y por eso no te pedimos que las
          aceptes. En tu dispositivo se guarda solo lo necesario para que funcione:
        </p>
        <Lista>
          <li>
            <b>Tu sesión,</b> para no tener que entrar cada vez. Hasta que pulses «Salir».
          </li>
          <li>
            <b>Los últimos conjuntos y recomendaciones,</b> para no volver a pedirlos, y{' '}
            <b>la fecha de tu última copia</b> y <b>si ya has visto la guía.</b> Hasta que elimines la cuenta o los datos del navegador.
          </li>
          <li>
            <b>La propia app,</b> para que abra más rápido.
          </li>
        </Lista>
        <p>Google puede usar sus propias cookies en la página donde inicias sesión.</p>
      </Apartado>

      <Apartado titulo="Cambios">
        <p>Si cambiamos algo, lo publicaremos aquí con su fecha.</p>
      </Apartado>
    </main>
  )
}

function Lista({ children }: { children: ReactNode }) {
  return <ul className="flex list-disc flex-col gap-2 pl-5">{children}</ul>
}

function Apartado({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-xl font-semibold">{titulo}</h2>
      {children}
    </section>
  )
}
