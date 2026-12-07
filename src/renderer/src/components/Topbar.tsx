import {
  Code2,
  FileDown,
  FolderSearch,
  Maximize2,
  Menu as MenuIcon,
  Monitor,
  Moon,
  MoreHorizontal,
  MousePointerClick,
  Printer,
  RefreshCw,
  Search,
  Sun,
  Type
} from 'lucide-react'
import { useRef, useState } from 'react'
import type { UpdateStatus } from '../../../shared/api'
import type { DocumentKind } from '../../../shared/fileTypes'
import type { SaveStatus } from '../doc/saveSession'
import { api, baseName, relativeTo, stripExtension, typeNames } from '../platform'
import { ACCENTS, PAPERS, type FontChoice, type Prefs, type ThemeChoice } from '../prefs'
import { Popover } from './Popover'

const STATUS_LABEL: Record<SaveStatus, string> = {
  saved: 'Saved',
  unsaved: 'Editing…',
  saving: 'Saving…',
  conflict: 'Not saved',
  missing: 'Not saved',
  error: 'Not saved'
}

const FONTS: Array<{ id: FontChoice; label: string }> = [
  { id: 'default', label: 'Default' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' }
]

const THEMES: Array<{ id: ThemeChoice; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor }
]

interface TopbarProps {
  workspace: string
  path: string | null
  // A PDF or Word document has no source to view, and isn't printed from here.
  kind: 'page' | DocumentKind
  status: SaveStatus
  prefs: Prefs
  // Null where the app doesn't update itself.
  updates: UpdateStatus | null
  sourceMode: boolean
  sidebarVisible: boolean
  onPrefs: (change: Partial<Prefs>) => void
  onAutoUpdate: (on: boolean) => void
  // The kinds of file that don't open here yet when double-clicked.
  defaultTypes: string[]
  onChooseDefaults: () => void
  onExpandSidebar: () => void
  onToggleSource: () => void
  onFind: () => void
  onReveal: () => void
  onExportPdf: () => void
  onPrint: () => void
  countWords: () => number
}

function Toggle({ on }: { on: boolean }) {
  return <span className="toggle" data-on={on} aria-hidden="true" />
}

