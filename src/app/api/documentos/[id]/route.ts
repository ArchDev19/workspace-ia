import { conClaude, guardarResumen, leerDocumento } from '@/lib/servidor/espacio'
import { resumirClaude } from '@/lib/servidor/claude'
import { conEspacio, error } from '@/lib/servidor/http'
import { resumirLocal } from '@/lib/texto'

export const GET = conEspacio((espacio, _, id) => {
  const d = leerDocumento(espacio, id)
  return d ? Response.json(d) : error(404, 'Ese documento ya no existe')
})

/** Resume. El resultado se guarda y se borra solo cuando el documento cambia. */
export const POST = conEspacio(async (espacio, _, id) => {
  const d = leerDocumento(espacio, id)
  if (!d) return error(404, 'Ese documento ya no existe')
  if (d.resumen) return Response.json(d.resumen)
  let frases = null, conIA = conClaude()
  if (conIA) frases = await resumirClaude(d).catch((e: Error) => { console.error('Resumen con Claude:', e.message); return null })
  if (!frases?.length) { conIA = false; frases = resumirLocal(d.contenido) }
  if (!frases.length) return error(422, 'El texto es muy corto para resumirlo')
  const resumen = { frases, conIA }
  guardarResumen(espacio, d, resumen)
  return Response.json(resumen)
})
