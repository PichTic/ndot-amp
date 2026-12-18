import { describe, it, expect } from 'vitest'
import { join, parentPath, hash64, localNameFor, isAudio } from './paths'

describe('join', () => {
  it('joins a non-slash dir and a name', () => {
    expect(join('/music', 'a.mp3')).toBe('/music/a.mp3')
  })
  it('does not double the slash when dir already ends with one', () => {
    expect(join('/music/', 'a.mp3')).toBe('/music/a.mp3')
  })
  it('joins from the root', () => {
    expect(join('/', 'a.mp3')).toBe('/a.mp3')
  })
})

describe('parentPath', () => {
  it('returns the parent of a nested path', () => {
    expect(parentPath('/a/b/c')).toBe('/a/b')
  })
  it('returns root for a top-level folder', () => {
    expect(parentPath('/a')).toBe('/')
  })
  it('treats root as its own parent', () => {
    expect(parentPath('/')).toBe('/')
    expect(parentPath('')).toBe('/')
  })
  it('ignores a trailing slash', () => {
    expect(parentPath('/a/b/')).toBe('/a')
  })
})

describe('hash64', () => {
  it('is deterministic', () => {
    expect(hash64('/a/b/c.flac')).toBe(hash64('/a/b/c.flac'))
  })
  it('always produces 16 hex chars', () => {
    for (const s of ['', 'x', '/very/deep/path/with/a/long name.flac', 'éàü°']) {
      expect(hash64(s)).toMatch(/^[0-9a-f]{16}$/)
    }
  })
  it('differs for different inputs', () => {
    expect(hash64('/a/b/1.mp3')).not.toBe(hash64('/a/b/2.mp3'))
  })
  it('separates same track name in different folders', () => {
    expect(hash64('/jazz/01.mp3')).not.toBe(hash64('/rock/01.mp3'))
  })
})

describe('localNameFor', () => {
  it('keeps the file extension', () => {
    expect(localNameFor('/a/b/song.flac')).toMatch(/^[0-9a-f]{16}\.flac$/)
  })
  it('bounds the length regardless of a very long deep path (ENAMETOOLONG guard)', () => {
    const long = '/' + Array(30).fill('a very long folder or track name indeed').join('/') + '.flac'
    const name = localNameFor(long)
    expect(name.length).toBeLessThanOrEqual(32)
    expect(name.endsWith('.flac')).toBe(true)
  })
  it('handles a path with no extension', () => {
    expect(localNameFor('/a/b/noext')).toMatch(/^[0-9a-f]{16}$/)
  })
  it('does not treat a dot in a folder name as an extension', () => {
    expect(localNameFor('/a.b/track')).toMatch(/^[0-9a-f]{16}$/)
  })
  it('is unique per remote path', () => {
    expect(localNameFor('/a/x.mp3')).not.toBe(localNameFor('/b/x.mp3'))
  })
})

describe('isAudio', () => {
  it('accepts known audio extensions, case-insensitively', () => {
    for (const n of ['a.mp3', 'b.FLAC', 'c.m4a', 'd.Opus', 'e.wav']) {
      expect(isAudio(n)).toBe(true)
    }
  })
  it('rejects non-audio and extension-less names', () => {
    for (const n of ['cover.jpg', 'notes.txt', 'folder', 'README']) {
      expect(isAudio(n)).toBe(false)
    }
  })
  it('matches only the final extension', () => {
    expect(isAudio('track.flac.txt')).toBe(false)
    expect(isAudio('my.song.mp3')).toBe(true)
  })
})
