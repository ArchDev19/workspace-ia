import { cookies } from 'next/headers'
import { crearCodigo, usarCodigo } from '@/lib/servidor/espacio'
import { conEspacio, COOKIE, error, opciones } from '@/lib/servidor/http'

export const POST = conEspacio((espacio) => Response.json({ codigo: crearCodigo(espacio) }))

export const PUT = conEspacio(async (_, p) => {
  const { codigo } = (await p.json().catch(() => ({}))) as { codigo?: unknown }
  const clave = typeof codigo === 'string' ? usarCodigo(codigo) : undefined
  if (!clave) return error(404, 'Ese código no existe o ya venció. Pide uno nuevo en el otro equipo')
  ;(await cookies()).set(COOKIE, clave, opciones(p))
  return Response.json({ ok: true })
})
