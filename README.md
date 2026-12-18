# ndot<span style="color:#e60012">●</span>amp

Lecteur de musique Android personnel. Il récupère les morceaux depuis le serveur
FTP d'une Freebox, les stocke sur le téléphone, et les joue, avec un mode
hors-ligne. Design inspiré du Nothing Phone, clins d'œil Winamp.

![CI](https://github.com/PichTic/ndot-amp/actions/workflows/ci.yml/badge.svg)

## Installation (téléphone)

1. Télécharger le fichier `app-release.apk` depuis la dernière
   [Release](https://github.com/PichTic/ndot-amp/releases).
2. L'ouvrir sur le téléphone ; Android demandera d'autoriser l'installation
   depuis « sources inconnues » (c'est normal pour une app hors Play Store).
3. Ouvrir l'app, déplier **Réglages FTP**, saisir l'hôte, le port et les
   identifiants fournis, puis **Connecter**.

> Les identifiants ne sont stockés que sur le téléphone ; ils ne sont pas
> inclus dans l'application.

## Fonctionnalités

- Navigation dans l'arborescence FTP (FTPES, chiffré).
- Lecture d'un morceau, enchaînement automatique du dossier.
- **Mode hors-ligne** : les morceaux écoutés ou téléchargés restent jouables
  sans réseau.
- Mise en cache d'un dossier entier en un bouton.
- Gestion du cache (taille totale, suppression sélective).
- Reprise du dernier morceau à l'ouverture.
- Spectre audio en temps réel, titre défilant, police à matrice de points.

## Développement

Voir [`STACK.md`](STACK.md) (mémo technique) et [`CONCEPT.md`](CONCEPT.md)
(décisions et pourquoi).

Pile : Vue 3 + Vite + TypeScript, empaquetée avec Capacitor ; un module natif
Kotlin (Apache Commons Net) gère le FTP. **Build sous JDK 21.**

```bash
npm install
npm run test        # tests unitaires (Vitest)
npm run typecheck   # vérification des types
npm run build       # build web
npx cap sync android
cd android && ./gradlew assembleDebug   # APK de debug
```

Chaîne à respecter : toujours `npm run build` puis `npx cap sync android` avant
un build Android (sinon l'APK embarque un web périmé).

## Licence

Projet personnel, non distribué publiquement.
