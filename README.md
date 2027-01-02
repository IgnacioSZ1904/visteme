# Visteme

Armario virtual para iPhone (PWA) que propone conjuntos con tu ropa.

Hecho con React, TypeScript, Vite, Tailwind, Supabase y Vitest.

## Desarrollo

Requiere Node 24.15 o superior.

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Rellena `.env.local` con la URL y la clave publicable de tu proyecto de Supabase.

| Comando | Qué hace |
| --- | --- |
| `npm test` | Ejecuta los tests |
| `npm run lint` | Revisa el código |
| `npm run build` | Comprueba los tipos y compila |
| `npm run preview` | Sirve la versión compilada |

## Base de datos

Las tablas y los permisos están en `supabase/migrations`. Para aplicarlos a tu proyecto:

```powershell
npx supabase@3 login
npx supabase@3 link
npx supabase@3 db push --remote
```

## Funciones de Vercel

| Función | Qué hace | Variables de entorno |
| --- | --- | --- |
| `api/fotos.ts` | Busca fotos de la prenda con Tavily. La app guarda solo el enlace | `TAVILY_API_KEY` |
| `api/borrar-cuenta.ts` | Borra la cuenta y todo lo suyo | `SUPABASE_SECRET_KEY` |
| `api/analizar.ts` | Propone tipo, temporadas y estilos con Groq | `GROQ_API_KEY`, `SUPABASE_SECRET_KEY` |

`VITE_CONTACT_NAME` y `VITE_CONTACT_EMAIL` salen en la página de privacidad y son obligatorias para
publicar.

No funcionan con `npm run dev`: ahí la prenda se guarda sin foto y con los datos pendientes.
