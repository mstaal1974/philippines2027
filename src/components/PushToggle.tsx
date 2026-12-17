import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { pushState, enablePush, disablePush, type PushState } from '../lib/push'

const help: Record<PushState, string> = {
  unsupported: 'This browser can’t receive notifications.',
  'needs-install': 'On iPhone, first add the app to your Home Screen (Share → Add to Home Screen), then open it from there and turn notifications on.',
  unconfigured: 'Notifications aren’t set up on the server yet (VAPID keys missing).',
  denied: 'Notifications are blocked. Allow them for this site in your phone’s settings, then come back.',
  off: 'Get a buzz for new chat messages and when tee times are posted.',
  on: 'You’ll get chat messages and tee times on this device.',
}

export default function PushToggle() {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    pushState().then(setState)
  }, [])

  if (!state) return null
  const toggle = async () => {
    setBusy(true)
    setError(null)
    try {
      setState(state === 'on' ? await disablePush() : await enablePush())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel pushpanel">
      <div className="row gap">
        <h2 className="h-sm grow row" style={{ margin: 0, gap: 8 }}><Icon name="bell" size={20} />Notifications</h2>
        {(state === 'on' || state === 'off') && (
          <button className={`btn sm ${state === 'on' ? 'ghost' : 'primary'}`} onClick={toggle} disabled={busy}>
            {busy ? '…' : state === 'on' ? 'Turn off' : 'Turn on'}
          </button>
        )}
      </div>
      <p className="muted small">{help[state]}</p>
      {error && <p className="error small">{error}</p>}
    </section>
  )
}
