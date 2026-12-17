import { useEffect, useRef } from 'react'

/** Trip favourites, one tap away. The phone keyboard still has the rest. */
export const EMOJI = [
  '👍', '😂', '🙌', '👏', '🔥', '🎉', '😎', '🤦', '😬', '🙏', '❤️', '💪',
  '⛳', '🏌️', '🏆', '🎯', '🍺', '🍻', '🍹', '🌴', '☀️', '✈️', '🚌', '💸',
]

/**
 * A small panel above the message box. It stays open so you can add several,
 * and closes on Escape or a tap outside it.
 */
export function EmojiPicker({ onPick, onClose }: { onPick: (e: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const away = (e: PointerEvent) => {
      const t = e.target as HTMLElement
      if (!ref.current?.contains(t) && !t.closest('[data-emoji-toggle]')) onClose()
    }
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
    }
  }, [onClose])
  return (
    <div ref={ref} className="emojipanel" role="dialog" aria-label="Add an emoji">
      {EMOJI.map(e => (
        // Mouse-down is cancelled so the message box keeps focus (and the phone keyboard stays put).
        <button key={e} type="button" aria-label={`Add ${e}`} onMouseDown={ev => ev.preventDefault()} onClick={() => onPick(e)}>
          {e}
        </button>
      ))}
    </div>
  )
}
