# ndot-amp, concept et décisions

Lecteur de musique Android personnel. Récupère les morceaux depuis le serveur
FTP d'une Freebox, les stocke en local sur le téléphone, et les joue dans un
lecteur intégré au look Nothing Phone avec des clins d'œil Winamp.

## Objectif

Récupérer et écouter sa musique depuis un serveur FTP, sur son propre téléphone.
Projet d'apprentissage, usage personnel/familial.

## Pile technique (figée)

| Rôle | Choix | Raison |
|------|-------|--------|
| UI | Vue 3 + Vite + TypeScript | Déjà maîtrisé ; typage plus sûr pour le pont Capacitor |
| Empaquetage | Capacitor (Android) | App web dans une WebView, avec accès au natif |
| Accès FTP | Module Kotlin natif + Apache Commons Net | Le web ne parle pas FTP ; Commons Net est la référence JVM |
| Stockage local | `@capacitor/filesystem`, `Directory.Data` | Dossier privé de l'app, aucune permission requise |
| Réglages / identifiants | `@capacitor/preferences` | Stockage clé-valeur local |
| Lecture | `<audio>` + `Capacitor.convertFileSrc()` | Joue le fichier local téléchargé |

Frontière nette : **tout écran = web (Vue)**, **tout accès réseau FTP = natif
(Kotlin)**, reliés par le pont Capacitor. Le natif ne fait que `list` et
`download` ; le JS gère tout le local.

## Modèle de fonctionnement (figé)

Télécharger → ranger dans le dossier privé de l'app → lire.
Pas de lecture en flux, pas de serveur HTTP local. Un morceau se télécharge
entièrement avant d'être joué (préchargement du suivant possible plus tard).

## Serveur FTP (validé via FileZilla)

- Protocole : **FTPES** (FTP sur TLS explicite).
- Accès **distant**, par IP publique : `ftpes://freebox@<ip-publique>:<port>/`.
- Côté Kotlin : `FTPSClient(false)` (explicite), mode passif, et réglages NAT
  (`setRemoteVerificationEnabled(false)` et gestion du passif derrière NAT).
- Host et port **paramétrables** dans l'écran de réglages (l'IP publique est
  probablement dynamique ; bascule possible vers le domaine `fbxos.fr`).

## Choix de sécurité assumés

- **Certificat TLS non vérifié** : la connexion se fait par IP publique, donc
  le certificat de la Freebox ne correspondra jamais. `TrustManager` permissif
  obligatoire. Acceptable car serveur et réseau personnels. Choix conscient.
- **Identifiants dans `preferences`** (local), jamais en dur dans le code.
- **Canal de données en clair (PROT C)** : la Freebox exige que le canal de
  données réutilise la session TLS du canal de contrôle (`require_ssl_reuse`),
  ce que Commons Net ne sait pas faire sur Android (Conscrypt), d'où un
  `426 Data channel closed` en `PROT P`. Choix : canal de contrôle chiffré
  (identifiants protégés), canal de données en clair. Les listings et le
  contenu des morceaux transitent non chiffrés ; sensibilité faible (musique
  personnelle). L'alternative (forcer la réutilisation TLS par reflection) a
  été écartée comme trop fragile sur Android.

## À vérifier aux sources au moment du module natif

