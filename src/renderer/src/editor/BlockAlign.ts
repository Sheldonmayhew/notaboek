import { Extension } from '@tiptap/core'
import type { EditorState } from '@tiptap/pm/state'

export const BLOCK_ALIGNMENTS = ['left', 'center', 'right'] as const
export type BlockAlignment = (typeof BLOCK_ALIGNMENTS)[number]

const ALIGNABLE = new Set(['paragraph', 'heading'])

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    blockAlign: {
      setBlockAlign: (align: BlockAlignment) => ReturnType
    }
  }
}

// Only text and headings at the top of the page can be aligned. Markdown writes
// alignment as a <div align> around the block, which can't go inside a list,
// quote or table cell without breaking it.
export function alignableAt(state: EditorState): boolean {
  const { $from } = state.selection
  return $from.depth === 1 && ALIGNABLE.has($from.parent.type.name)
}

export const alignmentAt = (state: EditorState): BlockAlignment =>
  (state.selection.$from.parent.attrs.align as BlockAlignment | null) ?? 'left'

export const BlockAlign = Extension.create({
  name: 'blockAlign',

  addGlobalAttributes() {
    return [
      {
        types: [...ALIGNABLE],
        attributes: {
          align: {
            default: null,
            parseHTML: (element: HTMLElement) => {
              const align = element.style.textAlign
              return align === 'center' || align === 'right' ? align : null
            },
            renderHTML: (attrs: { align?: string | null }) => (attrs.align ? { style: `text-align: ${attrs.align}` } : {})
          }
        }
      }
    ]
  },

  addCommands() {
    return {
      setBlockAlign:
        (align) =>
        ({ state, tr, dispatch }) => {
          const value = align === 'left' ? null : align
          const { from, to } = state.selection
          let changed = false
          state.doc.nodesBetween(from, to, (node, pos, parent) => {
            if (parent !== state.doc) return false
            if (ALIGNABLE.has(node.type.name) && node.attrs.align !== value) {
              if (dispatch) tr.setNodeAttribute(pos, 'align', value)
              changed = true
            }
            return false
          })
          return changed
        }
    }
  }
})
