import { useEffect, useMemo, useState } from 'react'
import { FoodBrowser } from './components/FoodBrowser'
import { Header } from './components/Header'
import { MallPicker } from './components/MallPicker'
import { WheelPage } from './components/WheelPage'
import { DATA_CHECKED, MALLS, MALLS_BY_ID } from './data/malls'
import { EMPTY_FILTERS, type Filters } from './lib/filter'
import { parsePickKey, resolvePicks } from './lib/picks'
import { addCustom, MAX_PICKS, setPicks, useStore } from './lib/store'
import { navigate, useRoute } from './lib/useRoute'
import type { Outlet } from './lib/types'

export default function App() {
  const route = useRoute()
  const store = useStore()
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)

  const mall = route.view === 'food' ? MALLS_BY_ID[route.mallId] : undefined
  // The last mall the user browsed, so the wheel's "add more" and the header can take them back.
  const [lastMallId, setLastMallId] = useState<string | null>(null)
  if (mall && mall.id !== lastMallId) setLastMallId(mall.id)

  const outlets = useMemo<Outlet[]>(
    () => (mall ? [...mall.outlets, ...(store.custom[mall.id] ?? [])] : []),
    [mall, store.custom],
  )
  // The wheel holds places from any mall. The store drops picks for closed shops when it starts.
  const entries = useMemo(() => resolvePicks(store.picks, MALLS_BY_ID, store.custom), [store.picks, store.custom])

  // A shared link carries its picks in the URL. Load them, then tidy the URL.
  useEffect(() => {
    if (route.view !== 'wheel' || !route.shared) return
    const known = route.shared.keys.filter((k) => {
      const p = parsePickKey(k)
      return p && MALLS_BY_ID[p.mallId]?.outlets.some((o) => o.id === p.outletId)
    })
    setPicks(known)
    for (const c of route.shared.custom.slice(0, MAX_PICKS)) {
      if (!MALLS_BY_ID[c.mallId]) continue
      addCustom(c.mallId, { name: c.name.slice(0, 60), cuisines: [], type: 'restaurant', price: 2, halal: 'no' })
    }
    navigate({ view: 'wheel' }, true)
  }, [route])

  useEffect(() => {
    document.title =
      route.view === 'wheel'
        ? 'Your wheel · Makan Wheel'
        : mall
          ? `${mall.name} · Makan Wheel`
          : 'Makan Wheel · Where to eat in the mall'
  }, [route.view, mall])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route.view, mall])

  return (
    <div className="app">
      <Header route={route} lastMallId={lastMallId} canSpin={entries.length >= 2} />
      <main>
        {route.view === 'malls' && (
          <MallPicker
            malls={MALLS}
            picks={store.picks}
            onPick={(m) => {
              setFilters((f) => ({ ...f, query: '', cuisines: [] }))
              navigate({ view: 'food', mallId: m.id })
            }}
          />
        )}
        {route.view === 'food' && !mall && (
          <section className="page">
            <div className="intro">
              <h1>We don't know that mall</h1>
              <p>The link may be old, or the mall isn't on our list yet.</p>
            </div>
            <a className="button primary" href="#/">
              Pick a mall
            </a>
          </section>
        )}
        {route.view === 'food' && mall && (
          <FoodBrowser
            mall={mall}
            outlets={outlets}
            entries={entries}
            filters={filters}
            onFiltersChange={setFilters}
          />
        )}
        {route.view === 'wheel' && !route.shared && <WheelPage entries={entries} lastMallId={lastMallId} />}
      </main>
      <footer className={`footer${route.view === 'food' ? ' has-tray' : ''}`}>
        {store.trimmed > 0 && (
          <p className="note">
            The wheel holds {MAX_PICKS} places, so we kept the first {MAX_PICKS} from your saved lists and left off{' '}
            {store.trimmed}.
          </p>
        )}
        {store.saveFailed && (
          <p className="note">Your browser isn't saving your picks, so they'll be gone when you close this tab.</p>
        )}
        <p>
          Outlet lists were last checked in {DATA_CHECKED}, and shops come and go. Check the mall directory before you
          head over. For halal food, look for the MUIS certificate at the shop.
        </p>
      </footer>
    </div>
  )
}
