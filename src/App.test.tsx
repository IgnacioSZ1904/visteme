import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import App from './App.tsx'

test('muestra el armario vacío al empezar', () => {
  render(<App />)

  expect(screen.getByRole('heading', { name: 'Visteme' })).toBeInTheDocument()
  expect(screen.getByText('Tu armario está vacío.')).toBeInTheDocument()
})
