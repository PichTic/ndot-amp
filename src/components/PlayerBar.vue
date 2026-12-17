<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import {
  currentName,
  currentSrc,
  downloading,
  isPlaying,
  next,
  prev,
  hasNext,
  hasPrev,
  goToCurrent,
  resume,
} from '../ftp/store'

const audio = ref<HTMLAudioElement | null>(null)
const currentTime = ref(0)
const duration = ref(0)

// --- Scrolling title (marquee only when it overflows) ---
const titleBox = ref<HTMLElement | null>(null)
const titleInner = ref<HTMLElement | null>(null)
const scrolling = ref(false)
const shift = ref(0)
const durationMs = ref(8000)

async function measureTitle() {
  await nextTick()
  const box = titleBox.value
  const inner = titleInner.value
  if (!box || !inner) return
  const overflow = inner.scrollWidth - box.clientWidth
  scrolling.value = overflow > 4
  shift.value = scrolling.value ? -overflow : 0
  // Constant scroll speed: longer titles take proportionally longer.
  durationMs.value = Math.min(24000, Math.max(6000, overflow * 60))
}
watch([currentName, downloading], measureTitle)

// --- Real VU meter via Web Audio AnalyserNode ---
const vuCanvas = ref<HTMLCanvasElement | null>(null)
let accent = ''
let audioCtx: AudioContext | null = null
let analyser: AnalyserNode | null = null
let graphReady = false
let raf = 0

function ensureGraph() {
  const el = audio.value
  if (graphReady || !el) return
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  audioCtx = new Ctx()
  const source = audioCtx.createMediaElementSource(el)
  analyser = audioCtx.createAnalyser()
  analyser.fftSize = 256
  source.connect(analyser)
  analyser.connect(audioCtx.destination)
  graphReady = true
}

function loop() {
  raf = requestAnimationFrame(loop)
  const c = vuCanvas.value
  if (!analyser || !c) return
  const ctx = c.getContext('2d')
  if (!ctx) return
  if (!accent) {
    accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e60012'
  }
  const dpr = window.devicePixelRatio || 1
  const cssW = c.clientWidth
  const cssH = c.clientHeight
  if (c.width !== Math.round(cssW * dpr) || c.height !== Math.round(cssH * dpr)) {
    c.width = Math.round(cssW * dpr)
    c.height = Math.round(cssH * dpr)
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, cssW, cssH)
  ctx.fillStyle = accent
  const data = new Uint8Array(analyser.frequencyBinCount)
  analyser.getByteFrequencyData(data)
  // Spread the useful (lower) bins across the full width; 1px bars, 1px gaps.
  const usable = Math.min(data.length, 96)
  const stepX = 2
  const n = Math.floor(cssW / stepX)
  for (let i = 0; i < n; i++) {
    const bin = Math.floor((i / n) * usable)
    const h = 2 + (data[bin] / 255) * (cssH - 2)
    ctx.fillRect(i * stepX, cssH - h, 1, h)
  }
}

async function onPlay() {
  isPlaying.value = true
  ensureGraph()
  if (audioCtx?.state === 'suspended') await audioCtx.resume()
  if (!raf) loop()
}

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf)
  audioCtx?.close()
})

watch(currentSrc, async (src) => {
  if (!src) return
  await nextTick()
  const a = audio.value
  if (!a) return
  a.load()
  try {
    await a.play()
  } catch {
    // autoplay may be blocked; user can press play
  }
})

function toggle() {
  // After a resume-on-open, nothing is loaded yet: first press loads the track.
  if (!currentSrc.value) {
    resume()
    return
  }
  const a = audio.value
  if (!a) return
  if (a.paused) a.play()
  else a.pause()
}

function onSeek(e: Event) {
  const a = audio.value
  if (a) a.currentTime = Number((e.target as HTMLInputElement).value)
}

