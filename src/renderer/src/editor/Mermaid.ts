import { Extension } from '@tiptap/core'
import { DOMSerializer, type Node as PMNode } from '@tiptap/pm/model'
import { Plugin, Selection, TextSelection } from '@tiptap/pm/state'
import { Decoration, DecorationSet, type EditorView, type NodeView } from '@tiptap/pm/view'

// A ```mermaid code block is drawn as its diagram. The source stays the block's
// text, so the file is unchanged, and it shows while the cursor is inside it.

type Theme = 'light' | 'dark'

export const isMermaid = (node: PMNode): boolean =>
  node.type.name === 'codeBlock' && String(node.attrs.language ?? '').toLowerCase() === 'mermaid'

const screenTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

type MermaidApi = (typeof import('mermaid'))['default']
let loading: Promise<MermaidApi> | null = null
const loadMermaid = () =>
  (loading ??= import('mermaid').then(
    (module) => module.default,
    (error) => {
      loading = null
      throw error
    }
  ))

interface Drawing {
  id: string
  svg: string
}

const MAX_DRAWINGS = 200
const drawings = new Map<string, Promise<Drawing>>()
let drawn = 0
// Mermaid's settings are global, so diagrams are drawn one at a time. The queue
// itself never fails, or one bad diagram would stop the next from drawing.
let queue: Promise<unknown> = Promise.resolve()

function draw(source: string, theme: Theme): Promise<Drawing> {
  const key = `${theme}\n${source}`
  const known = drawings.get(key)
  if (known) return known
  const drawing = queue.then(async () => {
    const mermaid = await loadMermaid()
    const fontFamily = getComputedStyle(document.documentElement).getPropertyValue('--font-sans').trim()
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      suppressErrorRendering: true,
      theme: theme === 'dark' ? 'dark' : 'neutral',
      fontFamily,
      themeVariables: { fontFamily }
    })
    // Ends with a letter, so no id is the start of another one.
    const id = `notaboek-mermaid-${++drawn}-d`
    const { svg } = await mermaid.render(id, source)
    return { id, svg }
  })
  queue = drawing.catch(() => undefined)
  drawings.set(key, drawing)
  drawing.catch(() => drawings.delete(key))
  if (drawings.size > MAX_DRAWINGS) drawings.delete(drawings.keys().next().value as string)
  return drawing
}

const errorMessage = (error: unknown): string =>
  (error instanceof Error ? error.message : String(error)).replace(/^Error:\s*/, '').trim() ||
  'This diagram could not be drawn.'

const views = new Set<MermaidView>()
let themeWatch: MutationObserver | null = null

function watchTheme(): void {
  if (themeWatch) return
  themeWatch = new MutationObserver(() => views.forEach((view) => view.redraw(0)))
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
}

let instances = 0
const REDRAW_DELAY = 300

class MermaidView implements NodeView {
  dom: HTMLElement
  contentDOM: HTMLElement
  private preview: HTMLElement
  private light: HTMLElement
  private dark: HTMLElement
  private error: HTMLElement
  private node: PMNode
  private shown = ''
  private timer: ReturnType<typeof setTimeout> | undefined
  private attempt = 0
  // Each copy of a diagram gets ids of its own, or a hidden copy in another tab
  // would take the arrowheads with it.
  private readonly ids = `notaboek-diagram-${++instances}`

  constructor(
    node: PMNode,
    private view: EditorView,
    private getPos: () => number | undefined
  ) {
    this.node = node
    const { dom, contentDOM } = DOMSerializer.renderSpec(document, node.type.spec.toDOM!(node))
    this.contentDOM = contentDOM as HTMLElement

    this.dom = document.createElement('div')
    this.dom.className = 'mermaid-block'
    this.dom.dataset.state = 'pending'

    this.preview = document.createElement('div')
    this.preview.className = 'mermaid-preview'
    this.preview.contentEditable = 'false'
    this.preview.title = 'Click to edit the diagram'
    this.light = document.createElement('div')
    this.light.className = 'mermaid-light'
    this.dark = document.createElement('div')
    this.dark.className = 'mermaid-dark'
    this.error = document.createElement('div')
    this.error.className = 'mermaid-error'
    this.preview.append(this.light, this.dark, this.error)
    this.preview.addEventListener('mousedown', this.edit)

    this.dom.append(this.preview, dom)
    views.add(this)
    watchTheme()
    this.redraw(0)
  }

