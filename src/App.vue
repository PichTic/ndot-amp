<script setup lang="ts">
import { onMounted } from 'vue'
import { loadCreds, restoreLast, currentName, view, showCache, showFtp } from './ftp/store'
import SettingsPanel from './components/SettingsPanel.vue'
import FileBrowser from './components/FileBrowser.vue'
import CacheView from './components/CacheView.vue'
import PlayerBar from './components/PlayerBar.vue'

onMounted(async () => {
  await loadCreds()
  await restoreLast()
})

function toggleView() {
  if (view.value === 'ftp') showCache()
  else showFtp()
}
</script>

<template>
  <div class="app">
    <header class="top">
      <h1>ndot<span class="dot">●</span>amp</h1>
      <button class="switch" @click="toggleView">
        {{ view === 'ftp' ? 'CACHE' : 'FTP' }}
      </button>
    </header>
    <main class="scroll">
      <template v-if="view === 'ftp'">
        <SettingsPanel />
        <FileBrowser />
      </template>
      <CacheView v-else />
    </main>
    <PlayerBar v-if="currentName" />
  </div>
</template>

<style scoped>
.app {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(14px + env(safe-area-inset-top)) 16px 14px;
  border-bottom: 1px solid var(--line);
}
h1 {
  margin: 0;
  font-size: 18px;
  letter-spacing: 4px;
  text-transform: lowercase;
}
.dot {
  color: var(--accent);
  margin: 0 2px;
}
.switch {
  padding: 6px 12px;
  background: none;
  border: 1px solid var(--line);
  color: var(--dim);
  letter-spacing: 2px;
  font-size: 11px;
  cursor: pointer;
}
.scroll {
  flex: 1;
  overflow-y: auto;
}
</style>
