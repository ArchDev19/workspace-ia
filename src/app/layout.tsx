import '@fontsource-variable/hanken-grotesk'
import '@fontsource-variable/literata'
import './globals.css'
import type { Metadata } from 'next'
import { Marco } from '@/componentes/Marco'
import { leerEspacio } from '@/lib/servidor/espacio'
import { sesion } from '@/lib/servidor/http'

export const metadata: Metadata = { title: { default: 'Subrayado', template: '%s, Subrayado' }, description: 'Tareas, notas y documentos con un asistente que muestra de dónde saca cada respuesta.' }

export default async function Layout({ children }: { children: React.ReactNode }) {
  const espacio = await sesion()
  return <html lang="es"><body><Marco inicial={espacio ? leerEspacio(espacio) : undefined}>{children}</Marco></body></html>
}
