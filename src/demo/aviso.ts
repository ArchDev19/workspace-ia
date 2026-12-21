// Aviso de la demostración publicada como página estática.

/** Aviso discreto de que es una demostración; se puede cerrar y no vuelve a salir en esta pestaña. */
export function avisoDemo(texto: string) {
  if (sessionStorage.getItem('aviso-demo')) return
  const a = document.createElement('aside')
  a.setAttribute('role', 'note')
  a.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483647;max-width:min(26rem,calc(100vw - 24px));display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:12px;background:#0f172aeb;color:#f1f5f9;font:13px/1.45 system-ui,sans-serif;box-shadow:0 8px 24px #0005'
  const p = document.createElement('p')
  p.style.margin = '0'
  p.textContent = texto
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = '×'
  b.setAttribute('aria-label', 'Cerrar aviso')
  b.style.cssText = 'all:unset;cursor:pointer;font-size:18px;line-height:1;padding:0 4px'
  b.onclick = () => { sessionStorage.setItem('aviso-demo', '1'); a.remove() }
  a.append(p, b)
  document.body.append(a)
}
