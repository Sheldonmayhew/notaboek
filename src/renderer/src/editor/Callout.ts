import { Node, mergeAttributes } from '@tiptap/core'

// The kinds GitHub understands as `> [!KIND]`, so callouts stay portable. Each
// kind has its own colour, so picking a colour picks the kind.
export const CALLOUT_KINDS = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'] as const
export type CalloutKind = (typeof CALLOUT_KINDS)[number]

export const CALLOUT_COLORS: Record<CalloutKind, string> = {
  NOTE: 'Blue',
  TIP: 'Green',
  IMPORTANT: 'Purple',
  WARNING: 'Yellow',
  CAUTION: 'Red'
}

export const CALLOUT_ICONS: Record<CalloutKind, string> = {
  NOTE: '📝',
  TIP: '💡',
  IMPORTANT: '📌',
  WARNING: '⚠️',
  CAUTION: '🚨'
}

// The icon a callout shows: null for its kind's own, '' for none, or an emoji.
export type CalloutIcon = string | null

export const calloutIconOf = (kind: string, icon: CalloutIcon): string =>
  icon ?? CALLOUT_ICONS[kind as CalloutKind] ?? CALLOUT_ICONS.TIP

// One emoji, as people see it, so the hidden comment it's saved in stays intact.
export function firstEmoji(text: string): string {
  const trimmed = text.trim()
  if (!trimmed) return ''
  const [first] = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(trimmed)
  return first.segment.replace(/-->|[<>]/g, '')
}

// Asks the page for the callout menu, which needs React and so lives outside the node view.
export interface CalloutMenuRequest {
  anchor: HTMLElement
  getPos: () => number | undefined
}

export const CALLOUT_MENU_EVENT = 'notaboek-callout-menu'

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    callout: {
      setCallout: (kind?: CalloutKind) => ReturnType
    }
  }
}

export const Callout = Node.create({
  name: 'callout',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: 'TIP',
        parseHTML: (el) => el.getAttribute('data-kind') ?? 'TIP',
        renderHTML: (attrs) => ({ 'data-kind': attrs.kind })
      },
      icon: {
        default: null,
        // Pasted HTML can carry any value here, and it ends up in the file.
        parseHTML: (el) => {
          const icon = el.getAttribute('data-icon')
          return icon === null || icon === '' ? icon : firstEmoji(icon) || null
        },
        renderHTML: (attrs) => (attrs.icon === null ? {} : { 'data-icon': attrs.icon })
      }
    }
  },

  parseHTML() {
    return [{ tag: 'div[data-callout]' }]
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, { 'data-callout': '' }), 0]
  },

  addCommands() {
    return {
      setCallout:
        (kind = 'TIP') =>
        ({ commands }) =>
          commands.wrapIn(this.name, { kind })
    }
  },

  addKeyboardShortcuts() {
    return {
      // Backspace at the very start of a callout unwraps it, like any other block.
      Backspace: ({ editor }) => {
        const { $from, empty } = editor.state.selection
        if (!empty || $from.parentOffset !== 0) return false
        for (let depth = $from.depth - 1; depth > 0; depth--) {
          if ($from.index(depth) !== 0) return false
          if ($from.node(depth).type.name === this.name) return editor.commands.lift(this.name)
        }
        return false
      }
    }
  },

  addNodeView() {
    return ({ node, getPos, editor }) => {
      const dom = document.createElement('div')
      dom.className = 'callout'

      const icon = document.createElement('button')
      icon.className = 'callout-icon'
      icon.type = 'button'
      icon.contentEditable = 'false'
      icon.addEventListener('mousedown', (event) => event.preventDefault())
      icon.addEventListener('click', () => {
        if (!editor.isEditable) return
        const detail: CalloutMenuRequest = { anchor: icon, getPos }
        editor.view.dom.dispatchEvent(new CustomEvent(CALLOUT_MENU_EVENT, { detail }))
      })

      const draw = (attrs: { kind: string; icon: CalloutIcon }) => {
        dom.dataset.kind = attrs.kind
        const shown = calloutIconOf(attrs.kind, attrs.icon)
        if (shown) delete dom.dataset.noIcon
        else dom.dataset.noIcon = ''
        icon.textContent = shown
        icon.title = shown ? 'Change colour or icon' : 'Add an icon or change colour'
        icon.setAttribute('aria-label', icon.title)
      }
      draw(node.attrs as { kind: string; icon: CalloutIcon })

      const contentDOM = document.createElement('div')
      contentDOM.className = 'callout-body'
      dom.append(icon, contentDOM)

      return {
        dom,
        contentDOM,
        // Only the text is the document. Anything else touching the icon, such as
        // an assistive tool, would otherwise make the editor redraw the callout.
        ignoreMutation: (mutation) => mutation.type !== 'selection' && !contentDOM.contains(mutation.target),
        update: (updated) => {
          if (updated.type !== node.type) return false
          draw(updated.attrs as { kind: string; icon: CalloutIcon })
          return true
        }
      }
    }
  }
})
