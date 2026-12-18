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

## Tests

- `npm run test` (Vitest) couvre les **fonctions pures** de `src/ftp/paths.ts`
  (chemins, hash du nom de cache, détection audio). Le reste (store couplé à
  Capacitor, composants, FTP natif) n'est **pas** testé, choix assumé.

## CI/CD et release (GitHub)

- **CI** (`.github/workflows/ci.yml`) sur push/PR : job `check`
  (typecheck + test + build web) et job `android` (`assembleDebug`).
- **Release auto** (`.github/workflows/release.yml`) : pousser un tag `vX.Y.Z`
  → build de l'**APK release signé** et publication d'une Release GitHub avec
  l'APK attaché (`ndot-amp-X.Y.Z.apk`).
- **Signature** : pilotée par `android/keystore.properties` (gitignoré) en local ;
  en CI, reconstruite depuis les secrets Actions `KEYSTORE_BASE64`,
  `KEYSTORE_PASSWORD`, `KEY_ALIAS`. Le keystore `~/ndot-amp-release.jks` et son
  mot de passe sont **hors dépôt** et irremplaçables (à sauvegarder).
- **Publier une mise à jour** : bumper `versionCode`/`versionName` dans
  `android/app/build.gradle`, committer, puis `git tag vX.Y.Z && git push --tags`.
- **Dependabot** actif. Contraintes connues : `android-actions/setup-android`
  doit être **v4** (v3 casse sur le runner) ; `setup-java@v4` déprécié (→ v5).

## Barres système (bord à bord)

Android 16 impose le edge-to-edge. Rendu fondu : `styles.xml` (barres
transparentes + `windowBackground` `#0a0a0a` + icônes claires) et, côté web,
`viewport-fit=cover` + `env(safe-area-inset-*)` sur le header et la barre lecteur.

## Icône / splash

Point rouge sur off-black `#0a0a0a`. Régénération : éditer `scripts/gen-icons.mjs`
(sharp) puis `npx @capacitor/assets generate --android --iconBackgroundColor '#0a0a0a' ...`.

## Versionnage

Dépôt **privé** `github.com/PichTic/ndot-amp`. Historique réécrit sous l'identité
pseudonyme `PichTic` + e-mail no-reply. Vincent gère les commits lui-même.
Première version distribuée : Release **v1.0.0** (APK signé).

## À faire plus tard (voir backlog en mémoire)

Gestes du passage en public (badge release, social preview, épingler), recherche,
épingler un album au cache, détection réseau propre, contrôles média natifs
(dépriorisé), découpage de `store.ts` (tests d'abord). Côté serveur : compte FTP
dédié lecture seule + durcissement (Freebox du père). Écartés : pochettes
d'album, tags ID3, shuffle/repeat.
