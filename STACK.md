# Stack technique

Mémo d'architecture pour reprendre le développement rapidement.
Pour les **décisions** et leur justification, voir [`CONCEPT.md`](CONCEPT.md) (qui fait foi).

## Sommaire

- [Vue d'ensemble](#vue-densemble)
- [Pile technique](#pile-technique)
- [Architecture](#architecture)
- [Spécificités plateforme](#spécificités-plateforme)
- [Développement local](#développement-local)
- [CI/CD et distribution](#cicd-et-distribution)

---

## Vue d'ensemble

Lecteur de musique Android personnel : il récupère les morceaux depuis le serveur
FTP d'une Freebox, les stocke sur le téléphone, et les joue, avec un mode
hors-ligne.

Principe directeur : **tout écran est du web (Vue)**, **tout accès réseau FTP est
natif (Kotlin)**, les deux reliés par le pont Capacitor. Le modèle de lecture est
*télécharger → ranger dans le dossier privé de l'app → lire* (pas de streaming).

## Pile technique

| Rôle | Techno |
|------|--------|
| UI | Vue 3 + Vite + TypeScript |
| Empaquetage Android | Capacitor (WebView + accès natif) |
| Accès FTP | Module Kotlin maison + Apache Commons Net (`FTPSClient`) |
| Stockage local | `@capacitor/filesystem` (`Directory.Data`, dossier privé) |
| Réglages / identifiants | `@capacitor/preferences` |
| Lecture audio | `<audio>` HTML + `Capacitor.convertFileSrc()` |
| VU-mètre | Web Audio API (`AnalyserNode`) rendu sur `<canvas>` |
| Police | Doto (dot-matrix, sous-ensemble latin embarqué, OFL) |
| Tests | Vitest |

## Architecture

**Découpage**

- Logique centralisée dans `src/ftp/store.ts` (singleton de refs Vue, pas de Pinia).
- Composants : `SettingsPanel`, `FileBrowser`, `CacheView`, `PlayerBar`.
- Module natif : `android/app/src/main/java/com/pichtic/ndotamp/FtpPlugin.kt`,
  expose `probe` / `list` / `download`. **Sans état** : une connexion FTPES par appel.

**Fonctions clés du store**

| Domaine | Fonctions |
|---------|-----------|
| Navigation FTP | `list`, `openDir`, `goUp` |
| Lecture | `play` (dossier FTP), `playCache` (hors-ligne), `next` / `prev`, `goToCurrent` |
| Hors-ligne | vue `CacheView`, repli auto si `list()` échoue, `isCached` (note ♪ rouge en vue FTP) |
| Cache dossier | `cacheCurrentFolder` (boucle sur `download`, compteur de progression) |
| Reprise ouverture | `restoreLast` + `resume` (sans auto-play) |
| Nommage cache | `localNameFor` : hash du chemin distant (évite `ENAMETOOLONG`) |

## Spécificités plateforme

**FTPES Freebox** (dans `FtpPlugin.kt`)

- TLS explicite `FTPSClient(false)`, **certificat non vérifié** (connexion par IP publique).
- **Canal de données en clair (`PROT C`)** : la Freebox exige `require_ssl_reuse`,
  infaisable sur Android/Conscrypt (sinon `426 Data channel closed`).
- Noms de fichiers en UTF-8 (`controlEncoding`), mode passif + NAT
  (`isRemoteVerificationEnabled = false`).

**Barres système (bord à bord)**

Android 16 impose le edge-to-edge. Rendu fondu : `styles.xml` (barres
transparentes + `windowBackground` `#0a0a0a` + icônes claires) et, côté web,
`viewport-fit=cover` + `env(safe-area-inset-*)` sur le header et la barre lecteur.

**Icône / splash**

Point rouge sur off-black `#0a0a0a`. Régénération : éditer `scripts/gen-icons.mjs`
(sharp), puis `npx @capacitor/assets generate --android --iconBackgroundColor '#0a0a0a' …`.

## Développement local

**Outillage (macOS)**

- Node **24** via `fnm` (épinglé dans `.node-version`), requis par Capacitor CLI.
- **Build Android sous JDK 21** (pas 17, sinon `invalid source release: 21`).
- Android SDK command-line tools : `/opt/homebrew/share/android-commandlinetools`.
- Câblage Gradle fait main (plugin Kotlin racine + résolveur Foojay pour le JDK 21) ;
  voir `CONCEPT.md`.

**Chaîne de build**

Toujours `build` puis `cap sync` **avant** un build Android — sinon l'APK embarque
un web périmé.

```bash
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export JAVA_HOME=<JDK 21>          # ex. temurin@21 via brew

npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

**Vérifications**

```bash
npm run typecheck   # vue-tsc
npm run test        # Vitest
```

Les tests couvrent les **fonctions pures** de `src/ftp/paths.ts` (chemins, hash du
nom de cache, détection audio). Le store (couplé à Capacitor), les composants et
le FTP natif ne sont **pas** testés — choix assumé.

## CI/CD et distribution

**Dépôt** : `github.com/PichTic/ndot-amp` (public, identité pseudonyme PichTic +
e-mail no-reply). Première version distribuée : Release **v1.0.0** (APK signé).

**Workflows GitHub Actions**

| Workflow | Déclencheur | Rôle |
|----------|-------------|------|
| `ci.yml` | push / PR | job `check` (typecheck + test + build web) et job `android` (`assembleDebug`) |
| `release.yml` | tag `vX.Y.Z` | build l'**APK release signé** et le publie en Release |
| `codeql.yml` | push / PR / hebdo | scan de sécurité JS/TS (non bloquant, onglet Security) |
| `dependabot-auto-merge.yml` | PR Dependabot | auto-merge des **patch/mineur** quand la CI est verte |

**Signature** : pilotée par `android/keystore.properties` (gitignoré) en local ;
en CI, reconstruite depuis les secrets Actions `KEYSTORE_BASE64`,
`KEYSTORE_PASSWORD`, `KEY_ALIAS`. Le keystore `~/ndot-amp-release.jks` et son mot
de passe sont **hors dépôt et irremplaçables** (à sauvegarder).

**Publier une mise à jour** : bumper `versionCode` / `versionName` dans
`android/app/build.gradle`, committer, puis :

```bash
git tag vX.Y.Z && git push --tags
```

**Dépendances** : Dependabot actif. Les majeures de `@capacitor/cli` sont
**ignorées** (passer au CLI 9 impose une migration de la plateforme `android/`).
Les majeures d'actions restent à merger manuellement. Contrainte : garder
`android-actions/setup-android` en **v4** (v3 casse le runner).

**Garde-fou** : la branche `main` exige les checks `check` + `android` (admin
exempté, donc les push directs restent possibles).
