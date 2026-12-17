import { useState } from 'react'
import { BackLink } from '../components/BackLink'
import { Icon } from '../components/Icon'
import { HOMES, type Home, money, parseAmount, plain, useHome, useRates } from '../lib/fx'

const NAMES: Record<Home, string> = { AUD: 'Australian dollar', INR: 'Indian rupee' }
const SYMBOL: Record<Home | 'PHP', string> = { PHP: '₱', AUD: '$', INR: '₹' }
const COMMON = [100, 500, 1000, 2000, 5000, 10000]

/** Pesos to and from the dollar or rupee, working offline from the last saved rate. */
export default function Currency() {
  const { rates, status } = useRates()
  const [home, setHome] = useHome()
  // Keep what was typed, and which box it was typed in; the other box is worked out.
  const [typed, setTyped] = useState<{ cur: 'PHP' | 'HOME'; text: string }>({ cur: 'PHP', text: '1,000' })
  const per = rates?.perUnit[home] // pesos per 1 AUD / INR

  const n = parseAmount(typed.text)
  const other = n == null || !per ? '' : typed.cur === 'PHP' ? plain(n / per, home) : plain(n * per, 'PHP')
  const php = typed.cur === 'PHP' ? typed.text : other
  const homeText = typed.cur === 'HOME' ? typed.text : other

  const pick = (h: Home) => {
    // Keep the peso amount when switching, so the comparison is like for like.
    setTyped({ cur: 'PHP', text: php })
    setHome(h)
  }
  const asOf = rates ? new Date(`${rates.date}T00:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : ''

  return (
    <div className="page fxpage">
      <BackLink />
      <header className="pagehead"><h1>Currency</h1></header>

      <div className="seg" role="radiogroup" aria-label="Your currency">
        {HOMES.map(h => (
          <button key={h} role="radio" aria-checked={home === h} className={home === h ? 'on' : ''} onClick={() => pick(h)}>
            {h}<small>{NAMES[h]}</small>
          </button>
        ))}
      </div>

      {!rates ? (
        <section className="card fxcard">
          <p className="muted" style={{ margin: 0 }}>
            {status === 'offline' ? 'Rates need an internet connection the first time. Try again once you have signal.' : 'Loading today’s rate…'}
          </p>
        </section>
      ) : (
        <>
          <section className="card fxcard">
            <Amount label="Philippine peso" cur="PHP" value={php} onChange={t => setTyped({ cur: 'PHP', text: t })} />
            <div className="fxswap" aria-hidden="true"><Icon name="swap" size={18} /></div>
            <Amount label={NAMES[home]} cur={home} value={homeText} onChange={t => setTyped({ cur: 'HOME', text: t })} />
            <p className="fxrate muted">
              1 {home} = {money(per!, 'PHP')} · {money(1000 / per!, home)} per ₱1,000
              <br />
              ECB rate, {asOf}{status === 'offline' ? ' · saved (offline)' : ''}. Cards and cash exchanges give a little less.
            </p>
          </section>

          <section className="card fxlist" aria-label="Common amounts">
            <h2>Quick reference</h2>
            <ul>
              {COMMON.map(p => (
                <li key={p}>
                  <button onClick={() => setTyped({ cur: 'PHP', text: plain(p, 'PHP') })}>
                    <span>{money(p, 'PHP')}</span>
                    <b>{money(p / per!, home)}</b>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  )
}

function Amount({ label, cur, value, onChange }: { label: string; cur: Home | 'PHP'; value: string; onChange: (t: string) => void }) {
  return (
    <label className="fxamount">
      <span>{label} · {cur}</span>
      <div>
        <i aria-hidden="true">{SYMBOL[cur]}</i>
        <input inputMode="decimal" autoComplete="off" value={value} placeholder="0"
          onChange={e => onChange(e.target.value.replace(/[^\d.,]/g, ''))} onFocus={e => e.target.select()} />
      </div>
    </label>
  )
}
