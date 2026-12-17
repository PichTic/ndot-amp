<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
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
      @play="isPlaying = true"
      @pause="isPlaying = false"
    />

    <div class="vu" :class="{ on: isPlaying }">
      <i v-for="n in 7" :key="n" :style="{ animationDelay: n * 80 + 'ms' }" />
    </div>

    <div class="info">
      <div class="title">{{ downloading ? '⬇ ' + currentName : currentName }}</div>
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
  height: 3px;
  background: var(--accent);
  animation: vu 560ms steps(4, end) infinite alternate;
  animation-play-state: paused;
}
.vu.on i {
  animation-play-state: running;
}
@keyframes vu {
  from {
    height: 3px;
  }
  to {
    height: 20px;
  }
}
.info {
  flex: 1;
  min-width: 0;
}
.title {
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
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
