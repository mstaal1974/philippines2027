import { useMemo, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BackLink } from '../components/BackLink'
import { Icon } from '../components/Icon'
import { days } from '../data/itinerary'
import { useAuth } from '../lib/auth'
import { money, parseAmount } from '../lib/fx'
import { CATEGORIES, CURRENCIES, newId, owedBy, problemWith, useLedger, type Category, type Currency, type Expense, type SplitMode } from '../lib/ledger'
import { nameOf, useMembers } from '../lib/members'
import { useTeeSheet } from '../lib/teesheet'
import { manilaToday } from '../lib/today'
import { useMoney } from '../lib/useMoney'
import { CAT_ICON } from './Costs'

const SYMBOL: Record<Currency, string> = { PHP: '₱', AUD: 'A$', INR: '₹' }
const MODES: [SplitMode, string][] = [['equal', 'Equally'], ['shares', 'By shares'], ['exact', 'Amounts']]

/** Add or change a shared cost: what, how much, who paid, and who it's split between. */
export default function CostForm() {
  const { id } = useParams()
  const ledger = useLedger()
  const existing = id ? ledger.expenses.find(e => e.id === id) : undefined
  if (id && !ledger.loaded) return <div className="page"><BackLink /><p className="muted">Loading…</p></div>
  if (id && !existing) return <div className="page"><BackLink /><p className="muted">This cost has been deleted.</p></div>
  return <Form key={existing?.id ?? 'new'} existing={existing} ledger={ledger} />
}

