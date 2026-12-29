import { supabase } from './supabase.ts'

// Llama a una función de Vercel con la sesión de la persona. El error es un mensaje para mostrar.
export async function llamar<T>(
  ruta: string,
  cuerpo: object,
  general: string,
): Promise<{ datos: T; error?: undefined } | { error: string }> {
  const { data } = await supabase.auth.getSession()
  try {
    const r = await fetch(ruta, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${data.session?.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cuerpo),
    })
    const datos = (await r.json()) as T & { error?: string }
    return r.ok ? { datos } : { error: datos.error ?? general }
  } catch {
    return { error: general }
  }
}
