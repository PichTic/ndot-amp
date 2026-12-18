import { ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Ftp, type FtpEntry } from '../plugins/ftp'

const AUDIO_EXT = ['mp3', 'flac', 'm4a', 'aac', 'ogg', 'opus', 'wav']
const PREFS_KEY = 'ftp'
const INDEX_KEY = 'cache-index'
const CACHE_LIMIT_BYTES = 500 * 1024 * 1024 // 500 MB

// Connection settings (persisted)
export const host = ref('')
export const port = ref(21678)
export const user = ref('freebox')
export const password = ref('')

// View: online FTP browsing vs offline cache
export const view = ref<'ftp' | 'cache'>('ftp')
export const offlineNotice = ref('')

// Browsing state (FTP)
export const path = ref('/')
export const entries = ref<FtpEntry[]>([])
export const loading = ref(false)
export const error = ref('')

// Cache view state
export interface CacheItem {
  localName: string
  display: string
  dir: string
  size: number
}
export const cacheEntries = ref<CacheItem[]>([])

// Player state
export const currentName = ref('')
export const currentSrc = ref('')
export const downloading = ref(false)
export const isPlaying = ref(false)
export const currentDir = ref('') // origin folder of the playing track

interface Track {
  id: string
  display: string
  dir: string
  kind: 'remote' | 'cache'
  ref: string // remotePath (remote) or localName (cache)
  resolve: () => Promise<string>
}
const queue = ref<Track[]>([])
const index = ref(-1)

// Cache enrichment index (localName -> origin metadata), display only
type CacheMeta = Record<string, { remotePath: string; name: string; dir: string }>
const cacheIndex = ref<CacheMeta>({})

function creds() {
  return { host: host.value, port: port.value, user: user.value, password: password.value }
}

function join(dir: string, name: string) {
  return (dir.endsWith('/') ? dir : dir + '/') + name
}

/** 64-bit hex hash of a string (two djb2 passes with different seeds). */
function hash64(s: string) {
  let h1 = 5381
  let h2 = 52711
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    h1 = (Math.imul(h1, 33) ^ c) >>> 0
    h2 = (Math.imul(h2, 33) ^ c) >>> 0
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0')
}

/** Cache file name: a short hash of the full remote path (keeps the extension
 *  for playback). Hashing avoids ENAMETOOLONG on deep paths with long track
 *  names, while staying unique per remote path. */
function localNameFor(remotePath: string) {
  const slash = remotePath.lastIndexOf('/')
  const dot = remotePath.lastIndexOf('.')
  const ext = dot > slash ? remotePath.slice(dot) : ''
  return hash64(remotePath) + ext
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

export function isAudio(name: string) {
  const dot = name.lastIndexOf('.')
  return dot >= 0 && AUDIO_EXT.includes(name.slice(dot + 1).toLowerCase())
}

/** True if an FTP entry of the current folder is already in the cache. */
export function isCached(name: string) {
  return !!cacheIndex.value[localNameFor(join(path.value, name))]
}

// --- Settings & index persistence ---

export async function loadCreds() {
  const { value } = await Preferences.get({ key: PREFS_KEY })
  if (value) {
    try {
      const c = JSON.parse(value)
      host.value = c.host ?? host.value
      port.value = c.port ?? port.value
      user.value = c.user ?? user.value
      password.value = c.password ?? password.value
      path.value = c.path ?? path.value
    } catch {
      // ignore corrupt prefs
    }
  }
  await loadIndex()
  await migrateCacheNames()
}

const HASH_NAME = /^[0-9a-f]{16}(\.|$)/

/** One-time migration from the old flattened-path cache names to hashed names.
 *  Renames existing cached files in place (no re-download), re-keys the index,
 *  and drops true orphans and duplicates. Idempotent once all names are hashes. */
async function migrateCacheNames() {
  try {
    const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data })
    let changed = false
    const present = new Set(files.filter((f) => f.type === 'file').map((f) => f.name))
    for (const f of files) {
      if (f.type !== 'file' || HASH_NAME.test(f.name)) continue
      const meta = cacheIndex.value[f.name]
      const target = meta?.remotePath ? localNameFor(meta.remotePath) : null
      if (target && !present.has(target)) {
        await Filesystem.rename({
          from: f.name,
          to: target,
          directory: Directory.Data,
          toDirectory: Directory.Data,
        })
        cacheIndex.value[target] = meta!
        present.add(target)
      } else {
        // orphan (no index info) or duplicate of an existing hashed file
        await Filesystem.deleteFile({ path: f.name, directory: Directory.Data })
      }
      delete cacheIndex.value[f.name]
      changed = true
    }
    if (changed) await persistIndex()
  } catch {
    // best effort, never block startup on migration
  }
}

