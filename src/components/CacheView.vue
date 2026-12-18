<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  cacheEntries,
  playCache,
  deleteCached,
  currentName,
  offlineNotice,
  clearCache,
  type CacheItem,
} from '../ftp/store'

const clearing = ref(false)

async function onClearCache() {
  clearing.value = true
  await clearCache()
  clearing.value = false
}

const groups = computed(() => {
  const map = new Map<string, CacheItem[]>()
  for (const item of cacheEntries.value) {
    const arr = map.get(item.dir) ?? []
    arr.push(item)
    map.set(item.dir, arr)
  }
  return [...map.entries()].map(([dir, items]) => ({ dir, items }))
})

const totalSize = computed(() => cacheEntries.value.reduce((s, c) => s + c.size, 0))

function fmtSize(b: number) {
  return b > 1e6 ? (b / 1e6).toFixed(1) + ' Mo' : Math.round(b / 1e3) + ' Ko'
}
</script>

<template>
  <section class="cache">
    <p v-if="offlineNotice" class="notice">⚠ {{ offlineNotice }}</p>
    <p v-if="!cacheEntries.length" class="empty">Cache vide, rien à lire hors ligne.</p>

    <div v-if="cacheEntries.length" class="total">
      {{ cacheEntries.length }} morceau(x) · {{ fmtSize(totalSize) }}
    </div>

    <div v-for="g in groups" :key="g.dir" class="group">
      <div class="dir">{{ g.dir }}</div>
      <ul>
        <li v-for="it in g.items" :key="it.localName" :class="{ playing: currentName === it.display }">
          <button class="row" @click="playCache(it.localName)">
            <span class="ic">♪</span>
            <span class="nm">{{ it.display }}</span>
            <small class="sz">{{ fmtSize(it.size) }}</small>
          </button>
          <button class="del" aria-label="Supprimer du cache" @click="deleteCached(it.localName)">
            <svg class="del-ic" viewBox="0 0 24 24">
              <path d="M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 11H7z" />
            </svg>
          </button>
        </li>
      </ul>
    </div>

    <button v-if="cacheEntries.length" class="clear" :disabled="clearing" @click="onClearCache">
      {{ clearing ? 'NETTOYAGE…' : 'VIDER LE CACHE' }}
    </button>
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
.total {
  padding: 10px 16px;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--dim);
  border-bottom: 1px solid var(--line);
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
  display: flex;
  align-items: center;
  border-bottom: 1px solid var(--line);
}
li.playing .row {
  color: var(--accent);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
  padding: 12px 0 12px 16px;
  background: none;
  border: none;
  color: var(--fg);
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.del {
  flex-shrink: 0;
  display: flex;
  padding: 12px 16px;
  background: none;
  border: none;
  color: var(--dim);
  cursor: pointer;
}
.del-ic {
  width: 16px;
  height: 16px;
  fill: currentColor;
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
.clear {
  display: block;
  margin: 20px 16px;
  padding: 12px;
  width: calc(100% - 32px);
  background: none;
  border: 1px solid var(--line);
  color: var(--dim);
  letter-spacing: 2px;
  cursor: pointer;
}
.clear:disabled {
  opacity: 0.4;
}
</style>