export function Topbar(props: TopbarProps) {
  const { workspace, path, kind, status, prefs, updates, sourceMode, sidebarVisible, onPrefs } = props
  const isPage = kind === 'page'
  const [menuOpen, setMenuOpen] = useState(false)
  const moreButton = useRef<HTMLButtonElement>(null)
  const [words, setWords] = useState(0)

  const crumbs = path
    ? relativeTo(workspace, path)
        .split(/[\\/]/)
        .map((part, index, parts) => (index === parts.length - 1 ? stripExtension(part) : part))
    : []

  return (
    <header className="topbar">
      {!sidebarVisible && (
        <button
          type="button"
          className="icon-button"
          aria-label="Show sidebar"
          title="Show sidebar (Ctrl+\)"
          onClick={props.onExpandSidebar}
        >
          <MenuIcon size={18} />
        </button>
      )}

      <nav className="breadcrumbs" aria-label="Location">
        <span className="crumb">{baseName(workspace)}</span>
        {crumbs.map((crumb, index) => (
          <span key={`${crumb}-${index}`} className="crumb-group">
            <span className="crumb-separator">/</span>
            <span className="crumb" data-current={index === crumbs.length - 1}>
              {crumb}
            </span>
          </span>
        ))}
      </nav>

      {path && (
        <div className="topbar-right">
          <span className="save-status" data-status={status} role="status">
            {STATUS_LABEL[status]}
          </span>
          <button
            ref={moreButton}
            type="button"
            className="icon-button"
            aria-label="Page options"
            onClick={() => {
              setWords(props.countWords())
              setMenuOpen((open) => !open)
            }}
          >
            <MoreHorizontal size={18} />
          </button>
        </div>
      )}

      {menuOpen && moreButton.current && (
        <Popover
          anchor={moreButton.current}
          placement="bottom-end"
          className="options-menu"
          onClose={() => setMenuOpen(false)}
        >
          {isPage && <div className="menu-label">Style</div>}
          {isPage && (
          <div className="font-picker">
            {FONTS.map((font) => (
              <button
                key={font.id}
                type="button"
                className="font-option"
                data-font={font.id}
                data-active={prefs.font === font.id}
                onClick={() => onPrefs({ font: font.id })}
              >
                <span className="font-sample">Ag</span>
                <span className="font-name">{font.label}</span>
              </button>
            ))}
          </div>
          )}
          {isPage && <div className="menu-separator" />}
          {kind !== 'pdf' && (
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false)
                props.onFind()
              }}
            >
              <Search size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Find in page</span>
              <span className="menu-item-hint">Ctrl+F</span>
            </button>
          )}
          {isPage && (
            <button type="button" className="menu-item" onClick={() => onPrefs({ smallText: !prefs.smallText })}>
              <Type size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Small text</span>
              <Toggle on={prefs.smallText} />
            </button>
          )}
          {isPage && (
            <button type="button" className="menu-item" onClick={() => onPrefs({ fullWidth: !prefs.fullWidth })}>
              <Maximize2 size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Full width</span>
              <Toggle on={prefs.fullWidth} />
            </button>
          )}
          {isPage && (
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false)
                props.onToggleSource()
              }}
            >
              <Code2 size={18} strokeWidth={1.75} />
              <span className="menu-item-title">View source</span>
              <Toggle on={sourceMode} />
            </button>
          )}
          {api.capabilities.localFiles && (
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false)
                props.onReveal()
              }}
            >
              <FolderSearch size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Show in File Explorer</span>
            </button>
          )}
          {isPage && <div className="menu-separator" />}
          {isPage && (
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false)
                props.onExportPdf()
              }}
            >
              <FileDown size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Export to PDF</span>
            </button>
          )}
          {isPage && (
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false)
                props.onPrint()
              }}
            >
              <Printer size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Print</span>
              <span className="menu-item-hint">Ctrl+P</span>
            </button>
          )}
          <div className="menu-separator" />
          <div className="menu-label">Theme</div>
          <div className="theme-picker">
            {THEMES.map((theme) => {
              const Icon = theme.icon
              return (
                <button
                  key={theme.id}
                  type="button"
                  className="theme-option"
                  data-active={prefs.theme === theme.id}
                  onClick={() => onPrefs({ theme: theme.id })}
                >
                  <Icon size={15} strokeWidth={1.75} /> {theme.label}
                </button>
              )
            })}
          </div>
          <div className="swatch-row">
            <span className="swatch-label" id="accent-label">
              Accent
            </span>
            <div className="swatches" role="radiogroup" aria-labelledby="accent-label">
              {ACCENTS.map((accent) => (
                <button
                  key={accent.id}
                  type="button"
                  role="radio"
                  className="accent-swatch"
                  data-accent={accent.id}
                  aria-checked={prefs.accent === accent.id}
                  aria-label={accent.label}
                  title={accent.label}
                  onClick={() => onPrefs({ accent: accent.id })}
                />
              ))}
            </div>
          </div>
          <div className="swatch-row">
            <span className="swatch-label" id="paper-label">
              Page
            </span>
            <div className="swatches" role="radiogroup" aria-labelledby="paper-label">
              {PAPERS.map((paper) => (
                <button
                  key={paper.id}
                  type="button"
                  role="radio"
                  className="paper-swatch"
                  data-paper={paper.id}
                  aria-checked={prefs.paper === paper.id}
                  aria-label={`${paper.label} page`}
                  title={paper.label}
                  onClick={() => onPrefs({ paper: paper.id })}
                />
              ))}
            </div>
          </div>
          {(updates || props.defaultTypes.length > 0) && <div className="menu-separator" />}
          {props.defaultTypes.length > 0 && (
            <button
              type="button"
              className="menu-item"
              onClick={() => {
                setMenuOpen(false)
                props.onChooseDefaults()
              }}
            >
              <MousePointerClick size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Open {typeNames(props.defaultTypes)} files here</span>
            </button>
          )}
          {updates && (
            <button type="button" className="menu-item" onClick={() => props.onAutoUpdate(!updates.enabled)}>
              <RefreshCw size={18} strokeWidth={1.75} />
              <span className="menu-item-title">Update automatically</span>
              <Toggle on={updates.enabled} />
            </button>
          )}
          {updates && <div className="menu-footer">Notaboek {updates.version}</div>}
          {kind !== 'pdf' && <div className="menu-separator" />}
          {kind !== 'pdf' && <div className="menu-footer">Word count: {words.toLocaleString()}</div>}
        </Popover>
      )}
    </header>
  )
}