function Form({ existing, ledger }: { existing?: Expense; ledger: ReturnType<typeof useLedger> }) {
  const { session } = useAuth()
  const me = session!.user.id
  const { members, byId, me: myProfile } = useMembers()
  const isAdmin = Boolean(myProfile?.is_admin)
  const sheet = useTeeSheet()
  const { rateFor } = useMoney()
  const nav = useNavigate()

  const canEdit = !existing || existing.created_by === me || existing.paid_by === me || isAdmin
  const [description, setDescription] = useState(existing?.description ?? '')
  const [amountText, setAmountText] = useState(existing ? String(existing.amount) : '')
  const [currency, setCurrency] = useState<Currency>(existing?.currency ?? 'PHP')
  const [category, setCategory] = useState<Category>(existing?.category ?? 'Food')
  const [paidBy, setPaidBy] = useState(existing?.paid_by ?? me)
  const [spentOn, setSpentOn] = useState(existing?.spent_on ?? manilaToday())
  const [mode, setMode] = useState<SplitMode>(existing?.split_mode ?? 'equal')
  // Who's in, and their share (shares mode) or amount (amounts mode), as typed.
  const [picked, setPicked] = useState<Record<string, string>>(() =>
    existing
      ? Object.fromEntries(existing.shares.map(s => [s.user_id, String(s.share)]))
      : Object.fromEntries(members.map(m => [m.id, '1'])),
  )
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  // Members can load after the form opens; a new cost starts with everyone in.
  const [seeded, setSeeded] = useState(Boolean(existing) || members.length > 0)
  if (!seeded && members.length > 0) {
    setSeeded(true)
    setPicked(Object.fromEntries(members.map(m => [m.id, '1'])))
  }

  const amount = parseAmount(amountText)
  // Keep the saved rate when editing in the same currency, so old costs don't shift.
  const rate = existing && existing.currency === currency ? existing.php_rate : rateFor(currency)
  const shares = Object.entries(picked).map(([user_id, t]) => ({
    user_id,
    share: mode === 'equal' ? 1 : parseAmount(t) ?? 0,
  })).filter(s => s.share > 0)
  const owed = useMemo(
    () => (amount && rate ? owedBy({ amount, php_rate: rate, split_mode: mode, shares }) : {}),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [amount, rate, mode, JSON.stringify(shares)],
  )
  const assigned = shares.reduce((a, s) => a + s.share, 0)

  const roundDay = days.find(d => d.date === spentOn)?.round
  const teeGroup = roundDay ? sheet.groupOf(roundDay.no, me) : null

  const setAll = (ids: string[]) =>
    setPicked(Object.fromEntries(ids.map(i => [i, mode === 'exact' ? '' : '1'])))
  const toggle = (uid: string) =>
    setPicked(p => {
      const n = { ...p }
      if (uid in n) delete n[uid]
      else n[uid] = mode === 'exact' ? '' : '1'
      return n
    })
  const changeMode = (m: SplitMode) => {
    setMode(m)
    // Start amounts empty and shares at 1, keeping who's in.
    setPicked(p => Object.fromEntries(Object.keys(p).map(k => [k, m === 'exact' ? '' : '1'])))
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    const problem = problemWith({ description, amount, shares, split_mode: mode })
      ?? (rate ? null : `There’s no ${currency} rate saved on this phone yet. Enter it in pesos, or open Currency once with signal.`)
    if (problem) return setError(problem)
    setBusy(true)
    setError(null)
    try {
      await ledger.saveExpense({
        id: existing?.id ?? newId(),
        description: description.trim(),
        category, amount: Math.round(amount! * 100) / 100, currency, php_rate: rate!,
        paid_by: paidBy, spent_on: spentOn, split_mode: mode,
        created_by: existing?.created_by ?? me, created_at: existing?.created_at ?? new Date().toISOString(),
        shares,
      })
      nav('/costs', { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  const remove = async () => {
    if (!existing || !confirm(`Delete “${existing.description}”? Everyone’s balances will change.`)) return
    setBusy(true)
    try {
      await ledger.removeExpense(existing.id)
      nav('/costs', { replace: true })
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }

  const per = (uid: string) => (owed[uid] && rate ? money(owed[uid] / 100 / rate, currency) : '')
  const people = [...members].sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : nameOf(a).localeCompare(nameOf(b))))

  return (
    <div className="page costform">
      <BackLink />
      <header className="pagehead"><h1>{existing ? (canEdit ? 'Edit cost' : 'Cost') : 'Add a cost'}</h1></header>
      {!canEdit && <p className="muted">Only the person who added this, the person who paid, or an admin can change it.</p>}

      <form className="form" onSubmit={submit}>
        <fieldset disabled={!canEdit || busy} className="costfields">
          <label>What was it?
            <input required maxLength={120} placeholder="e.g. Dinner at the clubhouse" value={description} onChange={e => setDescription(e.target.value)} />
          </label>

          <div className="costamount">
            <label htmlFor="amount">Amount</label>
            <div className="seg small" role="radiogroup" aria-label="Currency">
              {CURRENCIES.map(c => (
                <button type="button" key={c} role="radio" aria-checked={currency === c} className={currency === c ? 'on' : ''} onClick={() => setCurrency(c)}>
                  {SYMBOL[c]} {c}
                </button>
              ))}
            </div>
            <div className="fxamount"><div>
              <i aria-hidden="true">{SYMBOL[currency]}</i>
              <input id="amount" inputMode="decimal" autoComplete="off" placeholder="0" value={amountText}
                onChange={e => setAmountText(e.target.value.replace(/[^\d.,]/g, ''))} />
            </div></div>
            {currency !== 'PHP' && amount && rate ? <small className="muted">≈ {money(amount * rate, 'PHP')} at {money(rate, 'PHP')} per {currency}</small> : null}
          </div>

          <div className="catpick" role="radiogroup" aria-label="Category">
            {CATEGORIES.map(c => (
              <button type="button" key={c} role="radio" aria-checked={category === c} className={category === c ? 'on' : ''} onClick={() => setCategory(c)}>
                <Icon name={CAT_ICON[c]} size={18} />{c}
              </button>
            ))}
          </div>

          <div className="grid2">
            <label>Paid by
              <select value={paidBy} onChange={e => setPaidBy(e.target.value)}>
                {people.map(m => <option key={m.id} value={m.id}>{m.id === me ? 'You' : nameOf(m)}</option>)}
                {!byId[paidBy] && <option value={paidBy}>Someone</option>}
              </select>
            </label>
            <label>Date
              <input type="date" required value={spentOn} onChange={e => setSpentOn(e.target.value)} />
            </label>
          </div>

          <div className="splithead">
            <span className="lbl">Split</span>
            <div className="seg small" role="radiogroup" aria-label="How to split">
              {MODES.map(([m, label]) => (
                <button type="button" key={m} role="radio" aria-checked={mode === m} className={mode === m ? 'on' : ''} onClick={() => changeMode(m)}>{label}</button>
              ))}
            </div>
            <div className="quickpick">
              <button type="button" className="btn sm" onClick={() => setAll(members.map(m => m.id))}>Everyone</button>
              {teeGroup && <button type="button" className="btn sm" onClick={() => setAll(teeGroup.players)}>My tee group</button>}
              <button type="button" className="btn sm ghost" onClick={() => setAll([])}>Clear</button>
            </div>
          </div>

          <ul className="splitlist card">
            {people.map(m => {
              const on = m.id in picked
              return (
                <li key={m.id} className={on ? 'on' : ''}>
                  <label className="check">
                    <input type="checkbox" checked={on} onChange={() => toggle(m.id)} />
                    {m.id === me ? 'You' : nameOf(m)}
                  </label>
                  {on && mode === 'shares' && (
                    <span className="stepper">
                      <button type="button" aria-label={`Fewer shares for ${nameOf(m)}`} onClick={() => setPicked(p => ({ ...p, [m.id]: String(Math.max(0.5, (parseAmount(p[m.id]) ?? 1) - 0.5)) }))}><Icon name="minus" size={16} /></button>
                      <b>{picked[m.id]}</b>
                      <button type="button" aria-label={`More shares for ${nameOf(m)}`} onClick={() => setPicked(p => ({ ...p, [m.id]: String((parseAmount(p[m.id]) ?? 1) + 0.5) }))}><Icon name="plus" size={16} /></button>
                    </span>
                  )}
                  {on && mode === 'exact' && (
                    <input className="splitinput" inputMode="decimal" placeholder="0" aria-label={`Amount for ${nameOf(m)}`} value={picked[m.id]}
                      onChange={e => setPicked(p => ({ ...p, [m.id]: e.target.value.replace(/[^\d.,]/g, '') }))} />
                  )}
                  {on && mode !== 'exact' && <span className="splitper">{per(m.id)}</span>}
                </li>
              )
            })}
          </ul>
          {mode === 'exact' && amount ? (
            <p className={`fine ${Math.abs(assigned - amount) > 0.01 ? 'warn' : 'muted'}`}>
              {Math.abs(assigned - amount) <= 0.01
                ? 'Adds up to the total.'
                : assigned < amount
                  ? `${money(amount - assigned, currency)} still to assign`
                  : `${money(assigned - amount, currency)} more than the total`}
            </p>
          ) : null}
        </fieldset>

        {error && <p className="error" role="alert">{error}</p>}
        {canEdit && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn primary" disabled={busy}>{existing ? 'Save changes' : 'Add cost'}</button>
            {existing && <button type="button" className="btn danger" disabled={busy} onClick={remove}>Delete</button>}
          </div>
        )}
      </form>
    </div>
  )
}
