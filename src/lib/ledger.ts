import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'

/**
 * Shared costs. Pure sums live at the top (and are unit tested); the data hook
 * and the offline save queue are below.
 *
 * Every amount is turned into peso centavos (whole numbers) before adding up,
 * so balances never drift by a fraction of a cent.
 */

export const CURRENCIES = ['PHP', 'AUD', 'INR'] as const
export type Currency = (typeof CURRENCIES)[number]
export const CATEGORIES = ['Golf', 'Food', 'Drinks', 'Transport', 'Accommodation', 'Tips', 'Other'] as const
export type Category = (typeof CATEGORIES)[number]
export type SplitMode = 'equal' | 'shares' | 'exact'

export type Share = { user_id: string; share: number }
export type Expense = {
  id: string
  description: string
  category: Category
  amount: number
  currency: Currency
  php_rate: number // pesos per 1 unit of currency
  paid_by: string
  spent_on: string
  split_mode: SplitMode
  created_by: string
  created_at: string
  shares: Share[]
  pending?: boolean // saved on this phone, not sent yet
}
export type Settlement = {
  id: string
  from_user: string
  to_user: string
  amount: number
  currency: Currency
  php_rate: number
  created_by: string
  created_at: string
  pending?: boolean
}
export type Transfer = { from: string; to: string; cents: number } // peso centavos

/** Amount in peso centavos. */
export const toCents = (amount: number, phpRate: number) => Math.round(amount * phpRate * 100)

/**
 * How much each person owes for one cost, in peso centavos. Leftover centavos
 * from rounding go one each to the first people, so it always adds up exactly.
 */
export function owedBy(e: Pick<Expense, 'amount' | 'php_rate' | 'split_mode' | 'shares'>): Record<string, number> {
  const total = toCents(e.amount, e.php_rate)
  const people = e.shares.filter(s => s.share > 0)
  if (people.length === 0) return {}
  const weights = people.map(s => (e.split_mode === 'equal' ? 1 : s.share))
  const sum = weights.reduce((a, b) => a + b, 0)
  const raw = weights.map(w => (total * w) / sum)
  const out = raw.map(Math.floor)
  let left = total - out.reduce((a, b) => a + b, 0)
  // Hand out the remainder to whoever lost most to rounding.
  const order = raw.map((r, i) => [r - out[i], i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  for (let k = 0; left > 0; k = (k + 1) % order.length, left--) out[order[k][1]]++
  return Object.fromEntries(people.map((s, i) => [s.user_id, out[i]]))
}

/** Each person's position in peso centavos: above zero they're owed, below zero they owe. */
export function balances(expenses: Expense[], settlements: Settlement[]): Record<string, number> {
  const b: Record<string, number> = {}
  const add = (id: string, c: number) => (b[id] = (b[id] ?? 0) + c)
  for (const e of expenses) {
    add(e.paid_by, toCents(e.amount, e.php_rate))
    for (const [id, c] of Object.entries(owedBy(e))) add(id, -c)
  }
  for (const s of settlements) {
    const c = toCents(s.amount, s.php_rate)
    add(s.from_user, c)
    add(s.to_user, -c)
  }
  return b
}

/**
 * The fewest repayments that square everyone up: the biggest debtor pays the
 * biggest creditor, and so on. Differences under a peso are ignored.
 */
export function settleUp(b: Record<string, number>): Transfer[] {
  const owe = Object.entries(b).filter(([, c]) => c <= -100).map(([id, c]) => ({ id, c: -c }))
  const owed = Object.entries(b).filter(([, c]) => c >= 100).map(([id, c]) => ({ id, c }))
  const out: Transfer[] = []
  const big = (a: { c: number; id: string }, z: { c: number; id: string }) => z.c - a.c || a.id.localeCompare(z.id)
  for (;;) {
    owe.sort(big)
    owed.sort(big)
    const d = owe[0], cr = owed[0]
    if (!d || !cr || d.c < 100 || cr.c < 100) break
    const c = Math.min(d.c, cr.c)
    out.push({ from: d.id, to: cr.id, cents: c })
    d.c -= c
    cr.c -= c
  }
  return out
}

/** Checks a draft before saving. Returns a message to show, or null when it's fine. */
export function problemWith(d: { description: string; amount: number | null; shares: Share[]; split_mode: SplitMode }): string | null {
  if (!d.description.trim()) return 'Add a short description.'
  if (!d.amount || d.amount <= 0) return 'Enter the amount.'
  if (d.shares.length === 0) return 'Pick at least one person to split with.'
  if (d.split_mode === 'exact') {
    const sum = d.shares.reduce((a, s) => a + s.share, 0)
    if (Math.abs(sum - d.amount) > 0.01) return `The amounts add up to ${sum.toFixed(2)}, not ${d.amount.toFixed(2)}.`
  }
  return null
}

// ───────────── Offline queue ─────────────
// A save that can't reach the server waits here and is retried, like scores.

type Job =
  | { kind: 'expense'; expense: Expense }
  | { kind: 'settlement'; settlement: Settlement }
const STORE = 'pending-ledger'
const listeners = new Set<() => void>()

function readJobs(): Job[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '[]')
  } catch {
    return []
  }
}
function writeJobs(q: Job[]) {
  localStorage.setItem(STORE, JSON.stringify(q))
  listeners.forEach(l => l())
}
const jobId = (j: Job) => (j.kind === 'expense' ? j.expense.id : j.settlement.id)

