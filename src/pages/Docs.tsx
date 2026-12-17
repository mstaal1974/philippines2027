import { useEffect, useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useMembers, nameOf } from '../lib/members'
import { BackLink } from '../components/BackLink'

type Doc = { id: number; title: string; category: string; path: string; is_private: boolean; uploaded_by: string; created_at: string }
const CATEGORIES = ['Flights', 'Hotels', 'Golf', 'Transport', 'Other'] as const
const icon: Record<string, string> = { Flights: 'plane', Hotels: 'bed', Golf: 'flag', Transport: 'car', Other: 'doc' }

export default function Docs() {
  const { session } = useAuth()
  const { me, byId } = useMembers()
  const uid = session!.user.id
  const [docs, setDocs] = useState<Doc[]>([])
  const [loaded, setLoaded] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState<string>('Hotels')
  const [isPrivate, setIsPrivate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<string | null>(null)

  const load = async () => {
    const { data } = await supabase.from('documents').select('*').order('created_at', { ascending: false })
    setDocs((data as Doc[] | null) ?? [])
    setLoaded(true)
  }
  useEffect(() => {
    load()
  }, [])

  const upload = async (e: FormEvent) => {
    e.preventDefault()
    if (!file) return
    if (file.size > 10 * 1024 * 1024) return setStatus('That file is over 10 MB.')
    setBusy(true)
    setStatus('Uploading…')
    const safe = file.name.replace(/[^\w.\-]+/g, '_').slice(-80)
    const path = `${isPrivate ? `private/${uid}` : 'shared'}/${Date.now()}-${safe}`
    const up = await supabase.storage.from('documents').upload(path, file, { contentType: file.type })
    if (up.error) {
      setBusy(false)
      return setStatus(up.error.message)
    }
    const { error } = await supabase
      .from('documents')
      .insert({ title: title.trim() || file.name, category, path, is_private: isPrivate })
    setBusy(false)
    if (error) {
      await supabase.storage.from('documents').remove([path])
      return setStatus(error.message)
    }
    setStatus('Uploaded.')
    setFile(null)
    setTitle('')
    ;(document.getElementById('docfile') as HTMLInputElement | null)?.form?.reset()
    load()
  }

  const open = async (d: Doc) => {
    // Open the tab first (synchronously) so phones don't block it as a pop-up.
    const win = window.open('', '_blank')
    const { data, error } = await supabase.storage.from('documents').createSignedUrl(d.path, 60 * 10)
    if (error || !data) {
      win?.close()
      return setStatus(error?.message ?? 'Could not open file.')
    }
    if (win) win.location.href = data.signedUrl
    else window.location.href = data.signedUrl
  }

  const remove = async (d: Doc) => {
    if (!confirm(`Delete “${d.title}”?`)) return
    await supabase.storage.from('documents').remove([d.path])
    const { error } = await supabase.from('documents').delete().eq('id', d.id)
    if (error) setStatus(error.message)
    load()
  }

  return (
    <div className="page">
      <BackLink />
      <header className="pagehead"><h1>Documents</h1></header>
      <p className="muted small">Booking confirmations, vouchers and anything else the group needs. Only signed-in members can open them.</p>

      {CATEGORIES.map(cat => {
        const list = docs.filter(d => d.category === cat)
        if (!list.length) return null
        return (
          <section className="panel" key={cat}>
            <h2 className="h-sm row" style={{ gap: 8 }}><Icon name={icon[cat]} size={20} />{cat}</h2>
            <ul className="people">
              {list.map(d => (
                <li key={d.id}>
                  <button className="grow link left" onClick={() => open(d)}>
                    <b>{d.title}</b>{d.is_private && <small className="badge">Only me</small>}
                    <br />
                    <small className="muted">{nameOf(byId[d.uploaded_by])} · {new Date(d.created_at).toLocaleDateString()}</small>
                  </button>
                  {(d.uploaded_by === uid || (me?.is_admin && !d.is_private)) && (
                    <button className="btn sm ghost" onClick={() => remove(d)} aria-label={`Delete ${d.title}`}>Delete</button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {loaded && docs.length === 0 && <p className="empty muted">No documents yet.</p>}

      <form className="panel form" onSubmit={upload}>
        <h2 className="h-sm">Add a document</h2>
        <input id="docfile" type="file" required accept="application/pdf,image/*"
          onChange={e => {
            const f = e.target.files?.[0] ?? null
            setFile(f)
            if (f && !title) setTitle(f.name.replace(/\.[^.]+$/, ''))
          }} />
        <label htmlFor="dtitle">Title</label>
        <input id="dtitle" maxLength={120} placeholder="e.g. Central Park Tower booking" value={title} onChange={e => setTitle(e.target.value)} />
        <label htmlFor="dcat">Category</label>
        <select id="dcat" value={category} onChange={e => setCategory(e.target.value)}>
          {CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
        <label className="check">
          <input type="checkbox" checked={isPrivate} onChange={e => setIsPrivate(e.target.checked)} /> Only me (e.g. my e-ticket)
        </label>
        <button className="btn primary" disabled={busy || !file}>{busy ? 'Uploading…' : 'Upload'}</button>
        {status && <p className="muted small" role="status">{status}</p>}
      </form>
    </div>
  )
}
