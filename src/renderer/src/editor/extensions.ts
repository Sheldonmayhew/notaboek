import { Extension, InputRule, type Editor } from '@tiptap/core'
import type { Node as PMNode, ResolvedPos } from '@tiptap/pm/model'
import { Plugin, Selection, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet } from '@tiptap/pm/view'
import { FindInPage } from './FindInPage'
import { MermaidDiagrams } from './Mermaid'
import { schemaExtensions, tableSchemaExtensions } from './schemaExtensions'
import { SlashCommand } from './SlashCommand'
import { MarkdownTableShape } from './tableActions'

const PLACEHOLDERS: Record<string, string> = {
  listItem: 'List',
  taskItem: 'To-do',
  blockquote: 'Empty quote',
  callout: 'Type something…'
}

const DEFAULT_PLACEHOLDER = "Write something, or press '/' for commands…"

function placeholderFor(block: PMNode, $anchor: ResolvedPos): string | null {
  if (block.type.name === 'heading') return `Heading ${block.attrs.level}`
  if (block.type.name !== 'paragraph') return null
  for (let depth = $anchor.depth - 1; depth > 0; depth--) {
    const hint = PLACEHOLDERS[$anchor.node(depth).type.name]
    if (hint) return hint
  }
  return DEFAULT_PLACEHOLDER
}

// Only the empty block holding the caret shows a hint, so it's worked out
// afresh for every state. Tiptap's own Placeholder updates its hints block by
// block and missed the one the caret had left, so after Enter and ArrowUp the
// hint stayed on the empty line.
const Placeholder = Extension.create({
  name: 'placeholder',

  addProseMirrorPlugins() {
    const { editor } = this
    return [
      new Plugin({
        props: {
          decorations: ({ doc, selection }) => {
            const { $anchor } = selection
            const block = $anchor.parent
            if (!editor.isEditable || !block.isTextblock || block.content.size > 0) return null
            const text = placeholderFor(block, $anchor)
            if (!text) return null
            const pos = $anchor.before()
            return DecorationSet.create(doc, [
              Decoration.node(pos, pos + block.nodeSize, { class: 'is-empty', 'data-placeholder': text })
            ])
          }
        }
      })
    ]
  }
})

const listItemAt = (editor: Editor) =>
  editor.isActive('taskItem') ? 'taskItem' : editor.isActive('listItem') ? 'listItem' : null

const inTable = (editor: Editor) => editor.isActive('tableCell') || editor.isActive('tableHeader')

// The browser's own versions stop at the last block it has drawn, which on a
// large page is nowhere near the end.
function moveTo(editor: Editor, target: Selection, extend: boolean): boolean {
  const { state, view } = editor
  const selection = extend ? TextSelection.between(state.selection.$anchor, target.$head) : target
  view.dispatch(state.tr.setSelection(selection).scrollIntoView())
  return true
}

const EditingKeys = Extension.create({
  name: 'editingKeys',

  addKeyboardShortcuts() {
    return {
      'Mod-Home': ({ editor }) => moveTo(editor, Selection.atStart(editor.state.doc), false),
      'Mod-End': ({ editor }) => moveTo(editor, Selection.atEnd(editor.state.doc), false),
      'Shift-Mod-Home': ({ editor }) => moveTo(editor, Selection.atStart(editor.state.doc), true),
      'Shift-Mod-End': ({ editor }) => moveTo(editor, Selection.atEnd(editor.state.doc), true),
      // Tab should never move focus out of the page, even with nothing to indent.
      // Code blocks and tables have their own handling further down the chain.
      Tab: ({ editor }) => {
        if (editor.isActive('codeBlock') || inTable(editor)) return false
        const item = listItemAt(editor)
        if (item) editor.commands.sinkListItem(item)
        return true
      },
      'Shift-Tab': ({ editor }) => {
        if (editor.isActive('codeBlock')) return false
        if (inTable(editor)) {
          editor.commands.goToPreviousCell()
          return true
        }
        const item = listItemAt(editor)
        if (item) editor.commands.liftListItem(item)
        return true
      },
      // A table cell holds one paragraph, so Enter there is a line break.
      Enter: ({ editor }) => (inTable(editor) ? editor.commands.setHardBreak() : false),
      'Mod-Enter': ({ editor }) => {
        if (!editor.isActive('taskItem')) return false
        const { checked } = editor.getAttributes('taskItem')
        return editor.commands.updateAttributes('taskItem', { checked: !checked })
      }
    }
  }
})

