import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadSaved, save } from './storage'

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  })
  return data
}

afterEach(() => vi.unstubAllGlobals())

describe('loadSaved', () => {
  it('turns an old per-mall save into one wheel', () => {
    fakeStorage({ 'makan-wheel:v1': JSON.stringify({ picks: { jem: ['kfc'], imm: ['balithai'] }, custom: {} }) })
    expect(loadSaved()).toEqual({ picks: ['jem:kfc', 'imm:balithai'], custom: {} })
  })

  it('never throws, whatever storage holds', () => {
    fakeStorage({ 'makan-wheel:v1': '{not json' })
    expect(loadSaved()).toEqual({ picks: [], custom: {} })
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
    })
    expect(loadSaved()).toEqual({ picks: [], custom: {} })
    expect(save({ picks: [], custom: {} })).toBe(false)
  })
})
