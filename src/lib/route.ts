import { parsePickKey, pickKey } from './picks'

export type Route =
  | { view: 'malls' }
  | { view: 'food'; mallId: string }
  | { view: 'wheel'; shared?: SharedPicks }

/** Picks carried in a shared wheel link. They can come from several malls. */
export interface SharedPicks {
  /** `pickKey` strings for places in our data. */
  keys: string[]
  /** Places the sender added by hand. */
  custom: { mallId: string; name: string }[]
}

/**
 * Hash routes:
 *   #/                                  mall list
 *   #/m/<mall>                          food list for a mall
 *   #/wheel?p=<mall>:<id>&c=<mall>:<name>  the wheel, optionally with shared picks
 *
 * Links from before multi-mall wheels, `#/m/<mall>/wheel?p=<id>&c=<name>`,
 * still open: their picks get that mall's id in front.
 */
export function parseRoute(hash: string): Route {
  const raw = hash.replace(/^#/, '')
  const [path, query = ''] = raw.split('?', 2)
  const parts = path.split('/').filter(Boolean).map(safeDecode)
  const params = new URLSearchParams(query)

  if (parts[0] === 'wheel') {
    const keys = params.getAll('p').filter((k) => parsePickKey(k))
    const custom = params.getAll('c').flatMap((c) => {
      const p = parsePickKey(c.trim())
      const name = p?.outletId.trim()
      return p && name ? [{ mallId: p.mallId, name }] : []
    })
    return withShared(keys, custom)
  }

  if (parts[0] !== 'm' || !parts[1]) return { view: 'malls' }
  const mallId = parts[1]
  if (parts[2] !== 'wheel') return { view: 'food', mallId }
  const keys = params
    .getAll('p')
    .filter(Boolean)
    .map((id) => pickKey(mallId, id))
  const custom = params
    .getAll('c')
    .map((c) => c.trim())
    .filter(Boolean)
    .map((name) => ({ mallId, name }))
  return withShared(keys, custom)
}

function withShared(keys: string[], custom: SharedPicks['custom']): Route {
  return keys.length || custom.length ? { view: 'wheel', shared: { keys, custom } } : { view: 'wheel' }
}

export function routeToHash(route: Route): string {
  if (route.view === 'malls') return '#/'
  if (route.view === 'food') return `#/m/${encodeURIComponent(route.mallId)}`
  if (!route.shared) return '#/wheel'
  const params = new URLSearchParams()
  route.shared.keys.forEach((k) => params.append('p', k))
  route.shared.custom.forEach((c) => params.append('c', pickKey(c.mallId, c.name)))
  return `#/wheel?${params}`
}

function safeDecode(part: string): string {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}
