import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from 'react'
import { aHash, ir } from '../rutas.ts'

type Props = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> & { href: string; scroll?: boolean; prefetch?: boolean; replace?: boolean; children?: ReactNode }
export default function Link({ href, scroll = true, prefetch: _p, replace = false, onClick, ...resto }: Props) {
  const alHacerClic = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !href.startsWith('/')) return
    e.preventDefault()
    ir(href, { reemplazar: replace, scroll })
  }
  return <a href={aHash(href)} onClick={alHacerClic} {...resto} />
}
