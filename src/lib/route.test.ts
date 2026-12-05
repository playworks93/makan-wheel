import { describe, expect, it } from 'vitest'
import { parseRoute, routeToHash, type Route } from './route'

describe('parseRoute', () => {
  it('falls back to the mall list', () => {
    expect(parseRoute('')).toEqual({ view: 'malls' })
    expect(parseRoute('#/')).toEqual({ view: 'malls' })
    expect(parseRoute('#/nonsense')).toEqual({ view: 'malls' })
  })

  it('reads mall and wheel routes', () => {
    expect(parseRoute('#/m/ion-orchard')).toEqual({ view: 'food', mallId: 'ion-orchard' })
    expect(parseRoute('#/wheel')).toEqual({ view: 'wheel' })
  })

  it('reads shared picks from several malls', () => {
    expect(parseRoute("#/wheel?p=jem:pastamania&p=imm:balithai&c=westgate:Auntie%27s+Nasi+Lemak")).toEqual({
      view: 'wheel',
      shared: {
        keys: ['jem:pastamania', 'imm:balithai'],
        custom: [{ mallId: 'westgate', name: "Auntie's Nasi Lemak" }],
      },
    })
  })

  it('drops shared picks that name no mall', () => {
    expect(parseRoute('#/wheel?p=kfc&c=Nameless')).toEqual({ view: 'wheel' })
  })

  it('still opens links from single-mall wheels', () => {
    expect(parseRoute('#/m/ion-orchard/wheel')).toEqual({ view: 'wheel' })
    expect(parseRoute('#/m/jem/wheel?p=kfc&p=din-tai-fung&c=Auntie%27s+Nasi+Lemak')).toEqual({
      view: 'wheel',
      shared: { keys: ['jem:kfc', 'jem:din-tai-fung'], custom: [{ mallId: 'jem', name: "Auntie's Nasi Lemak" }] },
    })
  })
})

describe('routeToHash', () => {
  it('round-trips every route', () => {
    const routes: Route[] = [
      { view: 'malls' },
      { view: 'food', mallId: 'vivocity' },
      { view: 'wheel' },
      {
        view: 'wheel',
        shared: {
          keys: ['jem:a', 'imm:b'],
          custom: [
            { mallId: 'jem', name: 'Pasta & Co, level 2' },
            { mallId: 'imm', name: 'x|y?: z' },
          ],
        },
      },
    ]
    for (const r of routes) expect(parseRoute(routeToHash(r))).toEqual(r)
  })
})
