import { Mark, mergeAttributes, type Editor } from '@tiptap/core'

// Markdown has no text colour, so it's written as <span style="color: …">, which
// Obsidian, Typora and VS Code show. Each colour is written with the hex here,
// and the page draws it from the theme so it stays readable in the dark.
export const TEXT_COLORS = [
  { id: 'gray', label: 'Grey', hex: '#7d7a75' },
  { id: 'brown', label: 'Brown', hex: '#9a6a4f' },
  { id: 'orange', label: 'Orange', hex: '#d46b08' },
  { id: 'yellow', label: 'Yellow', hex: '#b88a0b' },
  { id: 'green', label: 'Green', hex: '#3f8a5a' },
  { id: 'blue', label: 'Blue', hex: '#2f7bbd' },
  { id: 'purple', label: 'Purple', hex: '#8a5cc2' },
  { id: 'pink', label: 'Pink', hex: '#c2417f' },
  { id: 'red', label: 'Red', hex: '#d0453f' }
] as const

export type TextColor = (typeof TEXT_COLORS)[number]['id']

export const isTextColor = (value: unknown): value is TextColor => TEXT_COLORS.some((color) => color.id === value)

export const textColorHex = (color: TextColor) => TEXT_COLORS.find((entry) => entry.id === color)?.hex ?? TEXT_COLORS[0].hex

export const textColorOfHex = (hex: string): TextColor | null =>
  TEXT_COLORS.find((entry) => entry.hex === hex.toLowerCase())?.id ?? null

export const setTextColor = (editor: Editor, color: TextColor) =>
  editor.chain().focus().setMark('textColor', { color }).run()

export const removeTextColor = (editor: Editor) => editor.chain().focus().unsetMark('textColor').run()

export const TextColorMark = Mark.create({
  name: 'textColor',

  addAttributes() {
    return {
      color: {
        default: TEXT_COLORS[0].id,
        parseHTML: (element: HTMLElement) => element.getAttribute('data-text-color'),
        renderHTML: (attrs: { color?: string }) => ({ 'data-text-color': attrs.color })
      }
    }
  },

  // Only colours copied from Notaboek. Another app's colour couldn't be written back.
  parseHTML() {
    return [
      {
        tag: 'span[data-text-color]',
        getAttrs: (element: HTMLElement) => (isTextColor(element.getAttribute('data-text-color')) ? null : false)
      }
    ]
  },

  renderHTML({ HTMLAttributes }) {
    return ['span', mergeAttributes(HTMLAttributes), 0]
  }
})
