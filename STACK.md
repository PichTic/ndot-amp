# ndot-amp — stack technique (mémo de reprise)

Référence rapide pour reprendre le dev. Pour les **décisions** et leur pourquoi,
voir `CONCEPT.md` (qui fait foi).

## Vue d'ensemble

Lecteur de musique Android personnel : récupère les morceaux depuis le FTP d'une
Freebox, les stocke en local, les joue. Frontière nette :
**tout écran = web (Vue)**, **tout accès réseau FTP = natif (Kotlin)**, reliés
par le pont Capacitor.

## Briques

| Rôle | Techno |
|------|--------|
| UI | Vue 3 + Vite + TypeScript |
| Empaquetage Android | Capacitor (WebView + accès natif) |
| Accès FTP | Module Kotlin maison + Apache Commons Net (`FTPSClient`) |
| Stockage local | `@capacitor/filesystem` (`Directory.Data`, dossier privé) |
| Réglages / identifiants | `@capacitor/preferences` |
| Lecture audio | `<audio>` HTML + `Capacitor.convertFileSrc()` |
| VU-mètre | Web Audio API (`AnalyserNode`) dessiné sur `<canvas>` |
| Police | Doto (dot-matrix, sous-ensemble latin embarqué, OFL) |

## Architecture applicative

- Logique centralisée dans `src/ftp/store.ts` (singleton de refs Vue, pas de Pinia).
- Composants : `SettingsPanel`, `FileBrowser`, `CacheView`, `PlayerBar`.
- Module natif : `android/app/src/main/java/com/vincent/ndotamp/FtpPlugin.kt`
  expose `probe` / `list` / `download`. **Sans état** : une connexion FTPES par appel.
- Modèle : télécharger → dossier privé app → lire. Pas de flux.

## Fonctions clés du store (`src/ftp/store.ts`)

- Navigation FTP : `list`, `openDir`, `goUp`.
- Lecture : `play` (dossier FTP), `playCache` (hors-ligne), `next`/`prev`,
  `goToCurrent` (revenir au dossier du morceau).
- Hors-ligne : vue `CacheView` + repli auto si `list()` échoue ; `isCached(name)`
  (note ♪ rouge en vue FTP).
- Cache dossier : `cacheCurrentFolder` (boucle JS sur `download`, compteur).
- Reprise à l'ouverture : `restoreLast` + `resume` (sans auto-play).
- Nommage cache : hash du chemin distant (`localNameFor`), + migration unique
  `migrateCacheNames` depuis l'ancien schéma.

## Spécificités FTPES Freebox

- TLS explicite `FTPSClient(false)`, **certificat non vérifié** (connexion par IP publique).
- **Canal de données en clair (`PROT C`)** : la Freebox exige `require_ssl_reuse`,
  infaisable sur Android/Conscrypt (sinon `426 Data channel closed`).
- Noms de fichiers en UTF-8 (`controlEncoding="UTF-8"`), mode passif + NAT
  (`isRemoteVerificationEnabled = false`).

## Outillage (Mac)

- Node **22** via `fnm` (épinglé dans `.node-version`).
- **Build Android sous JDK 21** (pas 17 : sinon `invalid source release: 21`).
- Android SDK command-line tools : `/opt/homebrew/share/android-commandlinetools`.
- Câblage Gradle ajouté à la main (plugin Kotlin racine + Foojay pour le JDK 21) ;
  détails dans `CONCEPT.md`.

## Boucle de build / déploiement

Chaîne **obligatoire** (ne jamais sauter `cap sync`, sinon l'APK embarque un web périmé) :

```
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

Variables d'env pour le build :

```
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
export JAVA_HOME=<JDK 21>   # ex. le JDK 21 Temurin, ou temurin@21 via brew
```

## Barres système (bord à bord)

Android 16 impose le edge-to-edge. Rendu fondu : `styles.xml` (barres
transparentes + `windowBackground` `#0a0a0a` + icônes claires) et, côté web,
`viewport-fit=cover` + `env(safe-area-inset-*)` sur le header et la barre lecteur.

## Icône / splash

Point rouge sur off-black `#0a0a0a`. Régénération : éditer `scripts/gen-icons.mjs`
(sharp) puis `npx @capacitor/assets generate --android --iconBackgroundColor '#0a0a0a' ...`.

## Versionnage

Git local, sans dépôt distant. Vincent gère les commits lui-même.

## À faire plus tard (voir backlog en mémoire)

Distribution famille (APK release signé + versionnage), recherche, gestion du
cache (taille / épingler), détection réseau propre, contrôles média natifs
(dépriorisé). Écartés : pochettes d'album, tags ID3, shuffle/repeat.
