'use client'
import { useMutation, useMutationState, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback, useEffect } from 'react'
import { hoyLocal } from '@/lib/fechas'
import { aplicar, extracto, type Documento, type Espacio, type Hallazgo, type Op, type Resumen } from '@/lib/tipos'

export async function api<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  const r = await fetch(`/api${ruta}`, { ...opciones, headers: { 'content-type': 'application/json', 'x-dia': hoyLocal(), ...opciones.headers } })
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? 'No se pudo completar. Inténtalo de nuevo')
  return r.json() as Promise<T>
}

export const useEspacio = () => useQuery({ queryKey: ['espacio'], queryFn: () => api<Espacio>('/espacio') }).data
export const useDocumento = (id: string) => useQuery({ queryKey: ['documento', id], queryFn: () => api<Documento>(`/documentos/${id}`), retry: false })
export const useBusqueda = (q: string) => useQuery({ queryKey: ['buscar', q], queryFn: ({ signal }) => api<Hallazgo[]>(`/buscar?q=${encodeURIComponent(q)}`, { signal }), enabled: q.trim().length > 1, placeholderData: (antes) => antes, staleTime: 5000 })

const releer = (qc: QueryClient) => { for (const k of ['espacio', 'documento', 'buscar']) void qc.invalidateQueries({ queryKey: [k] }) }

/** Los cambios se ven ya, salen en orden y, si no hay conexión, esperan a que vuelva. */
export function useCambio() {
  const qc = useQueryClient()
  const { mutate } = useMutation({
    mutationKey: ['cambio'], scope: { id: 'cambios' }, retry: 3,
    mutationFn: (op: Op) => api('/cambios', { method: 'POST', body: JSON.stringify(op) }),
    onMutate: async (op) => {
      await qc.cancelQueries({ queryKey: ['espacio'] })
      qc.setQueryData<Espacio>(['espacio'], (e) => e && aplicar(e, op))
      if (op.tipo !== 'documento:guardar') return
      // También crea la entrada: un documento nuevo se puede escribir antes de que el servidor lo tenga.
      await qc.cancelQueries({ queryKey: ['documento', op.id] })
      const { tipo: _, ...d } = op
      qc.setQueryData<Documento>(['documento', op.id], (antes) => ({ ...d, extracto: extracto(op.contenido), actualizado: Date.now(), resumen: antes?.contenido === op.contenido ? antes.resumen : null }))
    },
    // Solo al terminar el último: antes, la respuesta del servidor aún no trae los que faltan.
    onSettled: () => { if (qc.isMutating({ mutationKey: ['cambio'] }) === 1) releer(qc) },
  })
  return useCallback((op: Op) => mutate(op), [mutate])
}

export function useEstado() {
  const estados = useMutationState({ filters: { mutationKey: ['cambio'] }, select: (m) => ({ estado: m.state.status, pausada: m.state.isPaused, error: m.state.error?.message, cuando: m.state.submittedAt }) })
  const enviando = estados.filter((e) => e.estado === 'pending')
  const ultimo = estados.at(-1)
  return { pendientes: enviando.length, pausado: enviando.some((e) => e.pausada), error: ultimo?.estado === 'error' ? ultimo.error : undefined }
}

/** Cuando otro equipo cambia algo, el servidor avisa y se vuelve a leer. */
export function useSincronizacion(listo: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!listo) return
    const es = new EventSource('/api/cambios')
    const alDia = () => { if (!qc.isMutating({ mutationKey: ['cambio'] })) releer(qc) }
    es.onmessage = alDia
    es.onopen = alDia // lo que cambió mientras no había canal, al cargar o tras un corte, no llega como aviso
    return () => es.close()
  }, [qc, listo])
}

export function useResumir(id: string) {
  const qc = useQueryClient()
  return useMutation({ mutationFn: () => api<Resumen>(`/documentos/${id}`, { method: 'POST' }), onSuccess: (resumen) => qc.setQueryData<Documento>(['documento', id], (d) => d && { ...d, resumen }) })
}
