// Pure helpers for FTP paths, cache file names and audio detection.
// Kept free of any Capacitor/Vue dependency so they are trivially unit-testable.

export const AUDIO_EXT = ['mp3', 'flac', 'm4a', 'aac', 'ogg', 'opus', 'wav']

/** Joins a directory and an entry name with a single slash. */
export function join(dir: string, name: string) {
  return (dir.endsWith('/') ? dir : dir + '/') + name
}

/** Parent directory of a path; the root ('/') is its own parent. */
export function parentPath(path: string) {
  if (path === '/' || path === '') return '/'
  const trimmed = path.replace(/\/+$/, '')
  return trimmed.slice(0, trimmed.lastIndexOf('/')) || '/'
}

/** 64-bit hex hash of a string (two djb2 passes with different seeds). */
export function hash64(s: string) {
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
export function localNameFor(remotePath: string) {
  const slash = remotePath.lastIndexOf('/')
  const dot = remotePath.lastIndexOf('.')
  const ext = dot > slash ? remotePath.slice(dot) : ''
  return hash64(remotePath) + ext
}

/** True if the file name has a recognised audio extension. */
export function isAudio(name: string) {
  const dot = name.lastIndexOf('.')
  return dot >= 0 && AUDIO_EXT.includes(name.slice(dot + 1).toLowerCase())
}
