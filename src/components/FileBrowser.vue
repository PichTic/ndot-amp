<script setup lang="ts">
import { computed } from 'vue'
import {
  path,
  entries,
  loading,
  error,
  openDir,
  goUp,
  play,
  isAudio,
  isCached,
  currentName,
  caching,
  cacheProgress,
  cacheCurrentFolder,
} from '../ftp/store'

const hasTracks = computed(() => entries.value.some((e) => !e.isDirectory && isAudio(e.name)))
</script>

<template>
  <section class="browser">
    <div class="bar">
      <button class="up" :disabled="path === '/' || loading" @click="goUp">↑</button>
      <span class="path">{{ path }}</span>
      <button
        v-if="hasTracks"
        class="dl"
        :disabled="caching"
        title="Mettre le dossier en cache"
        @click="cacheCurrentFolder"
      >
        <span v-if="caching">{{ cacheProgress.done }}/{{ cacheProgress.total }}</span>
        <svg v-else class="dl-ic" viewBox="0 0 24 24">
          <path d="M11 3h2v8h3l-4 5-4-5h3z" />
          <path d="M5 19h14v2H5z" />
        </svg>
      </button>
    </div>

    <p v-if="error" class="error">⚠ {{ error }}</p>

    <ul class="list">
      <li v-for="e in entries" :key="e.name" :class="{ playing: currentName === e.name }">
        <button v-if="e.isDirectory" class="row" @click="openDir(e.name)">
          <span class="ic">▸</span><span class="nm">{{ e.name }}</span>
        </button>
        <button
          v-else
          class="row"
          :class="{ muted: !isAudio(e.name) }"
          :disabled="!isAudio(e.name)"
          @click="play(e.name)"
        >
          <span class="ic" :class="{ cached: isAudio(e.name) && isCached(e.name) }">{{ isAudio(e.name) ? '♪' : '·' }}</span><span class="nm">{{ e.name }}</span>
        </button>
      </li>
    </ul>

    <p v-if="loading" class="loading">⋯</p>
  </section>
</template>

<style scoped>
.bar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 16px;
  position: sticky;
  top: 0;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
}
.up {
  flex-shrink: 0;
  padding: 6px 12px;
  background: #141414;
  border: 1px solid var(--line);
  color: var(--fg);
  cursor: pointer;
}
.up:disabled {
  opacity: 0.3;
}
.path {
  flex: 1;
  min-width: 0;
  font-size: 12px;
  color: var(--dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
}
.dl {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  min-width: 42px;
  min-height: 32px;
  padding: 6px 10px;
  background: #141414;
  border: 1px solid var(--line);
  color: var(--accent);
  font-size: 12px;
  cursor: pointer;
}
.dl-ic {
  width: 16px;
  height: 16px;
  fill: currentColor;
}
.dl:disabled {
  color: var(--dim);
  cursor: default;
}
.error {
  margin: 10px 16px;
  color: var(--accent);
  font-size: 12px;
}
.list {
  list-style: none;
  margin: 0;
  padding: 0;
}
li {
  border-bottom: 1px solid var(--line);
}
li.playing .row {
  color: var(--accent);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 14px 16px;
  background: none;
  border: none;
  color: var(--fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.row.muted {
  color: #555;
  cursor: default;
}
.ic {
  flex-shrink: 0;
  width: 14px;
  color: var(--dim);
}
.nm {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ic.cached {
  color: var(--accent);
}
.loading {
  text-align: center;
  color: var(--dim);
  letter-spacing: 4px;
}
</style>
