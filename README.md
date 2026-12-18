# ndot●amp

Lecteur de musique Android personnel. Il récupère les morceaux depuis le serveur
FTP d'une Freebox, les stocke sur le téléphone, et les joue, avec un mode
hors-ligne. Design inspiré du Nothing Phone, clins d'œil Winamp.

![CI](https://github.com/PichTic/ndot-amp/actions/workflows/ci.yml/badge.svg)

<p align="center">
  <img src="docs/screenshot.png" alt="Capture d'écran de ndot-amp" width="300" />
</p>

> Projet taillé pour un usage précis : un serveur **FTP(ES) de Freebox**. Ce
> n'est pas une app clé en main pour tous les services de streaming ; c'est un
> lecteur personnel pour sa propre bibliothèque auto-hébergée.

## Fonctionnalités

- Navigation dans l'arborescence FTP (FTPES, canal de contrôle chiffré).
- Lecture d'un morceau, enchaînement automatique du dossier.
- **Mode hors-ligne** : les morceaux écoutés ou téléchargés restent jouables
  sans réseau.
- Mise en cache d'un dossier entier en un bouton.
- Gestion du cache (taille totale, suppression sélective).
- Reprise du dernier morceau à l'ouverture.
- Spectre audio en temps réel, titre défilant, police à matrice de points.

## Installation (téléphone)

1. Télécharger l'APK depuis la dernière
   [Release](https://github.com/PichTic/ndot-amp/releases).
2. L'ouvrir sur le téléphone ; Android demandera d'autoriser l'installation
   depuis « sources inconnues » (normal pour une app hors Play Store).
3. Ouvrir l'app, déplier **Réglages FTP**, saisir l'hôte, le port et les
   identifiants du serveur, puis **Connecter**.

> Les identifiants ne sont stockés que sur le téléphone ; ils ne sont pas
> inclus dans l'application.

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

[MIT](LICENSE).