async function saveCreds() {
  await Preferences.set({
    key: PREFS_KEY,
    value: JSON.stringify({
      host: host.value,
      port: port.value,
      user: user.value,
      password: password.value,
      path: path.value,
    }),
  })
}

async function loadIndex() {
  const { value } = await Preferences.get({ key: INDEX_KEY })
  if (!value) return
  try {
    cacheIndex.value = JSON.parse(value)
  } catch {
    cacheIndex.value = {}
  }
}

function persistIndex() {
  return Preferences.set({ key: INDEX_KEY, value: JSON.stringify(cacheIndex.value) })
}

async function rememberCache(localName: string, remotePath: string) {
  const slash = remotePath.lastIndexOf('/')
  cacheIndex.value[localName] = {
    remotePath,
    name: remotePath.slice(slash + 1),
    dir: remotePath.slice(0, slash) || '/',
  }
  await persistIndex()
}

// --- Cache housekeeping ---

async function enforceCacheLimit() {
  try {
    const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data })
    const items = files.filter((f) => f.type === 'file')
    let total = items.reduce((s, f) => s + (f.size ?? 0), 0)
    if (total <= CACHE_LIMIT_BYTES) return
    const oldest = [...items].sort((a, b) => (a.mtime ?? 0) - (b.mtime ?? 0))
    for (const f of oldest) {
      if (total <= CACHE_LIMIT_BYTES) break
      await Filesystem.deleteFile({ path: f.name, directory: Directory.Data })
      total -= f.size ?? 0
      delete cacheIndex.value[f.name]
    }
    await persistIndex()
  } catch {
    // best effort, never block playback on cache housekeeping
  }
}

export async function clearCache() {
  try {
    const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data })
    for (const f of files) {
      if (f.type === 'file') {
        await Filesystem.deleteFile({ path: f.name, directory: Directory.Data })
      }
    }
    cacheIndex.value = {}
    await persistIndex()
    if (view.value === 'cache') cacheEntries.value = []
  } catch {
    // ignore
  }
}

/** Deletes a single cached track (file + index entry) and refreshes the view. */
export async function deleteCached(localName: string) {
  try {
    await Filesystem.deleteFile({ path: localName, directory: Directory.Data })
  } catch {
    // file may already be gone; drop the index entry anyway
  }
  delete cacheIndex.value[localName]
  await persistIndex()
  cacheEntries.value = cacheEntries.value.filter((c) => c.localName !== localName)
}

// --- FTP browsing ---

export async function list(target = path.value) {
  loading.value = true
  error.value = ''
  try {
    const res = await Ftp.list({ ...creds(), path: target })
    path.value = target
    entries.value = res.entries
    view.value = 'ftp'
    saveCreds()
  } catch (e: unknown) {
    error.value = message(e)
    // FTP unreachable: fall back to the offline cache
    offlineNotice.value = 'Hors ligne, lecture du cache'
    await showCache()
  } finally {
    loading.value = false
  }
}

export function openDir(name: string) {
  list(join(path.value, name))
}

export function goUp() {
  if (path.value === '/' || path.value === '') return
  const trimmed = path.value.replace(/\/+$/, '')
  const parent = trimmed.slice(0, trimmed.lastIndexOf('/')) || '/'
  list(parent)
}

// --- Cache view ---

export async function loadCache() {
  const { files } = await Filesystem.readdir({ path: '', directory: Directory.Data })
  cacheEntries.value = files
    .filter((f) => f.type === 'file' && isAudio(f.name))
    .map((f) => {
      const meta = cacheIndex.value[f.name]
      return {
        localName: f.name,
        display: meta?.name ?? f.name,
        dir: meta?.dir ?? '—',
        size: f.size ?? 0,
      }
    })
    .sort((a, b) => a.dir.localeCompare(b.dir) || a.display.localeCompare(b.display))
}

export async function showCache() {
  view.value = 'cache'
  await loadCache()
}

export function showFtp() {
  view.value = 'ftp'
  offlineNotice.value = ''
}

/** Navigates the FTP browser back to the folder of the playing track. */
export function goToCurrent() {
  if (currentDir.value && currentDir.value !== '—') list(currentDir.value)
}

// --- Bulk caching of the current folder (for offline use) ---

export const caching = ref(false)
export const cacheProgress = ref({ done: 0, total: 0 })

