import { beforeEach, describe, expect, it, vi } from 'vitest'

const upsert = vi.fn()
vi.mock('./supabase', () => ({ supabase: { from: () => ({ upsert }) } }))

const store: Record<string, string> = {}
globalThis.localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => void (store[k] = v),
} as Storage

const { saveScore, pendingScores, flushScores } = await import('./scoreQueue')
const row = (hole: number, strokes: number) => ({
  player_id: 'p1', round_no: 1, hole, strokes, entered_by: 'p1', updated_at: new Date().toISOString(),
})

describe('score queue', () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k]
    upsert.mockReset()
  })

  it('clears a score once the server accepts it', async () => {
    upsert.mockResolvedValue({ error: null })
    expect(await saveScore(row(1, 4))).toBe(true)
    expect(pendingScores()).toHaveLength(0)
  })

  it('keeps a score on this phone when sending fails, then sends it on retry', async () => {
    upsert.mockResolvedValueOnce({ error: { message: 'offline' } })
    expect(await saveScore(row(1, 4))).toBe(false)
    expect(pendingScores()).toHaveLength(1)
    upsert.mockResolvedValue({ error: null })
    expect(await flushScores()).toBe(true)
    expect(pendingScores()).toHaveLength(0)
  })

  it('keeps only the latest entry for a hole', async () => {
    upsert.mockResolvedValue({ error: { message: 'offline' } })
    await saveScore(row(2, 5))
    await saveScore(row(2, 6))
    expect(pendingScores().map(r => r.strokes)).toEqual([6])
  })

  it('also sends a score entered while an earlier send is in flight', async () => {
    let release!: () => void
    upsert.mockImplementationOnce(() => new Promise(r => (release = () => r({ error: null }))))
    upsert.mockResolvedValue({ error: null })
    const first = saveScore(row(3, 4))
    const second = saveScore(row(4, 3))
    release()
    expect(await first).toBe(true)
    expect(await second).toBe(true)
    expect(pendingScores()).toHaveLength(0)
  })
})
