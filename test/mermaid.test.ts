import type { Node as PMNode } from '@tiptap/pm/model'
import { common, createLowlight } from 'lowlight'
import { describe, expect, it } from 'vitest'
import { parseDocument } from '../src/renderer/src/doc/document'
import { isMermaid } from '../src/renderer/src/editor/Mermaid'
import { mermaid } from '../src/renderer/src/editor/mermaidSyntax'

const codeBlocks = (text: string): PMNode[] => {
  const blocks: PMNode[] = []
  parseDocument(text, 'md').doc.descendants((node) => {
    if (node.type.name === 'codeBlock') blocks.push(node)
  })
  return blocks
}

describe('Mermaid diagrams', () => {
  it('are code blocks fenced as mermaid, in any case and at any depth', () => {
    const text = '```mermaid\ngraph TD\n```\n\n> ```Mermaid\n> pie\n> ```\n\n```js\nx\n```\n\n```\nplain\n```\n'
    expect(codeBlocks(text).map(isMermaid)).toEqual([true, true, false, false])
  })

  it('highlights only the words that shape a diagram', () => {
    const lowlight = createLowlight({ ...common, mermaid })
    const tree = lowlight.highlight('mermaid', 'flowchart LR\n  %% a note\n  A["the end"] --> B')
    const scopes = JSON.stringify(tree)
    expect(scopes).toContain('hljs-keyword')
    expect(scopes).toContain('hljs-literal')
    expect(scopes).toContain('hljs-comment')
    expect(scopes).toContain('hljs-string')
    // "end" inside a label is text, not the keyword that closes a subgraph.
    expect(tree.children.filter((node) => node.type === 'element').length).toBe(4)
  })
})
