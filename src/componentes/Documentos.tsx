'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import type { Ficha } from '@/lib/tipos'
import { useCambio } from './datos'

export function Documentos({ lista, proyectoId = null }: { lista: Ficha[]; proyectoId?: string | null }) {
  const cambiar = useCambio(), router = useRouter(), archivo = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string>()
  const crear = (clase: Ficha['clase'], titulo = '', contenido = '') => {
    const id = crypto.randomUUID()
    cambiar({ tipo: 'documento:guardar', id, clase, proyectoId, titulo, contenido })
    router.push(`/d/${id}${contenido ? '' : '?editar=1'}`)
  }
  const subir = async (f?: File) => {
    if (!f) return
    if (f.size > 190_000) return setError('El archivo es muy grande. El límite son 190 KB de texto')
    const texto = (await f.text()).replace(/\r\n?/g, '\n')
    if (texto.includes('\0')) return setError('Solo se pueden subir archivos de texto (.txt o .md)')
    crear('documento', f.name.replace(/\.\w+$/, ''), texto)
  }
  const docs = lista.filter((d) => d.clase === 'documento'), notas = lista.filter((d) => d.clase === 'nota')
  return (
    <>
      <div className="flex flex-wrap items-center gap-1"><h2 className="mr-auto text-lg font-bold">Documentos y notas</h2>
        <button className="boton-claro" onClick={() => crear('nota')}>Nueva nota</button><button className="boton-claro" onClick={() => crear('documento')}>Nuevo documento</button><button className="boton-claro" onClick={() => archivo.current?.click()}>Subir texto</button>
        <input ref={archivo} type="file" accept=".txt,.md,text/plain,text/markdown" hidden onChange={(e) => { void subir(e.target.files?.[0]); e.target.value = '' }} /></div>
      {error && <p role="alert" className="font-semibold text-rojo">{error}</p>}
      <ul className="mt-2 grid gap-3 sm:grid-cols-2">
        {docs.map((d) => <li key={d.id} className="sm:col-span-2"><Link href={`/d/${d.id}`} className="hoja block hover:shadow-[0_3px_0_#a9bcc4]"><span className="font-lectura text-lg font-semibold">{d.titulo || 'Sin título'}</span><span className="mt-1 line-clamp-2 block font-lectura text-gris">{d.extracto}</span></Link></li>)}
        {notas.map((d) => <li key={d.id}><Link href={`/d/${d.id}`} className="block h-full rounded-sm bg-marcador-suave p-4 hover:bg-[#ffdcb6]"><span className="font-semibold">{d.titulo || 'Nota sin título'}</span><span className="mt-1 line-clamp-4 block">{d.extracto}</span></Link></li>)}
      </ul>
    </>
  )
}
