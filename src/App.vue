<script setup lang="ts">
import { onMounted } from 'vue'
import { loadCreds, currentName } from './ftp/store'
import SettingsPanel from './components/SettingsPanel.vue'
import FileBrowser from './components/FileBrowser.vue'
import PlayerBar from './components/PlayerBar.vue'

onMounted(loadCreds)
</script>

<template>
  <div class="app">
    <header class="top">
      <h1>ndot<span class="dot">●</span>amp</h1>
    </header>
    <main class="scroll">
      <SettingsPanel />
      <FileBrowser />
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
  padding: 14px 16px;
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
.scroll {
  flex: 1;
  overflow-y: auto;
}
</style>
