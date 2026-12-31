import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// La página de privacidad tiene que decir quién es el responsable y cómo escribirle.
if (process.env.VERCEL_ENV === 'production') {
  for (const nombre of ['VITE_CONTACT_NAME', 'VITE_CONTACT_EMAIL']) {
    if (!process.env[nombre]) throw new Error(`Falta la variable de entorno ${nombre}`)
  }
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Visteme',
        short_name: 'Visteme',
        description: 'Tu armario virtual',
        lang: 'es',
        display: 'standalone',
        theme_color: '#1c1917',
        background_color: '#fafaf9',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
  },
})
