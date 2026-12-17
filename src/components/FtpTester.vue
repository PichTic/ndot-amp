<script setup lang="ts">
import { ref } from 'vue'
import { Ftp, type FtpEntry } from '../plugins/ftp'

const host = ref('')
const port = ref(21678)
const user = ref('freebox')
const password = ref('')
const path = ref('/')

const entries = ref<FtpEntry[]>([])
const status = ref('')
const loading = ref(false)

async function doList() {
  loading.value = true
  status.value = 'Connexion…'
  entries.value = []
  try {
    const res = await Ftp.list({
      host: host.value,
      port: port.value,
      user: user.value,
      password: password.value,
      path: path.value,
    })
    entries.value = res.entries
    status.value = `${res.entries.length} entrée(s)`
  } catch (e: unknown) {
    status.value = 'Erreur : ' + (e instanceof Error ? e.message : String(e))
  } finally {
    loading.value = false
  }
}

function openDir(name: string) {
  path.value = (path.value.endsWith('/') ? path.value : path.value + '/') + name
  doList()
}
</script>

<template>
  <div class="tester">
    <h1>ndot-amp · test FTP</h1>

    <label>Hôte <input v-model="host" placeholder="88.166.x.x" autocapitalize="off" /></label>
    <label>Port <input v-model.number="port" type="number" /></label>
    <label>Utilisateur <input v-model="user" autocapitalize="off" /></label>
    <label>Mot de passe <input v-model="password" type="password" /></label>
    <label>Chemin <input v-model="path" autocapitalize="off" /></label>

    <button :disabled="loading" @click="doList">Lister</button>
    <p class="status">{{ status }}</p>

    <ul>
      <li v-for="e in entries" :key="e.name">
        <button v-if="e.isDirectory" class="dir" @click="openDir(e.name)">📁 {{ e.name }}</button>
        <span v-else>🎵 {{ e.name }} <small>({{ e.size }} o)</small></span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.tester {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
  max-width: 420px;
  margin: 0 auto;
  text-align: left;
}
label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
}
input {
  padding: 8px;
  font-size: 16px;
}
button {
  padding: 12px;
  font-size: 16px;
}
.status {
  font-family: monospace;
}
ul {
  list-style: none;
  padding: 0;
}
li {
  padding: 4px 0;
  border-bottom: 1px solid #333;
}
.dir {
  padding: 4px 0;
  background: none;
  border: none;
  color: inherit;
  font: inherit;
  cursor: pointer;
}
</style>
