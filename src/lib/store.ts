import { useSyncExternalStore } from 'react'
import { slugify } from './data'
import { MALLS_BY_ID } from '../data/malls'
import { MAX_PICKS, pickKey, tidyPicks } from './picks'
import { loadSaved, save, type Saved } from './storage'
import type { Outlet } from './types'

export { MAX_PICKS }

export interface StoreState extends Saved {
  /** True when the last save failed, so picks will not survive a reload. */
  saveFailed: boolean
  /** Picks from an old save that did not fit on the wheel. Shown once, in the footer. */
  trimmed: number
}

function init(): StoreState {
  const loaded = loadSaved()
  const { picks, trimmed } = tidyPicks(loaded.picks, MALLS_BY_ID, loaded.custom)
  const saved = { picks, custom: loaded.custom }
  // Write the tidy list back now, so dropped picks go once instead of on every reload.
  const changed = picks.length !== loaded.picks.length
  const saveFailed = changed && !save(saved)
  return { ...saved, saveFailed, trimmed }
}

let state: StoreState = init()
const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function update(change: (s: Saved) => Saved) {
  const next = change(state)
  const ok = save({ picks: next.picks, custom: next.custom })
  state = { picks: next.picks, custom: next.custom, saveFailed: !ok, trimmed: state.trimmed }
  listeners.forEach((l) => l())
}

export function useStore(): StoreState {
  return useSyncExternalStore(subscribe, () => state)
}

/** Replaces the whole wheel. Keys are `pickKey` strings and can mix malls. */
export function setPicks(keys: string[]) {
  const unique = [...new Set(keys)].slice(0, MAX_PICKS)
  update((s) => ({ ...s, picks: unique }))
}

export function togglePick(key: string) {
  const current = state.picks
  if (current.includes(key)) setPicks(current.filter((x) => x !== key))
  else if (current.length < MAX_PICKS) setPicks([...current, key])
}

/** Adds keys after the ones already on the wheel, up to `MAX_PICKS`. */
export function addPicks(keys: string[]) {
  setPicks([...state.picks, ...keys])
}

export function clearPicks() {
  setPicks([])
}


/** Adds a place the user typed in and puts it on the wheel. Reuses an existing one with the same name. */
export function addCustom(mallId: string, place: Omit<Outlet, 'id' | 'custom'>): string {
  const list = state.custom[mallId] ?? []
  const existing = list.find((o) => o.name.toLowerCase() === place.name.toLowerCase())
  let id = existing?.id
  if (!id) {
    const base = `custom-${slugify(place.name)}`
    id = base
    for (let n = 2; list.some((o) => o.id === id); n++) id = `${base}-${n}`
    const added: Outlet = { ...place, id, custom: true }
    update((s) => ({ ...s, custom: { ...s.custom, [mallId]: [...list, added] } }))
  }
  addPicks([pickKey(mallId, id)])
  return id
}

export function removeCustom(mallId: string, id: string) {
  update((s) => ({
    picks: s.picks.filter((k) => k !== pickKey(mallId, id)),
    custom: { ...s.custom, [mallId]: (s.custom[mallId] ?? []).filter((o) => o.id !== id) },
  }))
}