// Typing `[]` and a space makes a to-do, alongside the `[ ]` Tiptap handles.
const QuickTodo = Extension.create({
  name: 'quickTodo',

  addInputRules() {
    return [
      new InputRule({
        find: /^\[\]\s$/,
        handler: ({ range, chain }) => {
          chain().deleteRange(range).toggleTaskList().run()
        }
      })
    ]
  }
})

// A .txt file can't store these, so they shouldn't appear to work.
const PlainTextKeys = Extension.create({
  name: 'plainTextKeys',

  addKeyboardShortcuts() {
    const ignore = () => true
    return {
      'Mod-b': ignore,
      'Mod-i': ignore,
      'Mod-u': ignore,
      'Mod-e': ignore,
      'Mod-Shift-s': ignore,
      'Mod-Shift-x': ignore,
      'Mod-Shift-h': ignore
    }
  }
})

export const plainTextExtensions = [PlainTextKeys]

// In TaskPaper, "- " starts a task rather than a bullet.
const TaskPaperDash = Extension.create({
  name: 'taskPaperDash',

  addInputRules() {
    return [
      new InputRule({
        find: /^-\s$/,
        handler: ({ range, chain }) => {
          chain().deleteRange(range).toggleTaskList().run()
        }
      })
    ]
  }
})

const TAG = /(^|\s)(@[^\s()@]+(?:\([^)]*\))?)/g
// Drawn on every change, which a TaskPaper file is far too small to notice.
const MAX_TAGGED_SIZE = 256 * 1024

function drawTags(doc: PMNode): DecorationSet {
  if (doc.content.size > MAX_TAGGED_SIZE) return DecorationSet.empty
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    if (!node.isText) return
    for (const match of (node.text ?? '').matchAll(TAG)) {
      const from = pos + (match.index ?? 0) + match[1].length
      decorations.push(Decoration.inline(from, from + match[2].length, { class: 'tag' }))
    }
  })
  return DecorationSet.create(doc, decorations)
}

// @tags, like @today or @due(2026-12-01), stand out as they do in TaskPaper.
const TaskPaperTags = Extension.create({
  name: 'taskPaperTags',

  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        state: {
          init: (_config, { doc }) => drawTags(doc),
          apply: (tr, tags) => (tr.docChanged ? drawTags(tr.doc) : tags)
        },
        props: {
          decorations(state) {
            return this.getState(state)
          }
        }
      })
    ]
  }
})

export const taskPaperExtensions = [PlainTextKeys, TaskPaperDash, TaskPaperTags]

export const taskPaperInputRules = ['taskList', 'taskItem', 'quickTodo', 'taskPaperDash']

// Block shortcuts only: `**` and friends stay as typed in a .txt file.
export const plainTextInputRules = [
  'heading',
  'bulletList',
  'orderedList',
  'taskList',
  'taskItem',
  'blockquote',
  'codeBlock',
  'horizontalRule',
  'quickTodo'
]

export const editorExtensions = [
  ...schemaExtensions,
  Placeholder,
  EditingKeys,
  MarkdownTableShape,
  QuickTodo,
  FindInPage,
  MermaidDiagrams,
  // Last, so the slash menu sees Tab and Enter before EditingKeys does.
  SlashCommand
]

// A .csv or .tsv page: one table of plain text, with no blocks to add.
export const tableEditorExtensions = [...tableSchemaExtensions, EditingKeys, MarkdownTableShape, FindInPage, PlainTextKeys]
