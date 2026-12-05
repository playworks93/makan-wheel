import { useEffect, useRef, useState } from 'react'
import { mallNames, type WheelEntry } from '../lib/picks'
import { clearPicks, togglePick } from '../lib/store'
import { navigate, routeUrl } from '../lib/useRoute'
import { randomIndex, spinTarget } from '../lib/wheel'
import { describeOutlet } from '../lib/types'
import { HalalBadge, PriceTag } from './Badges'
import { Wheel } from './Wheel'

const SPIN_MS = 5000
const REDUCED_MS = 400

interface Props {
  /** Everything on the wheel. It can mix malls. */
  entries: WheelEntry[]
  /** Where "Add more places" goes back to. */
  lastMallId: string | null
}

/** "JEM", "JEM and IMM", "JEM, Westgate and IMM". */
function joinNames(names: string[]): string {
  return names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

export function WheelPage({ entries, lastMallId }: Props) {
  const [rotation, setRotation] = useState(0)
  const [duration, setDuration] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [winnerId, setWinnerId] = useState<string | null>(null)
  const [shareNote, setShareNote] = useState<string | null>(null)
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const winner = entries.find((e) => e.key === winnerId) ?? null
  const malls = mallNames(entries)
  const oneMall = malls.length === 1
  const question = oneMall ? `Where to eat at ${malls[0]}?` : 'Where to eat?'

  function addMore() {
    navigate(lastMallId ? { view: 'food', mallId: lastMallId } : { view: 'malls' })
  }

  function spin(list: WheelEntry[] = entries) {
    if (spinning || list.length < 2) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const index = randomIndex(list.length)
    const ms = reduced ? 0 : SPIN_MS
    setWinnerId(null)
    setShareNote(null)
    setSpinning(true)
    setDuration(ms)
    setRotation((r) => spinTarget(r, index, list.length))
    timer.current = window.setTimeout(
      () => {
        setSpinning(false)
        setDuration(0)
        setWinnerId(list[index].key)
      },
      reduced ? REDUCED_MS : ms + 100,
    )
  }

  function dropAndSpin() {
    if (!winner) return
    const rest = entries.filter((e) => e.key !== winner.key)
    togglePick(winner.key)
    if (rest.length === 1) setWinnerId(rest[0].key)
    else spin(rest)
  }

  function remove(key: string) {
    if (spinning) return
    // The slices move when one goes, so the old result no longer lines up with the pointer.
    setWinnerId(null)
    togglePick(key)
  }

  async function share() {
    const url = routeUrl({
      view: 'wheel',
      shared: {
        keys: entries.filter((e) => !e.outlet.custom).map((e) => e.key),
        custom: entries.filter((e) => e.outlet.custom).map((e) => ({ mallId: e.mall.id, name: e.outlet.name })),
      },
    })
    try {
      if (navigator.share) {
        await navigator.share({ title: question, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShareNote('Link copied. Send it to your friends so they can spin the same wheel.')
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return
      setShareNote(`Copy this link: ${url}`)
    }
  }

  if (entries.length < 2) {
    return (
      <section className="page">
        <div className="intro">
          <h1>Your wheel</h1>
          <p>You need at least two places on the wheel to spin it. They can come from different malls.</p>
        </div>
        <button type="button" className="button primary" onClick={addMore}>
          Choose places
        </button>
      </section>
    )
  }

  return (
    <section className="page wheel-page">
      <div className="intro">
        <h1>{question}</h1>
        <p className="muted">
          {entries.length} places{oneMall ? '' : ` from ${joinNames(malls)}`} on the wheel. Every slice has the same
          chance.
        </p>
      </div>

      <Wheel
        labels={entries.map((e) => ({ id: e.key, name: e.outlet.name }))}
        rotation={rotation}
        duration={duration}
        winnerId={winnerId}
      />

      <div className="result" aria-live="polite">
        {winner ? (
          <div className="panel result-card">
            <p className="eyebrow">The wheel says</p>
            <h2>{winner.outlet.name}</h2>
            <p className="muted">
              {winner.mall.name} · {describeOutlet(winner.outlet)}
            </p>
            <p className="result-tags">
              <HalalBadge halal={winner.outlet.halal} />
              <PriceTag price={winner.outlet.price} />
            </p>
          </div>
        ) : (
          spinning && <p className="spinning-note">Spinning…</p>
        )}
      </div>

      <div className="wheel-actions">
        {winner ? (
          <>
            <button type="button" className="button primary" onClick={() => spin()}>
              Spin again
            </button>
            <button type="button" className="button" onClick={dropAndSpin}>
              Not this one
            </button>
          </>
        ) : (
          <button type="button" className="button primary big" disabled={spinning} onClick={() => spin()}>
            {spinning ? 'Spinning…' : 'Spin!'}
          </button>
        )}
      </div>

      <div className="panel">
        <div className="results-head">
          <h2 className="h3">On the wheel</h2>
          <button type="button" className="link" onClick={share} disabled={spinning}>
            Share this wheel
          </button>
        </div>
        {shareNote && (
          <p className="note" role="status">
            {shareNote}
          </p>
        )}
        <ul className="entry-list">
          {entries.map(({ key, mall, outlet }) => (
            <li key={key} data-winner={key === winnerId || undefined}>
              <span>
                {outlet.name}
                {!oneMall && <span className="muted small"> · {mall.name}</span>}
              </span>
              <button
                type="button"
                className="link"
                aria-label={`Take ${outlet.name} off the wheel`}
                disabled={spinning}
                onClick={() => remove(key)}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
        <div className="row-gap">
          <button type="button" className="button" onClick={addMore} disabled={spinning}>
            Add more places
          </button>
          <button type="button" className="button" onClick={() => navigate({ view: 'malls' })} disabled={spinning}>
            Add from another mall
          </button>
          <button type="button" className="link" onClick={clearPicks} disabled={spinning}>
            Clear the wheel
          </button>
        </div>
      </div>
    </section>
  )
}
