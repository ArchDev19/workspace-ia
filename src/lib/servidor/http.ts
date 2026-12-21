import { cookies } from 'next/headers'
import { hoyLocal } from '@/lib/fechas'
import { espacioDe } from './espacio'

export const COOKIE = 'espacio'
export const opciones = (p: Request) => ({ httpOnly: true, sameSite: 'lax', path: '/', maxAge: 31_536_000, secure: p.headers.get('x-forwarded-proto') === 'https' || p.url.startsWith('https:') }) as const
export const error = (estado: number, mensaje: string) => Response.json({ error: mensaje }, { status: estado })
export const sesion = async () => espacioDe((await cookies()).get(COOKIE)?.value)
/** El navegador dice qué día es para quien lo usa; se acepta si está a un día del servidor. */
export function diaDe(p: Request): string {
  const dicho = p.headers.get('x-dia') ?? '', aqui = hoyLocal()
  return /^\d{4}-\d\d-\d\d$/.test(dicho) && Math.abs(Date.parse(dicho) - Date.parse(aqui)) <= 864e5 ? dicho : aqui
}
/** Envuelve una ruta: exige sesión y rechaza peticiones lanzadas desde otro sitio. */
export const conEspacio = (f: (espacio: string, p: Request, id: string) => Response | Promise<Response>) => async (p: Request, c?: { params: Promise<{ id?: string }> }) => {
  if (p.method !== 'GET' && !['same-origin', 'none', null].includes(p.headers.get('sec-fetch-site'))) return error(403, 'Petición no permitida')
  const espacio = await sesion()
  return espacio ? f(espacio, p, (await c?.params)?.id ?? '') : error(401, 'Abre de nuevo la página')
}
