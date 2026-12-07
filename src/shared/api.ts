import type { SearchOptions, SearchResults } from './search'

export type { SearchLine, SearchOptions, SearchResults, TextRange } from './search'

export type TextEncodingName = 'utf8' | 'utf16le' | 'utf16be' | 'windows-1252'

export interface TreeEntry {
  name: string
  path: string
  kind: 'file' | 'folder'
}

export interface FileSnapshot {
  path: string
  text: string
  encoding: TextEncodingName
  mtime: number
}

export type SaveResult =
  | { ok: true; mtime: number; encoding: TextEncodingName }
  | { ok: false; reason: 'conflict' | 'missing' | 'error'; message?: string }

// A PDF or Word document, read and written as it is.
export interface BinarySnapshot {
  path: string
  bytes: Uint8Array
  mtime: number
}

export type BinarySaveResult =
  | { ok: true; mtime: number }
  | { ok: false; reason: 'conflict' | 'missing' | 'error'; message?: string }

export interface MoveResult {
  moved: Array<{ from: string; to: string }>
  failed: string[]
}

export interface TrashResult {
  trashed: string[]
  failed: string[]
}

export type TableAction =
  | 'addRowAbove'
  | 'addRowBelow'
  | 'addColumnLeft'
  | 'addColumnRight'
  | 'deleteRow'
  | 'deleteColumn'
  | 'deleteTable'

export type SyncPhase = 'off' | 'idle' | 'syncing' | 'offline' | 'paused' | 'signed-out' | 'error'

export interface SyncStatus {
  email: string | null
  phase: SyncPhase
  lastSynced: number | null
  message: string | null
  // The folder being synced, on a device that has folders.
  folder: string | null
  // Set while paused: how many pages have gone missing from that folder.
  missing?: number
}

export interface UpdateStatus {
  // Whether Notaboek looks for new versions by itself.
  enabled: boolean
  // The version running now.
  version: string
  // A newer version, downloaded and waiting to install when Notaboek closes.
  ready: string | null
}

// Whether double-clicking each kind of file opens Notaboek.
export interface DefaultApps {
  md: boolean
  txt: boolean
}

export interface Capabilities {
  // Real folders and files: open dialogs, File Explorer and the like.
  localFiles: boolean
  // Keys that only make sense in a window of its own, such as F11 and zoom.
  windowKeys: boolean
  sync: boolean
  // Only an installed copy of the desktop app updates itself.
  updates: boolean
  // Only an installed copy is registered with Windows to open files.
  defaultApps: boolean
}

export interface Session {
  workspace: string | null
  // The tab that was showing, and every tab that was open.
  file: string | null
  tabs: string[]
  recent: string[]
  defaultFolder: string
  samplesFolder: string
}

export interface Opened {
  workspace: string
  file: string | null
}

export interface NotaboekApi {
  capabilities: Capabilities
  getSyncStatus(): Promise<SyncStatus>
  onSyncStatus(listener: (status: SyncStatus) => void): () => void
  signIn(email: string, password: string): Promise<void>
  signUp(email: string, password: string): Promise<void>
  signOut(): Promise<void>
  syncNow(): Promise<void>
  resolvePausedSync(acceptDeletions: boolean): Promise<void>
  getUpdateStatus(): Promise<UpdateStatus>
  onUpdateStatus(listener: (status: UpdateStatus) => void): () => void
  setAutoUpdate(on: boolean): Promise<void>
  // Quits and installs the version that's ready. Every page must be saved first.
  installUpdate(): void
  getDefaultApps(): Promise<DefaultApps>
  // Opens Notaboek's page in Windows' Default apps settings. Only the user can change a default there.
  chooseDefaultApps(): Promise<void>
  getSession(): Promise<Session>
  openFolder(): Promise<Opened | null>
  openFile(): Promise<Opened | null>
  openRecent(folder: string): Promise<Opened | null>
  openSamples(): Promise<Opened>
  openDefaultFolder(): Promise<Opened>
  chooseDefaultFolder(): Promise<string | null>
  showDefaultFolder(): Promise<void>
  takePendingFile(): Promise<Opened | null>
  rememberTabs(tabs: string[], active: string | null): Promise<void>
  listDir(dir: string): Promise<TreeEntry[]>
  // Looks through the open folder. A newer search ends any still running.
  searchFiles(query: string, options: SearchOptions): Promise<SearchResults>
  readFile(path: string): Promise<FileSnapshot>
  // `expectedMtime` guards against overwriting an outside change. Null overwrites.
  writeFile(
    path: string,
    text: string,
    encoding: TextEncodingName,
    expectedMtime: number | null
  ): Promise<SaveResult>
  // For the moment the window closes. False means the text is not on disk.
  writeFileSync(path: string, text: string, encoding: TextEncodingName, expectedMtime: number): boolean
  readBinary(path: string): Promise<BinarySnapshot>
  // Null when the file is gone. Cheaper than reading a large document to see if it changed.
  modifiedTime(path: string): Promise<number | null>
  writeBinary(path: string, bytes: Uint8Array, expectedMtime: number | null): Promise<BinarySaveResult>
  writeBinarySync(path: string, bytes: Uint8Array, expectedMtime: number): boolean
  createFile(dir: string, name: string): Promise<string>
  rename(path: string, name: string): Promise<string>
  // With no folder given, this asks for one. Null means the user cancelled.
  move(paths: string[], dir: string | null): Promise<MoveResult | null>
  trash(paths: string[]): Promise<TrashResult | null>
  // Both resolve to paths to write in the page, relative to `dir`.
  pickImages(dir: string): Promise<string[]>
  saveImage(dir: string, name: string, bytes: Uint8Array): Promise<string>
  reveal(path: string): void
  openExternal(url: string): void
  // Prints the page showing. Cancelling the print dialog isn't an error.
  printPage(): Promise<void>
  // Asks where to save, then writes the page showing as a PDF. Resolves to the
  // file written, or null if there isn't one, as when the dialog is cancelled.
  exportPdf(name: string, dir: string): Promise<string | null>
  // The PDF just exported may be outside the open folder, so it has its own way out.
  showExportedPdf(how: 'open' | 'reveal'): void
  // `background` is the page's colour, for the window's frame and buttons.
  setTheme(theme: 'light' | 'dark', background: string): void
  toggleFullScreen(): void
  zoom(direction: 'in' | 'out' | 'reset'): void
  // Must arrive before the right-click menu is built, so it blocks.
  noteTableContext(inTable: boolean, wholeFile?: boolean): void
  onTableAction(listener: (action: TableAction) => void): () => void
  onFileWaiting(listener: () => void): () => void
  onFilesChanged(listener: () => void): () => void
}
