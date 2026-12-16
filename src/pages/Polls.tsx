import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { usePolls, createPoll } from '../lib/polls'
import { notify } from '../lib/push'
import PollCard from '../components/PollCard'
import { BackLink } from '../components/BackLink'

export default function Polls() {
  const api = usePolls()
  const nav = useNavigate()
  const [question, setQuestion] = useState('')
  const [opts, setOpts] = useState(['', ''])
  const [multi, setMulti] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const labels = opts.map(o => o.trim()).filter(Boolean)
    if (labels.length < 2) return setError('Add at least two options.')
    setBusy(true)
    setError(null)
    try {
      const messageId = await createPoll(question.trim(), labels, multi)
      notify({ type: 'message', messageId }).catch(() => {})
      nav('/chat')
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }

  return (
    <div className="page">
      <BackLink />
      <header className="pagehead"><h1>Polls</h1></header>

      <form className="panel form" onSubmit={submit}>
        <h2 className="h-sm">New poll</h2>
        <label htmlFor="pq">Question</label>
        <input id="pq" required maxLength={200} placeholder="e.g. Club Atlantis or Club XS?" value={question}
          onChange={e => setQuestion(e.target.value)} />
        <label>Options</label>
        {opts.map((o, i) => (
          <input key={i} maxLength={80} placeholder={`Option ${i + 1}`} value={o}
            onChange={e => setOpts(os => os.map((x, j) => (j === i ? e.target.value : x)))} />
        ))}
        {opts.length < 6 && (
          <button type="button" className="link left" onClick={() => setOpts(os => [...os, ''])}>+ Add option</button>
        )}
        <label className="check">
          <input type="checkbox" checked={multi} onChange={e => setMulti(e.target.checked)} /> Allow more than one choice
        </label>
        {error && <p className="error">{error}</p>}
        <button className="btn primary" disabled={busy}>{busy ? 'Posting…' : 'Post to group chat'}</button>
      </form>

      {api.polls.length > 0 && <h2 className="h-sm">All polls</h2>}
      {api.polls.map(p => (
        <div className="panel" key={p.id}>
          <PollCard pollId={p.id} api={api} />
        </div>
      ))}
    </div>
  )
}
