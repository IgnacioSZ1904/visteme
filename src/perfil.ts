import type { Resultado } from './prenda.ts'

export const AJUSTES = ['ajustada', 'normal', 'ancha'] as const
export type Ajuste = (typeof AJUSTES)[number]

// Los datos de la persona, todos opcionales. La altura, en centímetros.
export type Perfil = {
  altura?: number
  tallaArriba?: string
  tallaAbajo?: string
  tallaCalzado?: string
  ajuste?: Ajuste
}

export function validarPerfil(datos: { [campo in keyof Perfil]-?: string }): Resultado<Perfil> {
  const limpio = (texto: string) => texto.trim() || undefined
  const altura = limpio(datos.altura)
  const centimetros = Number(altura)
  if (altura && !(Number.isInteger(centimetros) && centimetros >= 100 && centimetros <= 230)) {
    return {
      ok: false,
      errores: { altura: 'Escríbela en centímetros, entre 100 y 230. Por ejemplo, 175' },
    }
  }
  return {
    ok: true,
    valor: {
      altura: altura ? centimetros : undefined,
      tallaArriba: limpio(datos.tallaArriba),
      tallaAbajo: limpio(datos.tallaAbajo),
      tallaCalzado: limpio(datos.tallaCalzado),
      ajuste: AJUSTES.find((a) => a === datos.ajuste),
    },
  }
}
