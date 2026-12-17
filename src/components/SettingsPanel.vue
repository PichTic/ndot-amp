<script setup lang="ts">
import { ref } from 'vue'
import { host, port, user, password, list, loading, clearCache } from '../ftp/store'

const open = ref(false)
const clearing = ref(false)

function connect() {
  open.value = false
  list('/')
}

async function onClearCache() {
  clearing.value = true
  await clearCache()
  clearing.value = false
}
</script>

<template>
  <section class="settings">
    <button class="head" @click="open = !open">
      <span>⚙ RÉGLAGES FTP</span>
      <span>{{ open ? '▾' : '▸' }}</span>
    </button>
    <div v-if="open" class="body">
      <label>Hôte <input v-model="host" placeholder="88.166.x.x" autocapitalize="off" /></label>
      <label>Port <input v-model.number="port" type="number" /></label>
      <label>Utilisateur <input v-model="user" autocapitalize="off" /></label>
      <label>Mot de passe <input v-model="password" type="password" /></label>
      <button class="connect" :disabled="loading" @click="connect">CONNECTER</button>
      <button class="clear" :disabled="clearing" @click="onClearCache">
        {{ clearing ? 'NETTOYAGE…' : 'VIDER LE CACHE' }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.settings {
  border-bottom: 1px solid var(--line);
}
.head {
  width: 100%;
  display: flex;
  justify-content: space-between;
  padding: 12px 16px;
  background: none;
  border: none;
  color: var(--dim);
  letter-spacing: 2px;
  font-size: 12px;
  cursor: pointer;
}
.body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0 16px 16px;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 11px;
  letter-spacing: 1px;
  color: var(--dim);
}
input {
  padding: 10px;
  font-size: 16px;
  background: #141414;
  border: 1px solid var(--line);
  color: var(--fg);
}
.connect {
  margin-top: 4px;
  padding: 12px;
  background: var(--accent);
  border: none;
  color: #fff;
  letter-spacing: 2px;
  cursor: pointer;
}
.connect:disabled {
  opacity: 0.4;
}
.clear {
  padding: 10px;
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
