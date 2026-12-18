# ndot●amp

Lecteur de musique Android personnel. Il récupère les morceaux depuis le serveur
FTP d'une Freebox, les stocke sur le téléphone, et les joue, avec un mode
hors-ligne. Design inspiré du Nothing Phone, clins d'œil Winamp.

![CI](https://github.com/PichTic/ndot-amp/actions/workflows/ci.yml/badge.svg)
![License](https://img.shields.io/badge/license-MIT-blue.svg)
<!-- Badge de version de release (shields.io) : à réactiver au passage public,
     il ne peut pas lire un dépôt privé.
![Release](https://img.shields.io/github/v/release/PichTic/ndot-amp)
-->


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

## Sécurité (compromis assumés)

Cette app vise **un cas précis** : un seul utilisateur, son propre serveur
FTPES de Freebox, atteint par son IP publique. Plusieurs choix s'y adaptent et
**ne conviendraient pas à un client FTP générique** :

- **Certificat TLS non vérifié** (`accept-all`). Comme le serveur est joint par
  IP, le certificat ne correspond jamais à un nom d'hôte ; la vérification est
  donc désactivée. Contrepartie : pas de protection contre un intercepteur sur
  le canal de contrôle. Acceptable sur son propre serveur et son propre réseau,
  pas en client grand public.
- **Canal de données en clair (`PROT C`)**. La Freebox exige la réutilisation de
  la session TLS sur le canal de données, ce que la bibliothèque FTP utilisée ne
  sait pas faire sur Android. Les listings et le contenu des morceaux
  transitent donc non chiffrés. Acceptable pour de la musique personnelle, pas
  pour des données sensibles. Les **identifiants**, eux, restent protégés : le
  canal de contrôle (login) est chiffré.
- **Identifiants stockés localement** (Capacitor Preferences, non chiffré),
  saisis sur chaque appareil et **jamais inclus dans l'APK**.

En clair : ces compromis sont volontaires pour un usage mono-utilisateur
auto-hébergé. Ne réutilisez pas le code FTP tel quel pour autre chose.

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
