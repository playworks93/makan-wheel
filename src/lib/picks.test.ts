import { describe, expect, it } from 'vitest'
import {
  countByMall,
  idsForMall,
  mallNames,
  MAX_PICKS,
  migratePicks,
  parsePickKey,
  pickKey,
  resolvePicks,
  tidyPicks,
} from './picks'
import type { Mall, Outlet } from './types'

describe('pick keys', () => {
  it('round-trips mall and outlet ids', () => {
    expect(parsePickKey(pickKey('jem', 'pastamania'))).toEqual({ mallId: 'jem', outletId: 'pastamania' })
    expect(parsePickKey(pickKey('imm', 'custom-auntie-s-nasi-lemak'))).toEqual({
      mallId: 'imm',
      outletId: 'custom-auntie-s-nasi-lemak',
    })
  })

  it('rejects keys without both parts', () => {
    expect(parsePickKey('kfc')).toBeNull()
    expect(parsePickKey(':kfc')).toBeNull()
    expect(parsePickKey('jem:')).toBeNull()
  })

  it('groups keys by mall', () => {
    const keys = ['jem:kfc', 'imm:balithai', 'jem:pastamania', 'junk']
    expect(idsForMall(keys, 'jem')).toEqual(['kfc', 'pastamania'])
    expect(idsForMall(keys, 'westgate')).toEqual([])
    expect(countByMall(keys)).toEqual({ jem: 2, imm: 1 })
  })
})

describe('migratePicks', () => {
  it('turns old per-mall lists into keys', () => {
    expect(migratePicks({ jem: ['kfc', 'pastamania'], imm: ['balithai'] })).toEqual([
      'jem:kfc',
      'jem:pastamania',
      'imm:balithai',
    ])
  })

  it('keeps new-style keys and drops junk and repeats', () => {
    expect(migratePicks(['jem:kfc', 'jem:kfc', 'nope', 3, null])).toEqual(['jem:kfc'])
    expect(migratePicks({ jem: 'kfc', 'a:b': ['x'], imm: [1, '', 'ok'] })).toEqual(['imm:ok'])
    expect(migratePicks(undefined)).toEqual([])
    expect(migratePicks('jem:kfc')).toEqual([])
  })
})

describe('resolvePicks', () => {
  const outlet = (id: string, name: string): Outlet => ({
    id,
    name,
    cuisines: ['Local'],
    type: 'restaurant',
    price: 1,
    halal: 'no',
  })
  const mall = (id: string, name: string, outlets: Outlet[]): Mall => ({
    id,
    name,
    region: 'West',
    area: 'Jurong East',
    mrt: 'Jurong East',
    address: '1 Test Road',
    outlets,
  })
  const malls = {
    jem: mall('jem', 'JEM', [outlet('pastamania', 'PastaMania')]),
    imm: mall('imm', 'IMM', [outlet('balithai', 'BALIthai')]),
  }
  const added = { imm: [{ ...outlet('custom-mee', 'Mee'), custom: true }] }

  it('finds places across malls, in wheel order, and skips stale keys', () => {
    const entries = resolvePicks(
      ['imm:balithai', 'jem:gone', 'jem:pastamania', 'vivocity:x', 'imm:custom-mee', 'junk'],
      malls,
      added,
    )
    expect(entries.map((e) => [e.mall.id, e.outlet.name])).toEqual([
      ['imm', 'BALIthai'],
      ['jem', 'PastaMania'],
      ['imm', 'Mee'],
    ])
    expect(mallNames(entries)).toEqual(['IMM', 'JEM'])
  })

  it('ignores mall ids that name built-in object properties', () => {
    const keys = ['constructor:x', '__proto__:x', 'toString:x', 'hasOwnProperty:x', 'jem:pastamania']
    expect(resolvePicks(keys, malls, {}).map((e) => e.key)).toEqual(['jem:pastamania'])
    expect(resolvePicks(['jem:x'], malls, JSON.parse('{"__proto__": [], "jem": "nope"}'))).toEqual([])
  })

  it('drops closed shops before keeping the first 16', () => {
    const many = (mallId: string, n: number) => Array.from({ length: n }, (_, i) => outlet(`${mallId}-${i + 1}`, `P${i}`))
    const big = { jem: mall('jem', 'JEM', many('jem', 10)), imm: mall('imm', 'IMM', many('imm', 10)) }
    const keys = ['jem:closed', ...big.jem.outlets.map((o) => `jem:${o.id}`), ...big.imm.outlets.map((o) => `imm:${o.id}`)]
    const { picks, trimmed } = tidyPicks(keys, big, {})
    expect(picks).toHaveLength(MAX_PICKS)
    expect(picks[0]).toBe('jem:jem-1')
    expect(picks.at(-1)).toBe('imm:imm-6')
    expect(trimmed).toBe(4)
    expect(tidyPicks(['jem:closed', 'jem:jem-1'], big, {})).toEqual({ picks: ['jem:jem-1'], trimmed: 0 })
  })
})
