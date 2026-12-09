import type { Editor } from '@tiptap/core'
import { useEditorState } from '@tiptap/react'
import { CircleSlash, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Popover } from '../components/Popover'
import {
  CALLOUT_COLORS,
  CALLOUT_ICONS,
  CALLOUT_KINDS,
  CALLOUT_MENU_EVENT,
  calloutIconOf,
  firstEmoji,
  type CalloutIcon,
  type CalloutMenuRequest
} from './Callout'

const EMOJIS = [
  '💡', '📝', '📌', '⚠️', '🚨', '✅', '❌', '❓',
  'ℹ️', '⭐', '🔥', '🚀', '🎯', '📣', '🔔', '🔒',
  '📅', '⏰', '📎', '🔗', '💬', '🧠', '🛠️', '🐛',
  '📊', '💰', '🎉', '👀', '👉', '🌱', '☕', '❤️'
]

interface CalloutMenuProps {
  editor: Editor
  // A .txt file keeps a callout's kind but has nowhere to keep a chosen icon.
  plainText: boolean
}

// The menu behind a callout's icon: its colour, which is its kind, and its icon.
export function CalloutMenu({ editor, plainText }: CalloutMenuProps) {
  const [request, setRequest] = useState<CalloutMenuRequest | null>(null)
  const [typed, setTyped] = useState('')

  useEffect(() => {
    const dom = editor.view.dom
    const open = (event: Event) => {
      const detail = (event as CustomEvent<CalloutMenuRequest>).detail
      setTyped('')
      setRequest((current) => (current?.anchor === detail.anchor ? null : detail))
    }
    dom.addEventListener(CALLOUT_MENU_EVENT, open)
    return () => dom.removeEventListener(CALLOUT_MENU_EVENT, open)
  }, [editor])

  const close = useCallback(() => setRequest(null), [])

  const attrs = useEditorState({
    editor,
    selector: ({ editor: current }) => {
      const pos = request?.getPos()
      const node = typeof pos === 'number' ? current.state.doc.nodeAt(pos) : null
      return node?.type.name === 'callout' ? { kind: node.attrs.kind as string, icon: node.attrs.icon as CalloutIcon } : null
    }
  })

  // The callout went away while the menu was open, perhaps undone.
  useEffect(() => {
    if (request && (!attrs || !request.anchor.isConnected)) setRequest(null)
  }, [request, attrs])

  if (!request || !attrs || !request.anchor.isConnected) return null

  const set = (name: 'kind' | 'icon', value: string | null) => {
    const pos = request.getPos()
    if (typeof pos !== 'number') return
    editor.view.dispatch(editor.state.tr.setNodeAttribute(pos, name, value))
  }

  const chooseIcon = (icon: CalloutIcon) => {
    set('icon', icon)
    close()
  }

  const applyTyped = (event: FormEvent) => {
    event.preventDefault()
    const emoji = firstEmoji(typed)
    if (emoji) chooseIcon(emoji)
  }

  const shown = calloutIconOf(attrs.kind, attrs.icon)

  return (
    <Popover anchor={request.anchor} className="callout-menu" onClose={close}>
      <div className="menu-label">Colour</div>
      <div className="callout-swatches">
        {CALLOUT_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            className="callout-swatch"
            data-kind={kind}
            data-active={attrs.kind === kind}
            title={`${CALLOUT_COLORS[kind]} (${kind.charAt(0)}${kind.slice(1).toLowerCase()})`}
            aria-label={`${CALLOUT_COLORS[kind]} callout`}
            aria-pressed={attrs.kind === kind}
            onClick={() => set('kind', kind)}
          />
        ))}
      </div>
      {!plainText && (
        <>
          <div className="menu-label">Icon</div>
          <div className="callout-emojis">
            {EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                className="callout-emoji"
                data-active={shown === emoji}
                aria-label={`Use ${emoji}`}
                onClick={() => chooseIcon(emoji)}
              >
                {emoji}
              </button>
            ))}
          </div>
          <form className="callout-emoji-input" onSubmit={applyTyped}>
            <input
              value={typed}
              placeholder="Type or paste an emoji (Win + .)"
              aria-label="Custom icon"
              onChange={(event) => setTyped(event.target.value)}
            />
          </form>
          <div className="menu-separator" />
          {attrs.icon !== null && (
            <button type="button" className="menu-item" onClick={() => chooseIcon(null)}>
              <RotateCcw size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Use the {CALLOUT_ICONS[attrs.kind as keyof typeof CALLOUT_ICONS]} icon</span>
            </button>
          )}
          <button type="button" className="menu-item" disabled={attrs.icon === ''} onClick={() => chooseIcon('')}>
            <CircleSlash size={18} strokeWidth={1.75} />
            <span className="menu-item-title">Remove icon</span>
          </button>
        </>
      )}
    </Popover>
  )
}
