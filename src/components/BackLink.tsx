import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'

export function BackLink({ label = 'Back' }: { label?: string }) {
  const nav = useNavigate()
  return (
    <button className="backlink" onClick={() => (window.history.length > 1 ? nav(-1) : nav('/'))}>
      <Icon name="left" size={18} /> {label}
    </button>
  )
}
