import { app, shell } from 'electron'
import { execFile } from 'node:child_process'
import path from 'node:path'
import type { DefaultApps } from '../shared/api'

// The installer registers Notaboek under this name in RegisteredApplications.
const REGISTERED_NAME = 'Notaboek'
const FILE_EXTS = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\FileExts'
// Picking Notaboek records the installer's document type, or the app itself.
const OURS = /^(notaboek\.document|applications\\notaboek\.exe)$/i

// Windows doesn't let an app make itself the default. It can only open the
// Settings page where the user does, and read what they chose.
export const canChooseDefaults = () => process.platform === 'win32' && app.isPackaged

function readValue(key: string, name: string): Promise<string | null> {
  const reg = path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'reg.exe')
  return new Promise((resolve) => {
    execFile(reg, ['query', key, '/v', name], { windowsHide: true }, (error, stdout) => {
      const value = new RegExp(`${name}\\s+REG_SZ\\s+(.+)`).exec(stdout)
      resolve(error || !value ? null : value[1].trim())
    })
  })
}

const readProgId = (key: string) => readValue(key, 'ProgId')

// Newer builds of Windows 11 keep the choice under UserChoiceLatest, in either form.
async function opensHere(extension: string): Promise<boolean> {
  const key = `${FILE_EXTS}\\${extension}`
  for (const choice of [`${key}\\UserChoiceLatest\\ProgId`, `${key}\\UserChoiceLatest`, `${key}\\UserChoice`]) {
    const progId = await readProgId(choice)
    if (progId) return OURS.test(progId)
  }
  return false
}

export async function readDefaultApps(): Promise<DefaultApps> {
  if (process.platform !== 'win32') return { md: false, txt: false }
  const [md, txt] = await Promise.all([opensHere('.md'), opensHere('.txt')])
  return { md, txt }
}

// An install for everyone registers the app for the whole machine instead.
export async function openDefaultAppsSettings(): Promise<void> {
  const perUser = await readValue('HKCU\\Software\\RegisteredApplications', REGISTERED_NAME)
  const scope = perUser ? 'registeredAppUser' : 'registeredAppMachine'
  await shell.openExternal(`ms-settings:defaultapps?${scope}=${encodeURIComponent(REGISTERED_NAME)}`)
}