- Réglages passif / NAT dans Commons Net pour l'accès distant.
- Réutilisation de la session TLS sur le canal de données (FileZilla y arrive,
  donc c'est atteignable ; reproduire ses réglages).

## Cible et déploiement (figé)

- **Android uniquement** (Nothing Phone). Pas d'abstraction iOS.
- Build sur le Mac → APK → `adb install` par USB : installation de référence,
  nécessaire dès que le code natif change.
- Rechargement à chaud en wifi (serveur Vite du Mac) : itération rapide sur
  l'UI seule, sans reconstruire d'APK.

## Versionnage et distribution

Dépôt **public** `github.com/PichTic/ndot-amp` (identité pseudonyme PichTic,
e-mail no-reply, historique réécrit). Distribution par **Release GitHub** avec
APK signé ; une CI (`ci.yml`) et une release automatique sur tag (`release.yml`)
sont en place. Détails techniques dans `STACK.md`.

## Outillage (sur le Mac)

- Node géré par `fnm`, épinglé à la **24** pour ce projet (`.node-version`).
- Android SDK command-line tools dans
  `/opt/homebrew/share/android-commandlinetools` (platform 34, build-tools 34).
- `adb` déjà présent. `android/local.properties` pointe le SDK (non versionné).
- **Séquence de build OBLIGATOIRE** : `npm run build` → `npx cap sync android` →
  `./gradlew assembleDebug` → `adb install`. Oublier `cap sync` produit un APK
  avec un web périmé : les changements d'UI n'apparaissent pas sur le tél (piège
  vécu, plusieurs itérations perdues).
- **Icône / splash** : point rouge centré sur off-black `#0a0a0a`. Sources
  générées par `scripts/gen-icons.mjs` (sharp), puis `@capacitor/assets generate
  --android --iconBackgroundColor '#0a0a0a' ...`. Pour changer le design,
  éditer le script et relancer ces deux commandes.
- **Build Android sous JDK 21** (et non 17) : AGP 8.13 + compileSdk 36 et les
  plugins Capacitor compilent en source 21. Lancer Gradle sous un JDK 17 donne
  `invalid source release: 21`. Recommandé : installer `temurin@21` et exporter
  `JAVA_HOME` dessus pour les builds.

## Câblage Gradle ajouté (hors génération Capacitor)

Deux éditions dans les fichiers Gradle racine (que `cap sync` ne réécrit pas) :

- `android/build.gradle` : plugin Gradle Kotlin fourni au niveau racine et
  appliqué à chaque module Android. Les plugins Capacitor 7 (ex. `filesystem`)
  sont en Kotlin mais n'embarquent pas le plugin ; le cœur `capacitor-android`
  est en Java et ne le tire pas non plus.
- `android/settings.gradle` : résolveur Foojay pour télécharger
  automatiquement la chaîne JDK 21 réclamée par `jvmToolchain(21)`.

## Design

Nothing Phone (matrice de points monochrome, accent rouge) avec clins d'œil
Winamp (VU-mètre, titre défilant).

## Premier livrable visé

Squelette fonctionnel : lister un dossier FTP → télécharger un morceau → le
jouer. **Atteint et dépassé le 2026-12-17** (voir ci-dessous).

## État au 2026-12-17

Lecteur complet et validé sur le Nothing Phone 2a : connexion FTPES, navigation
arborescente (bouton remonter), téléchargement avec cache, lecture et
enchaînement automatique du dossier, persistance des identifiants, habillage
Nothing + accents Winamp. Logique dans `src/ftp/store.ts` ; UI en composants
(`SettingsPanel`, `FileBrowser`, `CacheView`, `PlayerBar`).

**Mode hors-ligne** : une vue « Cache » (bouton d'en-tête, et repli automatique
si `list()` échoue) liste le contenu déjà téléchargé, groupé par dossier
d'origine, jouable sans réseau. Source de vérité = le cache réel
(`Filesystem.readdir`) ; un index léger en `preferences` sert uniquement à
l'affichage (vrai nom + dossier), donc il ne peut jamais casser la lecture. La
lecture est unifiée via des `Track` porteurs d'un `resolve()` (distant ou
local), ce qui évite de dupliquer la logique du player entre les deux modes.
Un bouton « vider le cache » vit en bas de cette vue (pas dans les réglages FTP).
La vue affiche aussi la **taille totale** du cache et permet la **suppression
sélective** d'un morceau (`deleteCached` : fichier + entrée d'index).

**Mise en cache d'un dossier** : un bouton dans la barre du navigateur télécharge
tous les morceaux du dossier courant (non récursif) pour l'hors-ligne, avec un
compteur de progression. Implémenté par une simple boucle JS sur le `download`
par fichier (progression gratuite, au prix d'une reconnexion FTPES par fichier) ;
le batch natif Kotlin a été écarté tant que ce n'est pas trop lent (KISS/YAGNI).

**Nommage du cache** : chaque fichier est nommé par un **hash du chemin distant**
(+ extension conservée pour la lecture), et non par le chemin aplati. Raison :
une arborescence profonde avec des titres à rallonge dépassait la limite de 255
octets du système de fichiers (`ENAMETOOLONG`). Le hash borne la longueur ;
l'index garde le vrai nom. (Une migration unique depuis l'ancien schéma de
nommage a existé puis a été retirée une fois les appareils migrés.)

**Reprise à l'ouverture** : le dernier morceau joué est persisté (`last-track`)
et restauré dans la barre lecteur au lancement, **sans auto-play** ; le premier
appui sur play le charge (`resume()`). Pas de reprise de position (KISS).

**Indicateur « en cache »** : en vue FTP, la note ♪ passe en rouge pour un
morceau déjà en cache (`isCached` lit l'index). Choisi à gauche plutôt qu'une
pastille à droite, qu'un titre long masquait.

**Barres système fondues (bord à bord)** : Android 16 impose le edge-to-edge
(les anciens `statusBarColor`/`navigationBarColor` opaques sont ignorés). Rendu
« à la Reddit » obtenu par : barres transparentes + `android:windowBackground`
sombre (`#0a0a0a`) + icônes claires (`windowLightStatusBar/NavigationBar` false)
dans `styles.xml`, et `viewport-fit=cover` + marges `env(safe-area-inset-*)` sur
le header et la barre lecteur pour ne pas passer sous les barres.

Polish livré ensuite : titre défilant à vitesse constante, VU-mètre réel
(Web Audio `AnalyserNode`), purge du cache (limite 500 Mo + bouton « vider »),
police à matrice de points **Doto** (sous-ensemble latin embarqué, OFL).

## Limitations connues (dette assumée)

- **Tests partiels** : seules les fonctions pures (`src/ftp/paths.ts`) sont
  couvertes par Vitest ; le store, les composants et le FTP natif sont validés
  à la main sur appareil.
- **FTP sans état** : une reconnexion FTPES par action (latence légère assumée).
- **Limite de cache fixe** (500 Mo, purge des plus anciens), non réglable depuis
  l'UI.
