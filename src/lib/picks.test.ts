import { describe, expect, it } from 'vitest'
import { countByMall, idsForMall, mallNames, migratePicks, parsePickKey, pickKey, resolvePicks } from './picks'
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
})
