import { app } from 'electron'
import { autoUpdater } from 'electron-updater'
import type { UpdateStatus } from '../shared/api'

// The first check waits for the window, so it never slows down opening a page.
const FIRST_CHECK_DELAY = 15_000
const CHECK_INTERVAL = 6 * 60 * 60_000

// New versions come from the releases on GitHub, as set in package.json. A new
// version downloads in the background and installs the next time Notaboek closes.
export class DesktopUpdates {
  private enabled = true
  private ready: string | null = null
  private timer: NodeJS.Timeout | undefined

  constructor(private readonly onStatus: (status: UpdateStatus) => void) {}

  // Development and tests run from the source folder, which has nothing to update.
  get available(): boolean {
    return app.isPackaged
  }

  get status(): UpdateStatus {
    return { enabled: this.enabled, version: app.getVersion(), ready: this.ready }
  }

  start(enabled: boolean): void {
    this.enabled = enabled
    if (!this.available) return
    autoUpdater.autoDownload = true
    autoUpdater.on('update-downloaded', (info) => {
      this.ready = info.version
      this.onStatus(this.status)
    })
    // Offline, or GitHub can't be reached. The next check tries again.
    autoUpdater.on('error', () => undefined)
    this.schedule()
  }

  setEnabled(on: boolean): void {
    this.enabled = on
    this.schedule()
    this.onStatus(this.status)
  }

  install(): void {
    if (!this.ready) return
    autoUpdater.quitAndInstall(true, true)
  }

  private schedule(): void {
    clearTimeout(this.timer)
    clearInterval(this.timer)
    this.timer = undefined
    if (!this.available) return
    // Turning updates off also keeps a version already downloaded from installing.
    autoUpdater.autoInstallOnAppQuit = this.enabled
    if (!this.enabled) return
    this.timer = setTimeout(() => {
      void this.check()
      this.timer = setInterval(() => void this.check(), CHECK_INTERVAL)
    }, FIRST_CHECK_DELAY)
  }

  private async check(): Promise<void> {
    if (this.ready) return
    try {
      const result = await autoUpdater.checkForUpdates()
      await result?.downloadPromise
    } catch {
      // Reported through the error event above.
    }
  }
}