function fmt(s: number) {
  if (!isFinite(s)) return '0:00'
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  return `${m}:${sec.toString().padStart(2, '0')}`
}
</script>

<template>
  <footer class="player">
    <audio
      ref="audio"
      :src="currentSrc"
      @timeupdate="currentTime = audio?.currentTime ?? 0"
      @loadedmetadata="duration = audio?.duration ?? 0"
      @ended="next"
      @play="onPlay"
      @pause="isPlaying = false"
    />

    <canvas ref="vuCanvas" class="vu" />

    <div class="top">
      <button class="title-btn" title="Aller au dossier du morceau" @click="goToCurrent">
        <span class="locate">⌖</span>
        <span ref="titleBox" class="title">
          <span
            ref="titleInner"
            class="title-inner"
            :class="{ scroll: scrolling }"
            :style="{ '--shift': shift + 'px', '--dur': durationMs + 'ms' }"
          >
            {{ downloading ? '⬇ ' + currentName : currentName }}
          </span>
        </span>
      </button>
      <span class="time">{{ fmt(currentTime) }} / {{ fmt(duration) }}</span>
    </div>

    <div class="bottom">
      <input
        class="seek"
        type="range"
        min="0"
        :max="duration || 0"
        :value="currentTime"
        step="1"
        @input="onSeek"
      />
      <div class="controls">
        <button :disabled="!hasPrev()" aria-label="Précédent" @click="prev">
          <svg class="ic" viewBox="0 0 24 24"><path d="M7 5h2v14H7z" /><path d="M20 5 9 12l11 7z" /></svg>
        </button>
        <button class="play" aria-label="Lecture/Pause" @click="toggle">
          <svg v-if="isPlaying" class="ic" viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" /></svg>
          <svg v-else class="ic" viewBox="0 0 24 24"><path d="M8 5v14l11-7z" /></svg>
        </button>
        <button :disabled="!hasNext()" aria-label="Suivant" @click="next">
          <svg class="ic" viewBox="0 0 24 24"><path d="M15 5h2v14h-2z" /><path d="M4 5l11 7-11 7z" /></svg>
        </button>
      </div>
    </div>
  </footer>
</template>

<style scoped>
.player {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 10px 14px calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--accent);
  background: #101010;
}

/* Top row: title (with locate icon) + elapsed/total time */
.top {
  display: flex;
  align-items: center;
  gap: 10px;
}
.title-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: 1;
  min-width: 0;
  padding: 0;
  background: none;
  border: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
.locate {
  flex-shrink: 0;
  color: var(--accent);
  font-size: 14px;
  line-height: 1;
}
.title {
  display: block;
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.title-inner {
  display: inline-block;
  white-space: nowrap;
  font-size: 13px;
}
.title-inner.scroll {
  animation: marquee var(--dur, 8s) ease-in-out infinite;
}
@keyframes marquee {
  0%,
  12% {
    transform: translateX(0);
  }
  50% {
    transform: translateX(var(--shift, 0));
  }
  88%,
  100% {
    transform: translateX(0);
  }
}
.time {
  flex-shrink: 0;
  font-size: 10px;
  color: var(--dim);
  letter-spacing: 1px;
}

/* Full-width VU meter band (canvas spectrum) across the top of the player */
.vu {
  display: block;
  width: 100%;
  height: 20px;
}

/* Bottom row: seek bar + controls */
.bottom {
  display: flex;
  align-items: center;
  gap: 12px;
}
.seek {
  flex: 1;
  min-width: 0;
  height: 3px;
  accent-color: var(--accent);
}
.controls {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.controls button {
  display: flex;
  padding: 7px;
  background: none;
  border: none;
  color: var(--fg);
  cursor: pointer;
}
.controls .ic {
  width: 18px;
  height: 18px;
  fill: currentColor;
}
.controls button:disabled {
  opacity: 0.3;
}
.controls .play {
  color: var(--accent);
}
</style>
