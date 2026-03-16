import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { paths } from '../config/constants'
import type { EM2Session, PersistedSession } from '../types'

const SESSION_FILE = join(paths.data, 'session.json')

export function loadSession(): EM2Session | null {
  try {
    const raw = readFileSync(SESSION_FILE, 'utf-8')
    const persisted: PersistedSession = JSON.parse(raw)
    return {
      baseUrl: persisted.baseUrl,
      cookies: new Map(Object.entries(persisted.cookies)),
      loggedIn: true,
      username: persisted.username,
    }
  } catch {
    return null
  }
}

export function saveSession(session: EM2Session): void {
  const persisted: PersistedSession = {
    baseUrl: session.baseUrl,
    cookies: Object.fromEntries(session.cookies),
    username: session.username,
    savedAt: Date.now(),
  }
  mkdirSync(paths.data, { recursive: true })
  writeFileSync(SESSION_FILE, JSON.stringify(persisted, null, 2))
}

export function clearSession(): void {
  try {
    rmSync(SESSION_FILE, { force: true })
  } catch {}
}
