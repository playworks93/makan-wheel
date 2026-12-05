import type { WheelEntry } from '../lib/picks'

interface Props {
  /** Everything on the wheel, from any mall. */
  entries: WheelEntry[]
  /** The mall on screen. Places from other malls show their mall's name. */
  mallId: string
  onRemove: (key: string) => void
  onSpin: () => void
}

export function PickTray({ entries, mallId, onRemove, onSpin }: Props) {
  const hint =
    entries.length === 0 ? 'Tap places to put them on the wheel.' : entries.length === 1 ? 'Add one more to spin.' : null

  return (
    <div className="tray" role="region" aria-label="Your wheel">
      <div className="tray-inner">
        <div className="tray-picks">
          {hint && <p className="muted">{hint}</p>}
          {entries.length > 0 && (
            <ul className="tray-list">
              {entries.map(({ key, mall, outlet }) => {
                const label = mall.id === mallId ? outlet.name : `${outlet.name} · ${mall.name}`
                return (
                  <li key={key} className="tray-chip">
                    <span>{label}</span>
                    <button type="button" aria-label={`Take ${label} off the wheel`} onClick={() => onRemove(key)}>
                      ×
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
        <button type="button" className="button primary" disabled={entries.length < 2} onClick={onSpin}>
          Spin the wheel{entries.length > 0 ? ` (${entries.length})` : ''}
        </button>
      </div>
    </div>
  )
}