async function send(j: Job) {
  if (j.kind === 'expense') {
    const { shares, pending: _p, created_by: _c, created_at: _a, ...e } = j.expense
    return supabase.rpc('save_expense', { e, shares })
  }
  const { pending: _p, created_by: _c, created_at: _a, ...s } = j.settlement
  // Same id twice means it already went through.
  return supabase.from('settlements').upsert(s, { onConflict: 'id', ignoreDuplicates: true })
}

let flushing: Promise<void> | null = null
export function flushLedger(): Promise<void> {
  if (flushing) return flushing
  flushing = (async () => {
    for (const j of readJobs()) {
      const { error } = await send(j)
      // A network failure has no status; stop and try later. A refusal (e.g. no permission)
      // would never succeed, so drop it rather than retry forever.
      if (error && !(error as { code?: string }).code) return
      writeJobs(readJobs().filter(x => jobId(x) !== jobId(j)))
    }
  })().finally(() => (flushing = null))
  return flushing
}

/** Saves now if possible, otherwise keeps it on the phone. Throws only on a real refusal. */
async function enqueue(j: Job) {
  writeJobs([...readJobs().filter(x => jobId(x) !== jobId(j)), j])
  const { error } = await send(j)
  if (!error) return writeJobs(readJobs().filter(x => jobId(x) !== jobId(j)))
  const code = (error as { code?: string }).code
  if (code) {
    writeJobs(readJobs().filter(x => jobId(x) !== jobId(j)))
    // Missing table or function: the database update hasn't been run yet.
    if (['PGRST202', 'PGRST205', '42P01', '42883'].includes(code))
      throw new Error('Costs aren’t set up on the server yet. An admin needs to run supabase/migrations/0005_expenses.sql.')
    throw new Error(error.message)
  }
  // No code means no connection: it stays queued.
}

if (typeof window !== 'undefined') window.addEventListener('online', () => void flushLedger())

// ───────────── Data ─────────────

export function useLedger() {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [settlements, setSettlements] = useState<Settlement[]>([])
  const [jobs, setJobs] = useState<Job[]>(readJobs)
  const [loaded, setLoaded] = useState(false)

  const load = useCallback(async () => {
    const [e, s] = await Promise.all([
      supabase.from('expenses').select('*, shares:expense_shares(user_id, share)')
        .order('spent_on', { ascending: false }).order('created_at', { ascending: false }),
      supabase.from('settlements').select('*').order('created_at', { ascending: false }),
    ])
    if (e.data) setExpenses((e.data as Expense[]).map(x => ({ ...x, amount: Number(x.amount), php_rate: Number(x.php_rate), shares: x.shares.map(s => ({ ...s, share: Number(s.share) })) })))
    if (s.data) setSettlements((s.data as Settlement[]).map(x => ({ ...x, amount: Number(x.amount), php_rate: Number(x.php_rate) })))
    setLoaded(true)
  }, [])

  useEffect(() => {
    load()
    flushLedger().then(load)
    const sync = () => setJobs(readJobs())
    listeners.add(sync)
    const ch = supabase
      .channel(`ledger-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_shares' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements' }, load)
      .subscribe()
    return () => {
      listeners.delete(sync)
      supabase.removeChannel(ch)
    }
  }, [load])

  // Show queued saves straight away, in place of any older copy from the server.
  const queuedE = jobs.flatMap(j => (j.kind === 'expense' ? [{ ...j.expense, pending: true }] : []))
  const queuedS = jobs.flatMap(j => (j.kind === 'settlement' ? [{ ...j.settlement, pending: true }] : []))
  const allE = [...queuedE, ...expenses.filter(e => !queuedE.some(q => q.id === e.id))]
    .sort((a, b) => b.spent_on.localeCompare(a.spent_on) || b.created_at.localeCompare(a.created_at))
  const allS = [...queuedS, ...settlements.filter(s => !queuedS.some(q => q.id === s.id))]

  const saveExpense = async (e: Expense) => {
    await enqueue({ kind: 'expense', expense: e })
    load()
  }
  const removeExpense = async (id: string) => {
    const { error } = await supabase.from('expenses').delete().eq('id', id)
    if (error) throw new Error(error.message)
    load()
  }
  const recordSettlement = async (s: Settlement) => {
    await enqueue({ kind: 'settlement', settlement: s })
    load()
  }
  const removeSettlement = async (id: string) => {
    const { error } = await supabase.from('settlements').delete().eq('id', id)
    if (error) throw new Error(error.message)
    load()
  }

  return { expenses: allE, settlements: allS, loaded, pending: jobs.length, saveExpense, removeExpense, recordSettlement, removeSettlement }
}

export const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
        const r = (Math.random() * 16) | 0
        return (c === 'x' ? r : (r & 3) | 8).toString(16)
      })