/** Downloads every audio file of the current folder into the cache, one by one
 *  (reuses the per-file download; free progress, at the cost of one FTPES
 *  reconnection per file). */
export async function cacheCurrentFolder() {
  if (caching.value) return
  const tracks = entries.value.filter((e) => !e.isDirectory && isAudio(e.name))
  if (!tracks.length) return
  caching.value = true
  cacheProgress.value = { done: 0, total: tracks.length }
  error.value = ''
  try {
    for (const e of tracks) {
      await ensureRemoteSrc(join(path.value, e.name))
      cacheProgress.value.done++
    }
  } catch (err: unknown) {
    error.value = message(err)
  } finally {
    caching.value = false
  }
}

// --- Playback ---

async function ensureRemoteSrc(remotePath: string): Promise<string> {
  const localName = localNameFor(remotePath)
  try {
    await Filesystem.stat({ path: localName, directory: Directory.Data })
    const { uri } = await Filesystem.getUri({ path: localName, directory: Directory.Data })
    return Capacitor.convertFileSrc(uri)
  } catch {
    const { localPath } = await Ftp.download({ ...creds(), remotePath, localName })
    await rememberCache(localName, remotePath)
    enforceCacheLimit()
    return Capacitor.convertFileSrc(localPath)
  }
}

async function localSrc(localName: string): Promise<string> {
  const { uri } = await Filesystem.getUri({ path: localName, directory: Directory.Data })
  return Capacitor.convertFileSrc(uri)
}

const LAST_KEY = 'last-track'

function persistLast(track: Track) {
  Preferences.set({
    key: LAST_KEY,
    value: JSON.stringify({ display: track.display, dir: track.dir, kind: track.kind, ref: track.ref }),
  })
}

async function load(track: Track) {
  downloading.value = true
  error.value = ''
  currentName.value = track.display
  currentDir.value = track.dir
  try {
    currentSrc.value = await track.resolve()
    isPlaying.value = true
    persistLast(track)
  } catch (e: unknown) {
    error.value = message(e)
    isPlaying.value = false
  } finally {
    downloading.value = false
  }
}

/** Sets the queue, selects the track with the given id, and starts playback. */
function startQueue(tracks: Track[], id: string) {
  queue.value = tracks
  index.value = tracks.findIndex((t) => t.id === id)
  if (index.value >= 0) load(tracks[index.value])
}

export function play(name: string) {
  const tracks = entries.value
    .filter((e) => !e.isDirectory && isAudio(e.name))
    .map((e): Track => {
      const remotePath = join(path.value, e.name)
      return {
        id: e.name,
        display: e.name,
        dir: path.value,
        kind: 'remote',
        ref: remotePath,
        resolve: () => ensureRemoteSrc(remotePath),
      }
    })
  startQueue(tracks, name)
}

export function playCache(localName: string) {
  const tracks = cacheEntries.value.map((c): Track => ({
    id: c.localName,
    display: c.display,
    dir: c.dir,
    kind: 'cache',
    ref: c.localName,
    resolve: () => localSrc(c.localName),
  }))
  startQueue(tracks, localName)
}

export function hasNext() {
  return index.value >= 0 && index.value < queue.value.length - 1
}

export function hasPrev() {
  return index.value > 0
}

export function next() {
  if (hasNext()) {
    index.value++
    load(queue.value[index.value])
  }
}

export function prev() {
  if (hasPrev()) {
    index.value--
    load(queue.value[index.value])
  }
}

// --- Resume last track on app open ---

/** Restores the last played track into the player bar, ready but not playing
 *  (no auto-play). Playback starts when the user presses play (see resume). */
export async function restoreLast() {
  const { value } = await Preferences.get({ key: LAST_KEY })
  if (!value) return
  try {
    const d = JSON.parse(value) as { display: string; dir: string; kind: 'remote' | 'cache'; ref: string }
    const track: Track = {
      id: d.ref,
      display: d.display,
      dir: d.dir,
      kind: d.kind,
      ref: d.ref,
      resolve: () => (d.kind === 'cache' ? localSrc(d.ref) : ensureRemoteSrc(d.ref)),
    }
    queue.value = [track]
    index.value = 0
    currentName.value = d.display
    currentDir.value = d.dir
    // currentSrc stays empty: the bar shows the track, playback is deferred.
  } catch {
    // ignore corrupt descriptor
  }
}

/** Loads the primed track when the player has nothing loaded yet (first press
 *  of play after a resume). */
export function resume() {
  if (!currentSrc.value && index.value >= 0) load(queue.value[index.value])
}
