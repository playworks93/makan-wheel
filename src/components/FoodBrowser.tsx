import { useMemo } from 'react'
import { cuisineCounts, filterOutlets, type Filters } from '../lib/filter'
import { pickKey, type WheelEntry } from '../lib/picks'
import { addCustom, addPicks, MAX_PICKS, removeCustom, togglePick } from '../lib/store'
import { navigate } from '../lib/useRoute'
import { describeOutlet, mallPlace, type Mall, type Outlet } from '../lib/types'
import { AddPlace } from './AddPlace'
import { HalalBadge, PriceTag } from './Badges'
import { FilterBar } from './FilterBar'
import { PickTray } from './PickTray'

interface Props {
  mall: Mall
  outlets: Outlet[]
  /** Everything on the wheel, from any mall. */
  entries: WheelEntry[]
  filters: Filters
  onFiltersChange: (f: Filters) => void
}

export function FoodBrowser({ mall, outlets, entries, filters, onFiltersChange }: Props) {
  const shown = useMemo(() => filterOutlets(outlets, filters), [outlets, filters])
  const cuisines = useMemo(() => cuisineCounts(outlets), [outlets])
  const picked = useMemo(
    () => new Set(entries.filter((e) => e.mall.id === mall.id).map((e) => e.outlet.id)),
    [entries, mall.id],
  )
  const fromOtherMalls = entries.length - picked.size
  const full = entries.length >= MAX_PICKS
  const unpickedShown = shown.filter((o) => !picked.has(o.id))
  const key = (o: Outlet) => pickKey(mall.id, o.id)

  return (
    <>
      <section className="page has-tray">
        <div className="intro">
          <h1>{mall.name}</h1>
          <p className="muted">
            {mallPlace(mall)} · {mall.address}
          </p>
          <p className="muted small">
            {fromOtherMalls > 0
              ? `Your wheel also has ${fromOtherMalls} ${fromOtherMalls === 1 ? 'place' : 'places'} from other malls. `
              : 'One wheel can hold places from several malls. '}
            <button type="button" className="link" onClick={() => navigate({ view: 'malls' })}>
              Add from another mall
            </button>
          </p>
        </div>

        <FilterBar filters={filters} onChange={onFiltersChange} cuisines={cuisines} />

        <div className="results-head">
          <p aria-live="polite">
            {shown.length === outlets.length ? `${outlets.length} places` : `${shown.length} of ${outlets.length} places`}
          </p>
          {unpickedShown.length > 0 && !full && (
            <button
              type="button"
              className="link"
              onClick={() => addPicks(unpickedShown.map(key))}
            >
              {unpickedShown.length + entries.length <= MAX_PICKS
                ? `Add all ${unpickedShown.length} shown`
                : `Add the first ${MAX_PICKS - entries.length} shown`}
            </button>
          )}
        </div>
        {full && <p className="note">The wheel holds {MAX_PICKS} places. Take one off to add another.</p>}

        {shown.length === 0 ? (
          <p className="empty">
            Nothing matches those filters.{' '}
            <button type="button" className="link" onClick={() => onFiltersChange({ ...filters, query: '', cuisines: [], prices: [] })}>
              Loosen them
            </button>
          </p>
        ) : (
          <ul className="outlets">
            {shown.map((o) => (
              <OutletRow
                key={o.id}
                outlet={o}
                picked={picked.has(o.id)}
                disabled={full && !picked.has(o.id)}
                onToggle={() => togglePick(key(o))}
                onDelete={o.custom ? () => removeCustom(mall.id, o.id) : undefined}
              />
            ))}
          </ul>
        )}

        <AddPlace onAdd={(place) => addCustom(mall.id, place)} />
      </section>

      <PickTray
        entries={entries}
        mallId={mall.id}
        onRemove={togglePick}
        onSpin={() => navigate({ view: 'wheel' })}
      />
    </>
  )
}

interface RowProps {
  outlet: Outlet
  picked: boolean
  disabled: boolean
  onToggle: () => void
  onDelete?: () => void
}

function OutletRow({ outlet: o, picked, disabled, onToggle, onDelete }: RowProps) {
  return (
    <li className="outlet" data-picked={picked || undefined}>
      <button type="button" className="outlet-main" aria-pressed={picked} disabled={disabled} onClick={onToggle}>
        <span className="outlet-text">
          <span className="outlet-name">{o.name}</span>
          <span className="muted small">{describeOutlet(o)}</span>
        </span>
        <span className="outlet-tags">
          <HalalBadge halal={o.halal} />
          <PriceTag price={o.price} />
        </span>
        <span className="tick" aria-hidden="true">
          {picked ? '✓' : '+'}
        </span>
      </button>
      {onDelete && (
        <button type="button" className="outlet-delete" aria-label={`Delete ${o.name}`} onClick={onDelete}>
          Delete
        </button>
      )}
    </li>
  )
}