  // Puts the cursor at the end of the source, which shows it.
  private edit = (event: MouseEvent) => {
    if (event.button !== 0 || !this.view.editable) return
    event.preventDefault()
    const pos = this.getPos()
    if (typeof pos !== 'number') return
    const end = pos + 1 + this.node.content.size
    this.view.dispatch(this.view.state.tr.setSelection(TextSelection.create(this.view.state.doc, end)))
    this.view.focus()
  }

  redraw(delay: number): void {
    clearTimeout(this.timer)
    this.timer = setTimeout(() => void this.render(), delay)
  }

  private async render(): Promise<void> {
    const source = this.node.textContent
    const attempt = ++this.attempt
    if (!source.trim()) {
      this.show('empty', '', '')
      return
    }
    const dark = screenTheme() === 'dark'
    try {
      // Paper is always white, so the light drawing is kept for printing.
      const [light, night] = await Promise.all([draw(source, 'light'), dark ? draw(source, 'dark') : null])
      if (attempt !== this.attempt) return
      this.show('ready', this.own(light, 'light'), night ? this.own(night, 'dark') : '')
      this.error.textContent = ''
    } catch (error) {
      if (attempt !== this.attempt) return
      this.error.textContent = errorMessage(error)
      // The last good drawing stays up while the source is being fixed.
      this.dom.dataset.state = this.shown ? 'stale' : 'error'
    }
  }

  // Mermaid sanitises its own output when securityLevel is strict, and a file's
  // directives can't loosen that.
  private own(drawing: Drawing, theme: Theme): string {
    return drawing.svg.replaceAll(drawing.id, `${this.ids}-${theme}`)
  }

  private show(state: string, light: string, dark: string): void {
    const key = `${light}\n${dark}`
    if (key !== this.shown) {
      this.light.innerHTML = light
      this.dark.innerHTML = dark
      this.preview.classList.toggle('has-dark', Boolean(dark))
      this.shown = light ? key : ''
    }
    this.dom.dataset.state = state
  }

  update(node: PMNode): boolean {
    if (!isMermaid(node)) return false
    const changed = node.textContent !== this.node.textContent
    this.node = node
    if (changed) this.redraw(REDRAW_DELAY)
    return true
  }

  // The drawing is ours; only the source belongs to the document.
  ignoreMutation(mutation: MutationRecord | { type: 'selection'; target: Node }): boolean {
    return mutation.type !== 'selection' && !this.contentDOM.contains(mutation.target)
  }

  stopEvent(event: Event): boolean {
    return this.preview.contains(event.target as Node)
  }

  destroy(): void {
    clearTimeout(this.timer)
    this.attempt++
    views.delete(this)
  }
}

// Every other code block is drawn just as the schema describes it.
function plainCodeBlock(node: PMNode): NodeView {
  const { dom, contentDOM } = DOMSerializer.renderSpec(document, node.type.spec.toDOM!(node))
  return { dom, contentDOM, update: (next) => next.sameMarkup(node) && !isMermaid(next) && ((node = next), true) }
}

const editingSource = (state: { doc: PMNode; selection: Selection }): DecorationSet => {
  const { $head } = state.selection
  if (!isMermaid($head.parent)) return DecorationSet.empty
  return DecorationSet.create(state.doc, [
    Decoration.node($head.before(), $head.after(), { class: 'mermaid-editing' })
  ])
}

const ARROWS: Record<string, ['up' | 'down' | 'left' | 'right', 1 | -1]> = {
  ArrowDown: ['down', 1],
  ArrowRight: ['right', 1],
  ArrowUp: ['up', -1],
  ArrowLeft: ['left', -1]
}

// A diagram's source is hidden until the cursor is in it, and the browser won't
// move the cursor into text it can't see, so the arrow keys do it here.
function enterSource(view: EditorView, event: KeyboardEvent): boolean {
  const arrow = ARROWS[event.key]
  if (!arrow || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return false
  const [direction, dir] = arrow
  const { selection, doc } = view.state
  if (!selection.empty || isMermaid(selection.$head.parent) || !view.endOfTextblock(direction)) return false
  const { $head } = selection
  const next = Selection.findFrom(doc.resolve(dir > 0 ? $head.after() : $head.before()), dir)
  if (!(next instanceof TextSelection) || !isMermaid(next.$head.parent)) return false
  view.dispatch(view.state.tr.setSelection(next).scrollIntoView())
  return true
}

export const MermaidDiagrams = Extension.create({
  name: 'mermaidDiagrams',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        props: {
          nodeViews: {
            codeBlock: (node, view, getPos) => (isMermaid(node) ? new MermaidView(node, view, getPos) : plainCodeBlock(node))
          },
          decorations: editingSource,
          handleKeyDown: enterSource
        }
      })
    ]
  }
})
