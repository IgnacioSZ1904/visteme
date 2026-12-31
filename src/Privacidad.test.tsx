import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
})

test('dice quién es el responsable, quién recibe datos y cómo reclamar', async () => {
  vi.stubEnv('VITE_CONTACT_NAME', 'Ana García')
  vi.stubEnv('VITE_CONTACT_EMAIL', 'ana@example.com')
  const { default: Privacidad } = await import('./Privacidad.tsx')
  render(<Privacidad />)

  expect(screen.getByText(/Ana García/)).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'ana@example.com' })).toHaveAttribute(
    'href',
    'mailto:ana@example.com',
  )
  for (const servicio of ['Google', 'Supabase', 'Vercel', 'Groq', 'Tavily']) {
    expect(screen.getByText(`${servicio}:`)).toBeInTheDocument()
  }
  expect(screen.getByRole('link', { name: /Agencia Española/ })).toBeInTheDocument()
  expect(screen.getByRole('heading', { name: 'Cookies' })).toBeInTheDocument()
})
