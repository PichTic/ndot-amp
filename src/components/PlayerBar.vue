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
const BARS = 7
const bars = ref<number[]>(Array(BARS).fill(3))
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
  analyser.fftSize = 64
  source.connect(analyser)
  analyser.connect(audioCtx.destination)
  graphReady = true
}

function loop() {
  raf = requestAnimationFrame(loop)
  if (!analyser) return
  const data = new Uint8Array(analyser.frequencyBinCount)
  analyser.getByteFrequencyData(data)
  const step = Math.floor(data.length / BARS)
  for (let i = 0; i < BARS; i++) {
    let sum = 0
    for (let j = 0; j < step; j++) sum += data[i * step + j]
    bars.value[i] = 3 + (sum / step / 255) * 17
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

    <div class="vu">
      <i v-for="(h, n) in bars" :key="n" :style="{ height: h + 'px' }" />
    </div>

    <div class="info">
      <div ref="titleBox" class="title">
        <span
          ref="titleInner"
          class="title-inner"
          :class="{ scroll: scrolling }"
          :style="{ '--shift': shift + 'px', '--dur': durationMs + 'ms' }"
        >
          {{ downloading ? '⬇ ' + currentName : currentName }}
        </span>
      </div>
      <input
        class="seek"
        type="range"
        min="0"
        :max="duration || 0"
        :value="currentTime"
        step="1"
        @input="onSeek"
      />
      <div class="time">{{ fmt(currentTime) }} / {{ fmt(duration) }}</div>
    </div>

    <div class="controls">
      <button :disabled="!hasPrev()" @click="prev">⏮</button>
      <button class="play" @click="toggle">{{ isPlaying ? '⏸' : '▶' }}</button>
      <button :disabled="!hasNext()" @click="next">⏭</button>
    </div>
  </footer>
</template>

<style scoped>
.player {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  border-top: 1px solid var(--accent);
  background: #101010;
}
.vu {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 20px;
}
.vu i {
  width: 3px;
  background: var(--accent);
  transition: height 60ms linear;
}
.info {
  flex: 1;
  min-width: 0;
}
.title {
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
.seek {
  width: 100%;
  height: 3px;
  margin: 6px 0;
  accent-color: var(--accent);
}
.time {
  font-size: 10px;
  color: var(--dim);
  letter-spacing: 1px;
}
.controls {
  display: flex;
  gap: 4px;
}
.controls button {
  padding: 8px;
  background: none;
  border: none;
  color: var(--fg);
  font-size: 16px;
  cursor: pointer;
}
.controls button:disabled {
  opacity: 0.3;
}
.controls .play {
  color: var(--accent);
}
</style>
