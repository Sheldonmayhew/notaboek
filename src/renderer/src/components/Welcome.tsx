import { FilePlus2, FileText, FolderOpen, Sparkles } from 'lucide-react'
import { baseName } from '../platform'

interface WelcomeProps {
  recent: string[]
  defaultFolder: string
  errorText: string | null
  onDismissError: () => void
  onNewPage: () => void
  onChangeDefaultFolder: () => void
  onShowDefaultFolder: () => void
  onSignIn: (() => void) | null
  onOpenFolder: () => void
  onOpenFile: () => void
  onOpenSamples: () => void
  onOpenRecent: (folder: string) => void
  // The kinds of file to offer to open on a double-click. Empty when there's nothing to ask.
  defaultTypes: string[]
  defaultsSet: boolean
  onChooseDefaults: () => void
  onSkipDefaults: () => void
}

function TypeCodes({ types }: { types: string[] }) {
  return types.map((type, index) => (
    <span key={type}>
      {index > 0 && ' and '}
      <code>{type}</code>
    </span>
  ))
}

export function Logo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="9" fill="currentColor" />
      <path d="M12.5 10h4.4L24 22.4V10h4v20h-4.3l-7.2-12.5V30h-4z" fill="var(--bg)" />
    </svg>
  )
}

export function Welcome({
  recent,
  defaultFolder,
  errorText,
  onDismissError,
  onNewPage,
  onChangeDefaultFolder,
  onShowDefaultFolder,
  onSignIn,
  onOpenFolder,
  onOpenFile,
  onOpenSamples,
  onOpenRecent,
  defaultTypes,
  defaultsSet,
  onChooseDefaults,
  onSkipDefaults
}: WelcomeProps) {
  return (
    <div className="welcome">
      <div className="welcome-drag" />
      <div className="welcome-card">
        {errorText && (
          <div className="banner banner-error welcome-error" role="alert">
            <span>{errorText}</span>
            <button type="button" onClick={onDismissError}>
              Dismiss
            </button>
          </div>
        )}
        <Logo size={44} />
        <h1>Your text files, beautifully.</h1>
        <p>
          Open any folder of <code>.md</code> and <code>.txt</code> files and write in clean blocks.
          Everything stays a plain file on your computer.
        </p>

        <div className="welcome-actions">
          <button type="button" className="welcome-action" onClick={onNewPage}>
            <FilePlus2 size={19} strokeWidth={1.75} />
            New page
          </button>
          <button type="button" className="welcome-action" onClick={onOpenFolder}>
            <FolderOpen size={19} strokeWidth={1.75} />
            Open a folder
          </button>
          <button type="button" className="welcome-action" onClick={onOpenFile}>
            <FileText size={19} strokeWidth={1.75} />
            Open a file
          </button>
          <button type="button" className="welcome-action" onClick={onOpenSamples}>
            <Sparkles size={19} strokeWidth={1.75} />
            Try the sample pages
          </button>
        </div>

        <div className="welcome-label">New pages are saved in</div>
        <div className="welcome-default" title={defaultFolder}>
          {defaultFolder}
        </div>
        <div className="welcome-links">
          <button type="button" onClick={onChangeDefaultFolder}>
            Change
          </button>
          <button type="button" onClick={onShowDefaultFolder}>
            Show in File Explorer
          </button>
          {onSignIn && (
            <button type="button" onClick={onSignIn}>
              Sign in to sync
            </button>
          )}
        </div>

        {(defaultTypes.length > 0 || defaultsSet) && <div className="welcome-label">Double-clicked files</div>}
        {defaultTypes.length > 0 && (
          <>
            <div className="welcome-note">
              Open <TypeCodes types={defaultTypes} /> files in Notaboek when you double-click them. In Settings,
              pick each type and choose Notaboek.
            </div>
            <div className="welcome-links">
              <button type="button" onClick={onChooseDefaults}>
                Choose in Settings
              </button>
              <button type="button" onClick={onSkipDefaults}>
                Not now
              </button>
            </div>
          </>
        )}
        {defaultsSet && (
          <div className="welcome-note">
            <TypeCodes types={['.md', '.txt']} /> files now open in Notaboek.
          </div>
        )}

        {recent.length > 0 && (
          <>
            <div className="welcome-label">Recent folders</div>
            {recent.map((folder) => (
              <button key={folder} type="button" className="welcome-recent" onClick={() => onOpenRecent(folder)}>
                <span>{baseName(folder)}</span>
                <span className="welcome-path">{folder}</span>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  )
}
