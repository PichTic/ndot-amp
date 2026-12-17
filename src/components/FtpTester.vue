<script setup lang="ts">
import { nextTick, onMounted, ref } from 'vue'
import { Capacitor } from '@capacitor/core'
import { Preferences } from '@capacitor/preferences'
import { Ftp, type FtpEntry } from '../plugins/ftp'

const host = ref('')
const port = ref(21678)
const user = ref('freebox')
const password = ref('')
const path = ref('/')

const entries = ref<FtpEntry[]>([])
const status = ref('')
const loading = ref(false)

const audioEl = ref<HTMLAudioElement | null>(null)
const audioSrc = ref('')
const nowPlaying = ref('')

function creds() {
  return { host: host.value, port: port.value, user: user.value, password: password.value }
}

function join(dir: string, name: string) {
  return (dir.endsWith('/') ? dir : dir + '/') + name
}

const PREFS_KEY = 'ftp'

async function loadCreds() {
  const { value } = await Preferences.get({ key: PREFS_KEY })
  if (!value) return
  try {
    const c = JSON.parse(value)
    host.value = c.host ?? host.value
    port.value = c.port ?? port.value
    user.value = c.user ?? user.value
    password.value = c.password ?? password.value
    path.value = c.path ?? path.value
  } catch {
    // ignore corrupt prefs
  }
}

async function saveCreds() {
  await Preferences.set({
    key: PREFS_KEY,
    value: JSON.stringify({
      host: host.value,
      port: port.value,
      user: user.value,
      password: password.value,
      path: path.value,
    }),
  })
}

onMounted(loadCreds)

async function doList() {
  loading.value = true
  status.value = 'Connexion…'
  entries.value = []
  try {
    const res = await Ftp.list({ ...creds(), path: path.value })
    entries.value = res.entries
    status.value = `${res.entries.length} entrée(s)`
    saveCreds()
  } catch (e: unknown) {
    status.value = 'Erreur : ' + (e instanceof Error ? e.message : String(e))
  } finally {
    loading.value = false
  }
}

function openDir(name: string) {
  path.value = join(path.value, name)
  doList()
}

async function playTrack(name: string) {
  loading.value = true
  status.value = `Téléchargement ${name}…`
  try {
    const res = await Ftp.download({ ...creds(), remotePath: join(path.value, name), localName: name })
    audioSrc.value = Capacitor.convertFileSrc(res.localPath)
    nowPlaying.value = name
    status.value = `Lecture ${name}`
    await nextTick()
    audioEl.value?.play()
  } catch (e: unknown) {
    status.value = 'Erreur : ' + (e instanceof Error ? e.message : String(e))
  } finally {
    loading.value = false
  }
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

    <audio v-if="audioSrc" ref="audioEl" :src="audioSrc" controls class="player" />

    <ul>
      <li v-for="e in entries" :key="e.name">
        <button v-if="e.isDirectory" class="entry" @click="openDir(e.name)">📁 {{ e.name }}</button>
        <button v-else class="entry" :disabled="loading" @click="playTrack(e.name)">
          🎵 {{ e.name }} <small>({{ e.size }} o)</small>
        </button>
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
.player {
  width: 100%;
}
.status {
  font-family: monospace;
}
ul {
  list-style: none;
  padding: 0;
}
li {
  border-bottom: 1px solid #333;
}
.entry {
  width: 100%;
  padding: 8px 0;
  background: none;
  border: none;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.entry:disabled {
  opacity: 0.5;
}
</style>
