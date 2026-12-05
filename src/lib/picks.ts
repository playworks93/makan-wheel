import type { Mall, Outlet } from './types'

/** More slices than this and the labels get too small to read. Counts across all malls. */
export const MAX_PICKS = 16

/**
 * One wheel can hold places from several malls, so a pick names both:
 * "<mallId>:<outletId>", for example "jem:pastamania". Neither id can hold a
 * colon (both are slugs), so the first colon splits them.
 */
export function pickKey(mallId: string, outletId: string): string {
  return `${mallId}:${outletId}`
}

export function parsePickKey(key: string): { mallId: string; outletId: string } | null {
  const at = key.indexOf(':')
  if (at <= 0 || at === key.length - 1) return null
  return { mallId: key.slice(0, at), outletId: key.slice(at + 1) }
}

/** Picks for one mall, as outlet ids. */
export function idsForMall(keys: string[], mallId: string): string[] {
  return keys.flatMap((k) => {
    const p = parsePickKey(k)
    return p && p.mallId === mallId ? [p.outletId] : []
  })
}

/** How many picks each mall has. */
export function countByMall(keys: string[]): Record<string, number> {
  const counts: Record<string, number> = {}
  for (const k of keys) {
    const p = parsePickKey(k)
    if (p) counts[p.mallId] = (counts[p.mallId] ?? 0) + 1
  }
  return counts
}

/**
 * Reads saved picks. Saves before multi-mall wheels kept one list per mall
 * (`{ jem: ['kfc'] }`); those turn into keys so nobody loses their shortlist.
 * Anything else is dropped.
 */
export function migratePicks(saved: unknown): string[] {
  const keys: string[] = []
  if (Array.isArray(saved)) {
    for (const k of saved) if (typeof k === 'string' && parsePickKey(k)) keys.push(k)
  } else if (typeof saved === 'object' && saved !== null) {
    for (const [mallId, ids] of Object.entries(saved)) {
      if (!Array.isArray(ids) || mallId.includes(':')) continue
      for (const id of ids) if (typeof id === 'string' && id && !id.includes(':')) keys.push(pickKey(mallId, id))
    }
  }
  return [...new Set(keys)]
}

/** A place on the wheel, with the mall it is in. */
export interface WheelEntry {
  key: string
  mall: Mall
  outlet: Outlet
}

/**
 * Looks up each key in the bundled malls and the places the user added. Keys
 * that no longer match anything (a shop that closed, a mall we dropped) are
 * skipped, so old saves never break the wheel.
 */
export function resolvePicks(
  keys: string[],
  mallsById: Record<string, Mall | undefined>,
  custom: Record<string, Outlet[]>,
): WheelEntry[] {
  return keys.flatMap((key) => {
    const p = parsePickKey(key)
    // Ids come from URLs and storage: only own keys count, never inherited ones like "constructor".
    const mall = p && Object.hasOwn(mallsById, p.mallId) ? mallsById[p.mallId] : undefined
    if (!p || !mall) return []
    const added = Object.hasOwn(custom, mall.id) && Array.isArray(custom[mall.id]) ? custom[mall.id] : []
    const outlet = mall.outlets.find((o) => o.id === p.outletId) ?? added.find((o) => o.id === p.outletId)
    return outlet ? [{ key, mall, outlet }] : []
  })
}

/** Mall names in the order they first appear on the wheel. */
export function mallNames(entries: WheelEntry[]): string[] {
  return [...new Set(entries.map((e) => e.mall.name))]
}

/**
 * Cleans up saved picks: drops keys for shops that closed or were renamed,
 * then keeps the first `MAX_PICKS`. Dead keys go first so they never take a
 * slot from a real place. `trimmed` counts the real places left off, which only
 * happens with old per-mall saves.
 */
export function tidyPicks(
  keys: string[],
  mallsById: Record<string, Mall | undefined>,
  custom: Record<string, Outlet[]>,
): { picks: string[]; trimmed: number } {
  const live = resolvePicks(keys, mallsById, custom).map((e) => e.key)
  return { picks: live.slice(0, MAX_PICKS), trimmed: Math.max(0, live.length - MAX_PICKS) }
}
