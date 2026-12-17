<script setup lang="ts">
import { computed } from 'vue'
import { cacheEntries, playCache, currentName, offlineNotice, type CacheItem } from '../ftp/store'

const groups = computed(() => {
  const map = new Map<string, CacheItem[]>()
  for (const item of cacheEntries.value) {
    const arr = map.get(item.dir) ?? []
    arr.push(item)
    map.set(item.dir, arr)
  }
  return [...map.entries()].map(([dir, items]) => ({ dir, items }))
})

function fmtSize(b: number) {
  return b > 1e6 ? (b / 1e6).toFixed(1) + ' Mo' : Math.round(b / 1e3) + ' Ko'
}
</script>

<template>
  <section class="cache">
    <p v-if="offlineNotice" class="notice">⚠ {{ offlineNotice }}</p>
    <p v-if="!cacheEntries.length" class="empty">Cache vide, rien à lire hors ligne.</p>

    <div v-for="g in groups" :key="g.dir" class="group">
      <div class="dir">{{ g.dir }}</div>
      <ul>
        <li v-for="it in g.items" :key="it.localName" :class="{ playing: currentName === it.display }">
          <button class="row" @click="playCache(it.localName)">
            <span class="ic">♪</span>
            <span class="nm">{{ it.display }}</span>
            <small class="sz">{{ fmtSize(it.size) }}</small>
          </button>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.notice {
  margin: 10px 16px;
  color: var(--accent);
  font-size: 12px;
}
.empty {
  margin: 24px 16px;
  color: var(--dim);
  text-align: center;
}
.dir {
  padding: 10px 16px 4px;
  font-size: 11px;
  color: var(--dim);
  letter-spacing: 1px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  direction: rtl;
  text-align: left;
}
ul {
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
  padding: 12px 16px;
  background: none;
  border: none;
  color: var(--fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.ic {
  width: 14px;
  color: var(--dim);
}
.nm {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sz {
  color: var(--dim);
  font-size: 10px;
}
</style>
