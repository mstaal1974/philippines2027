import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BackLink } from '../components/BackLink'
import { Icon } from '../components/Icon'
import { Skeleton } from '../components/Skeleton'
import { useAuth } from '../lib/auth'
import { money } from '../lib/fx'
import { balances, newId, owedBy, settleUp, toCents, useLedger, type Category, type Expense, type Transfer } from '../lib/ledger'
import { nameOf, useMembers } from '../lib/members'
import { useMoney } from '../lib/useMoney'

export const CAT_ICON: Record<Category, string> = {
  Golf: 'flag', Food: 'meal', Drinks: 'drink', Transport: 'car', Accommodation: 'bed', Tips: 'coins', Other: 'receipt',
}

/** Shared costs: what's been spent, where everyone stands, and who should pay whom. */
export default function Costs() {
  const { session } = useAuth()
  const me = session!.user.id
  const { byId, me: myProfile } = useMembers()
  const isAdmin = Boolean(myProfile?.is_admin)
  const ledger = useLedger()
  const { show, pesos, converted } = useMoney()
  const [tab, setTab] = useState<'costs' | 'balances'>('costs')
  const [error, setError] = useState<string | null>(null)
  const nav = useNavigate()

  const bal = balances(ledger.expenses, ledger.settlements)
  const mine = bal[me] ?? 0
  const transfers = settleUp(bal)
  const name = (id: string) => (id === me ? 'You' : nameOf(byId[id]))

  const markPaid = async (t: Transfer) => {
    setError(null)
    try {
      await ledger.recordSettlement({
        id: newId(), from_user: t.from, to_user: t.to, amount: t.cents / 100, currency: 'PHP', php_rate: 1,
        created_by: me, created_at: new Date().toISOString(),
      })
    } catch (e) {
      setError((e as Error).message)
    }
  }
  const undo = async (id: string) => {
    setError(null)
    try {
      await ledger.removeSettlement(id)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  // Group costs by day.
  const byDay: [string, Expense[]][] = []
  for (const e of ledger.expenses) {
    const last = byDay[byDay.length - 1]
    if (last?.[0] === e.spent_on) last[1].push(e)
    else byDay.push([e.spent_on, [e]])
  }
  const total = ledger.expenses.reduce((a, e) => a + toCents(e.amount, e.php_rate), 0)

  return (
    <div className="page costs">
      <BackLink />
      <header className="pagehead row" style={{ justifyContent: 'space-between' }}>
        <h1>Costs</h1>
      </header>

      <section className={`card costhero ${mine > 0 ? 'up' : mine < 0 ? 'down' : ''}`} aria-live="polite">
        <p className="eyebrow">Your balance</p>
        {Math.abs(mine) < 100 ? (
          <h2>You’re all square</h2>
        ) : (
          <h2>{mine > 0 ? 'You’re owed ' : 'You owe '}<b>{show(mine)}</b></h2>
        )}
        <p className="muted">
          {Math.abs(mine) >= 100 && converted ? `${pesos(mine)} · ` : ''}
          {ledger.expenses.length ? `Group total ${show(total)} across ${ledger.expenses.length} cost${ledger.expenses.length === 1 ? '' : 's'}` : 'Nothing added yet'}
        </p>
        <button className="btn primary" onClick={() => nav('/costs/new')}><Icon name="plus" size={18} /> Add a cost</button>
      </section>

      {ledger.pending > 0 && (
        <p className="syncbar" role="status"><Icon name="cloud" size={18} /> {ledger.pending} change{ledger.pending === 1 ? '' : 's'} saved on this phone. They’ll send when you have signal.</p>
      )}
      {error && <p className="error" role="alert">{error}</p>}

      <div className="seg small" role="tablist">
        <button role="tab" aria-selected={tab === 'costs'} className={tab === 'costs' ? 'on' : ''} onClick={() => setTab('costs')}>Costs</button>
        <button role="tab" aria-selected={tab === 'balances'} className={tab === 'balances' ? 'on' : ''} onClick={() => setTab('balances')}>
          Settle up{transfers.length > 0 && <small>{transfers.length} to pay</small>}
        </button>
      </div>

      {!ledger.loaded ? (
        <Skeleton rows={4} label="Loading costs" />
      ) : tab === 'costs' ? (
        ledger.expenses.length === 0 ? (
          <div className="card empty">
            <Icon name="receipt" size={32} />
            <p><b>No costs yet</b></p>
            <p className="muted">Add green fees, dinners, drinks or transport, and choose who to split them with. The app keeps a running tally.</p>
          </div>
        ) : (
          byDay.map(([day, list]) => (
            <section key={day} className="costday" aria-label={fmtDay(day)}>
              <h3>{fmtDay(day)}</h3>
              <ul className="card costlist">
                {list.map(e => {
                  const owed = owedBy(e)[me]
                  return (
                    <li key={e.id}>
                      <Link to={`/costs/${e.id}`}>
                        <span className="costicon"><Icon name={CAT_ICON[e.category]} size={20} /></span>
                        <span className="costmain">
                          <b>{e.description}</b>
                          <small>
                            {name(e.paid_by)} paid · {e.shares.length === 1 ? `for ${name(e.shares[0].user_id)}` : `split ${e.shares.length} ways`}
                            {e.pending && <span className="badge">Not sent yet</span>}
                          </small>
                        </span>
                        <span className="costamt">
                          <b>{money(e.amount, e.currency)}</b>
                          <small className={owed ? '' : 'muted'}>{owed ? `You ${show(owed)}` : 'Not in it'}</small>
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))
        )
      ) : (
        <>
          <section className="card costpanel" aria-label="Suggested repayments">
            <h2>Who pays whom</h2>
            {transfers.length === 0 ? (
              <p className="muted">Everyone’s square. Nothing to pay.</p>
            ) : (
              <ul className="transfers">
                {transfers.map(t => {
                  const can = t.from === me || t.to === me || isAdmin
                  return (
                    <li key={`${t.from}-${t.to}`} className={t.from === me || t.to === me ? 'me' : ''}>
                      <span><b>{name(t.from)}</b> {t.from === me ? 'pay' : 'pays'} <b>{name(t.to)}</b></span>
                      <span className="costamt">
                        <b>{show(t.cents)}</b>
                        {converted && <small>{pesos(t.cents)}</small>}
                      </span>
                      {can && <button className="btn sm" onClick={() => markPaid(t)}><Icon name="check" size={16} /> Paid</button>}
                    </li>
                  )
                })}
              </ul>
            )}
            <p className="muted fine">Worked out so the group needs as few payments as possible.</p>
          </section>

          <section className="card costpanel" aria-label="Everyone's balance">
            <h2>Everyone</h2>
            <ul className="balances">
              {Object.entries(bal)
                .sort((a, b) => b[1] - a[1])
                .map(([id, c]) => (
                  <li key={id} className={id === me ? 'me' : ''}>
                    <span>{name(id)}</span>
                    <b className={c >= 100 ? 'up' : c <= -100 ? 'down' : 'muted'}>
                      {Math.abs(c) < 100 ? 'Square' : `${c > 0 ? 'Owed ' : id === me ? 'Owe ' : 'Owes '}${show(c)}`}
                    </b>
                  </li>
                ))}
            </ul>
          </section>

          {ledger.settlements.length > 0 && (
            <section className="card costpanel" aria-label="Repayments made">
              <h2>Repayments made</h2>
              <ul className="balances">
                {ledger.settlements.map(s => (
                  <li key={s.id}>
                    <span>
                      {name(s.from_user)} → {name(s.to_user)}
                      <small className="muted"> · {new Date(s.created_at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}{s.pending ? ' · not sent yet' : ''}</small>
                    </span>
                    <span className="row" style={{ gap: 8 }}>
                      <b>{show(toCents(s.amount, s.php_rate))}</b>
                      {(s.created_by === me || isAdmin) && !s.pending && (
                        <button className="btn sm ghost" onClick={() => undo(s.id)} aria-label={`Undo repayment from ${name(s.from_user)} to ${name(s.to_user)}`}>Undo</button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}

export const fmtDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' })
