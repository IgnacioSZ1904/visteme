// Lo último que se ha pedido se queda en el móvil, para no gastar otra petición al volver.
export function recordar(clave: string, valor: object) {
  try {
    localStorage.setItem(clave, JSON.stringify(valor))
  } catch (error) {
    console.error(error) // Sin espacio o en modo privado: solo se pierde al cerrar.
  }
}

export function recordado<T>(clave: string): T[] {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? '[]') as T[]
  } catch {
    return []
  }
}

// Todas las claves acaban con el id de la persona.
export function olvidar(usuario: string) {
  for (const clave of Object.keys(localStorage)) {
    if (clave.endsWith(`-${usuario}`)) localStorage.removeItem(clave)
  }
}
