import { describe, expect, it, vi } from 'vitest'

vi.mock('./supabase', () => ({ supabase: {} }))
globalThis.localStorage = { getItem: () => null, setItem: () => {} } as unknown as Storage
const { owedBy, balances, settleUp, problemWith } = await import('./ledger')

const base = { id: 'x', description: 'd', category: 'Food' as const, currency: 'PHP' as const, php_rate: 1, spent_on: '2027-02-21', created_by: 'a', created_at: '' }

describe('ledger', () => {
  it('splits equally and hands out leftover centavos', () => {
    const o = owedBy({ amount: 100, php_rate: 1, split_mode: 'equal', shares: ['a', 'b', 'c'].map(user_id => ({ user_id, share: 1 })) })
    expect(Object.values(o).sort()).toEqual([3333, 3333, 3334])
    expect(Object.values(o).reduce((x, y) => x + y)).toBe(10000)
  })
  it('splits by shares', () => {
    const o = owedBy({ amount: 300, php_rate: 1, split_mode: 'shares', shares: [{ user_id: 'a', share: 2 }, { user_id: 'b', share: 1 }] })
    expect(o).toEqual({ a: 20000, b: 10000 })
  })
  it('splits exact amounts in another currency', () => {
    const o = owedBy({ amount: 30, php_rate: 40, split_mode: 'exact', shares: [{ user_id: 'a', share: 10 }, { user_id: 'b', share: 20 }] })
    expect(o).toEqual({ a: 40000, b: 80000 })
  })
  it('works out balances with a repayment', () => {
    const e = { ...base, amount: 900, split_mode: 'equal' as const, paid_by: 'a', shares: ['a', 'b', 'c'].map(user_id => ({ user_id, share: 1 })) }
    const s = { id: 's', from_user: 'b', to_user: 'a', amount: 300, currency: 'PHP' as const, php_rate: 1, created_by: 'b', created_at: '' }
    expect(balances([e], [])).toEqual({ a: 60000, b: -30000, c: -30000 })
    expect(balances([e], [s])).toEqual({ a: 30000, b: 0, c: -30000 })
  })
  it('settles up in as few transfers as possible', () => {
    const t = settleUp({ a: 50000, b: 10000, c: -40000, d: -20000, e: 50 })
    expect(t).toEqual([{ from: 'c', to: 'a', cents: 40000 }, { from: 'd', to: 'a', cents: 10000 }, { from: 'd', to: 'b', cents: 10000 }])
    expect(settleUp({ a: 50, b: -50 })).toEqual([])
  })
  it('checks a draft', () => {
    expect(problemWith({ description: '', amount: 1, shares: [{ user_id: 'a', share: 1 }], split_mode: 'equal' })).toMatch(/description/)
    expect(problemWith({ description: 'x', amount: 10, shares: [{ user_id: 'a', share: 4 }], split_mode: 'exact' })).toMatch(/add up/)
    expect(problemWith({ description: 'x', amount: 10, shares: [{ user_id: 'a', share: 10 }], split_mode: 'exact' })).toBeNull()
  })
})
