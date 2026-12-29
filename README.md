# Visteme

Armario virtual para iPhone (PWA) que propone outfits con tu ropa.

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

## Análisis de fotos

`api/analizar.ts` es una función de Vercel que envía la foto a Groq. Necesita `GROQ_API_KEY` y `SUPABASE_SECRET_KEY` en las variables de entorno de Vercel. No funciona con `npm run dev`: ahí la prenda se guarda y queda pendiente de analizar.
