import { buscar } from '@/lib/servidor/espacio'
import { conEspacio, diaDe } from '@/lib/servidor/http'

export const GET = conEspacio((espacio, p) => Response.json(buscar(espacio, (new URL(p.url).searchParams.get('q') ?? '').slice(0, 300), diaDe(p))))
