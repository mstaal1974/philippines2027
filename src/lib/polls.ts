import { useEffect, useState } from 'react'
import { supabase } from './supabase'

export type Poll = { id: number; question: string; multi: boolean; closed: boolean; created_by: string; created_at: string }
export type PollOption = { id: number; poll_id: number; label: string; position: number }
export type PollVote = { poll_id: number; option_id: number; user_id: string }

export function usePolls() {
  const [polls, setPolls] = useState<Poll[]>([])
  const [options, setOptions] = useState<PollOption[]>([])
  const [votes, setVotes] = useState<PollVote[]>([])
  const [loaded, setLoaded] = useState(false)

  const load = async () => {
    const [p, o, v] = await Promise.all([
      supabase.from('polls').select('*').order('created_at', { ascending: false }),
      supabase.from('poll_options').select('*').order('position'),
      supabase.from('poll_votes').select('poll_id, option_id, user_id'),
    ])
    setPolls((p.data as Poll[] | null) ?? [])
    setOptions((o.data as PollOption[] | null) ?? [])
    setVotes((v.data as PollVote[] | null) ?? [])
    setLoaded(true)
  }

  useEffect(() => {
    load()
    const ch = supabase
      .channel(`polls-${Math.random().toString(36).slice(2)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'polls' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_options' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'poll_votes' }, load)
      .subscribe()
    return () => {
      supabase.removeChannel(ch)
    }
  }, [])

  const vote = async (poll: Poll, optionId: number, userId: string) => {
    const mine = votes.filter(v => v.poll_id === poll.id && v.user_id === userId)
    const already = mine.some(v => v.option_id === optionId)
    // Optimistic update so taps feel instant.
    setVotes(vs => {
      let next = vs
      if (already) return vs.filter(v => !(v.poll_id === poll.id && v.user_id === userId && v.option_id === optionId))
      if (!poll.multi) next = vs.filter(v => !(v.poll_id === poll.id && v.user_id === userId))
      return [...next, { poll_id: poll.id, option_id: optionId, user_id: userId }]
    })
    if (already) {
      await supabase.from('poll_votes').delete().match({ poll_id: poll.id, option_id: optionId, user_id: userId })
    } else {
      if (!poll.multi && mine.length) await supabase.from('poll_votes').delete().match({ poll_id: poll.id, user_id: userId })
      const { error } = await supabase.from('poll_votes').insert({ poll_id: poll.id, option_id: optionId })
      if (error) load()
    }
  }

  return { polls, options, votes, loaded, vote, reload: load }
}

export type PollsApi = ReturnType<typeof usePolls>

/** Create a poll with its options and post it into the chat. Returns the chat message id. */
export async function createPoll(question: string, labels: string[], multi: boolean) {
  const { data: poll, error } = await supabase.from('polls').insert({ question, multi }).select().single()
  if (error) throw error
  const { error: oe } = await supabase
    .from('poll_options')
    .insert(labels.map((label, i) => ({ poll_id: poll.id, label, position: i })))
  if (oe) throw oe
  const { data: msg, error: me } = await supabase.from('messages').insert({ poll_id: poll.id }).select('id').single()
  if (me) throw me
  return msg.id as number
}
