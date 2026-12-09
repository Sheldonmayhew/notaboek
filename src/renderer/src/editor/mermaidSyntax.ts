import type { LanguageFn } from 'lowlight'

// highlight.js has no Mermaid grammar, and guessing one colours a diagram's
// source at random. This picks out only the words that shape a diagram.
export const mermaid: LanguageFn = (hljs) => ({
  name: 'Mermaid',
  keywords: {
    keyword:
      'flowchart graph subgraph end direction sequenceDiagram participant actor loop alt else opt par and ' +
      'critical break rect note over activate deactivate autonumber classDiagram class namespace ' +
      'stateDiagram state erDiagram journey gantt title section dateFormat axisFormat excludes pie ' +
      'mindmap timeline gitGraph commit branch checkout merge quadrantChart accTitle accDescr',
    literal: 'TB TD BT RL LR'
  },
  contains: [hljs.COMMENT('%%', '$'), hljs.QUOTE_STRING_MODE]
})
