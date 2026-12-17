import { ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { Directory, Filesystem } from '@capacitor/filesystem'
import { Ftp, type FtpEntry } from '../plugins/ftp'

const AUDIO_EXT = ['mp3', 'flac', 'm4a', 'aac', 'ogg', 'opus', 'wav']
const PREFS_KEY = 'ftp'

// Connection settings (persisted)
export const host = ref('')
export const port = ref(21678)
export const user = ref('freebox')
export const password = ref('')

// Browsing state
export const path = ref('/')
export const entries = ref<FtpEntry[]>([])
export const loading = ref(false)
export const error = ref('')

// Player state
export const currentName = ref('')
export const currentSrc = ref('')
export const downloading = ref(false)
export const isPlaying = ref(false)
const queue = ref<string[]>([])
const index = ref(-1)

function creds() {
  return { host: host.value, port: port.value, user: user.value, password: password.value }
}

function join(dir: string, name: string) {
  return (dir.endsWith('/') ? dir : dir + '/') + name
}

/** Cache file name: full remote path flattened, so same-named tracks in
 *  different folders don't collide. */
function localNameFor(remotePath: string) {
  return remotePath.replace(/^\/+/, '').replace(/\//g, '_')
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e)
}

export function isAudio(name: string) {
  const dot = name.lastIndexOf('.')
  return dot >= 0 && AUDIO_EXT.includes(name.slice(dot + 1).toLowerCase())
}

export async function loadCreds() {
  const { value } = await Preferences.get({ key: PREFS_KEY })
  if (!value) return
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

const CACHE_LIMIT_BYTES = 500 * 1024 * 1024 // 500 MB

/** Deletes the oldest cached tracks until the cache is back under the limit. */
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
    }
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
  } catch {
    // ignore
  }
}

export async function list(target = path.value) {
  loading.value = true
  error.value = ''
  try {
    const res = await Ftp.list({ ...creds(), path: target })
    path.value = target
    entries.value = res.entries
    saveCreds()
  } catch (e: unknown) {
    error.value = message(e)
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

/** Returns a WebView-playable src for a track, downloading it only if the
 *  cached copy is missing. */
async function ensureSrc(name: string): Promise<string> {
  const remotePath = join(path.value, name)
  const localName = localNameFor(remotePath)
  try {
    await Filesystem.stat({ path: localName, directory: Directory.Data })
    const { uri } = await Filesystem.getUri({ path: localName, directory: Directory.Data })
    return Capacitor.convertFileSrc(uri)
  } catch {
    const { localPath } = await Ftp.download({ ...creds(), remotePath, localName })
    enforceCacheLimit()
    return Capacitor.convertFileSrc(localPath)
  }
}

async function load(name: string) {
  downloading.value = true
  error.value = ''
  currentName.value = name
  try {
    currentSrc.value = await ensureSrc(name)
    isPlaying.value = true
  } catch (e: unknown) {
    error.value = message(e)
    isPlaying.value = false
  } finally {
    downloading.value = false
  }
}

export function play(name: string) {
  queue.value = entries.value
    .filter((e) => !e.isDirectory && isAudio(e.name))
    .map((e) => e.name)
  index.value = queue.value.indexOf(name)
  load(name)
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
