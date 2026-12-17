<script setup lang="ts">
import {
  path,
  entries,
  loading,
  error,
  openDir,
  goUp,
  play,
  isAudio,
  currentName,
} from '../ftp/store'
</script>

<template>
  <section class="browser">
    <div class="bar">
      <button class="up" :disabled="path === '/' || loading" @click="goUp">↑</button>
      <span class="path">{{ path }}</span>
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
          <span class="ic">{{ isAudio(e.name) ? '♪' : '·' }}</span><span class="nm">{{ e.name }}</span>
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
  font-size: 12px;
  color: var(--dim);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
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
  width: 14px;
  color: var(--dim);
}
.nm {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.loading {
  text-align: center;
  color: var(--dim);
  letter-spacing: 4px;
}
</style>
