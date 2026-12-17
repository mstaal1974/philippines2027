import { useEffect, useMemo, useState } from 'react'
import { supabase, type Score } from './supabase'
import { useMembers } from './members'
import { rounds } from '../data/courses'
import { cardTotals, courseHandicap } from './handicap'

/** Stableford leaders across all rounds, for summaries outside the Scores tab. */
export function useLeaders(limit = 3) {
  const { members } = useMembers()
  const [scores, setScores] = useState<Score[] | null>(null)

  useEffect(() => {
    supabase
      .from('scores')
      .select('player_id, round_no, hole, strokes')
      .then(({ data }) => setScores((data as Score[] | null) ?? []))
  }, [])

  const rows = useMemo(() => {
    if (!scores) return []
    return members
      .map(m => {
        let points = 0, played = 0
        for (const r of rounds) {
          const strokes = Array<number | null>(18).fill(null)
          scores.filter(s => s.player_id === m.id && s.round_no === r.no).forEach(s => (strokes[s.hole - 1] = s.strokes))
          const t = cardTotals(r.course, courseHandicap(m.handicap_index, r.course), strokes)
          points += t.points
          played += t.holesPlayed
        }
        return { m, points, played }
      })
      .filter(r => r.played > 0)
      .sort((a, b) => b.points - a.points)
      .slice(0, limit)
  }, [members, scores, limit])

  return { rows, loaded: scores != null }
}
