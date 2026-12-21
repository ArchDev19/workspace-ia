/** Demostración estática (npm run build:demo): la misma aplicación Next.js, servida como página sin servidor. */
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const aqui = (f: string) => fileURLToPath(new URL(f, import.meta.url))
const sustitutos = [
  ['next/link', 'next/link.tsx'], ['next/navigation', 'next/navigation.ts'], ['next/headers', 'next/headers.ts'], ['next/cache', 'next/cache.ts'],
  ['next', 'next/index.ts'], ['node:sqlite', '../src/demo/sqlite.ts'], ['node:fs', '../src/demo/nodo.ts'], ['node:path', '../src/demo/nodo.ts'],
  ['node:crypto', '../src/demo/cripto.ts'], ['node:events', '../src/demo/eventos.ts'],
].map(([de, a]) => ({ find: new RegExp(`^${de}$`), replacement: aqui(a!) }))

export default defineConfig({
  root: aqui('.'),
  base: process.env.BASE ?? '/',
  plugins: [react()],
  resolve: { alias: [...sustitutos, { find: /^@\//, replacement: `${aqui('../src')}/` }] },
  define: { 'process.env': JSON.stringify({ BASE: ':memory:' }) },
  css: { postcss: aqui('..') },
  build: { target: 'es2022', outDir: process.env.SALIDA ?? aqui('../salida-demo'), emptyOutDir: true },
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  server: { port: 4199 },
})
