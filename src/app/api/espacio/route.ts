import { cookies } from 'next/headers'
import { crearEspacio, leerEspacio } from '@/lib/servidor/espacio'
import { COOKIE, diaDe, opciones, sesion } from '@/lib/servidor/http'

/** La primera visita recibe un espacio propio, con un proyecto de ejemplo. */
export async function GET(p: Request) {
  const actual = await sesion()
  if (actual) return Response.json(leerEspacio(actual))
  const { espacio, clave } = crearEspacio(diaDe(p))
  ;(await cookies()).set(COOKIE, clave, opciones(p))
  return Response.json(leerEspacio(espacio))
}
