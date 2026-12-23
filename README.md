# Ozone Groupe™

<p align="center">
  <img src="https://ozone-groupe.vercel.app/assets/logo.svg" alt="Ozone Groupe" width="88">
</p>

<h3 align="center">Le minimalisme, en mieux.</h3>

<p align="center">
  Un écosystème de bots Discord et d'outils web conçus pour rendre la gestion de votre serveur plus simple.
</p>

<p align="center">
  <a href="https://ozone-groupe.vercel.app/">Site officiel</a> ·
  <a href="https://discord.gg/yZ7w5r4Csm">Discord</a> ·
  <a href="https://github.com/Joanoff/ozone-groupe">GitHub</a>
</p>

<p align="center">

[![OctoCounts](https://api.octocounts.com/badge/Joanoff/ozone-groupe/branch/main)](https://octocounts.com/github/Joanoff/ozone-groupe/tree/main)

</p>

---

## Présentation

**Ozone Groupe™** rassemble plusieurs bots Discord autour d'une même ambition : proposer des outils pratiques, accessibles et agréables à utiliser.

Ce dépôt contient le site web du groupe, son interface de gestion ainsi que les routes API qui permettent aux différentes fonctionnalités de communiquer avec les services associés.

## Les bots

| Bot | Description |
| --- | --- |
| **Player 1** | Un bot de l'écosystème Ozone dédié à l'expérience musicale. |
| **Player 2** | Un second bot orienté musique, complémentaire à Player 1. |
| **Devcenter** | Des outils et fonctionnalités pensés pour les développeurs et la communauté. |
| **Protect** | Un bot orienté protection et gestion de serveur. |

Retrouvez les informations et les liens d'ajout depuis le [site officiel](https://ozone-groupe.vercel.app/).

## Le site web

Le site Ozone Groupe propose notamment :

- **Accueil et présentation** de l'écosystème et de ses bots.
- **Ajout des bots** à un serveur Discord.
- **Dashboard** pour accéder aux outils de configuration disponibles.
- **Espace équipe** et présentation des partenaires.
- **Pages dédiées** à Ozzy, notre mascotte, à Zenode et au projet GitHub.
- **Espace de connexion** et fonctionnalités d'administration.
- **Pages légales** : mentions légales, conditions et confidentialité.

## Stack technique

| Technologie | Utilisation |
| --- | --- |
| HTML | Structure des pages |
| CSS | Styles, mise en page et responsive design |
| JavaScript | Interactions et fonctionnalités côté client |
| Node.js 18+ | Environnement d'exécution des fonctions |
| Vercel | Hébergement du site et des fonctions API |

Le projet est organisé autour de pages HTML, de ressources statiques dans `assets/` et de fonctions serverless dans `api/`.

## Lancer le projet en local

### Prérequis

- [Node.js 18 ou supérieur](https://nodejs.org/)
- npm
- [Vercel CLI](https://vercel.com/docs/cli) pour lancer l'environnement complet

### Installation

Clonez le dépôt puis placez-vous dans son dossier :

```bash
git clone https://github.com/Joanoff/ozone-groupe.git
cd ozone-groupe
```

### Démarrer avec Vercel

```bash
npm run dev
```

### Prévisualiser uniquement les fichiers statiques

```bash
npm run dev:static
```

Le serveur statique est alors disponible sur [http://localhost:3000](http://localhost:3000).

> **À savoir :** le mode statique permet de prévisualiser l'interface, mais les fonctionnalités qui dépendent des routes `/api` nécessitent l'environnement adapté.

## Structure du projet

```text
ozone-groupe/
├── admin/          # Interface d'administration
├── ajouter/        # Parcours d'ajout des bots
├── api/            # Routes API et fonctions serverless
│   └── _lib/       # Modules partagés par les API
├── assets/         # CSS, JavaScript, images et ressources
├── contact/        # Page de contact
├── dashboard/      # Interface de gestion
├── github/         # Page dédiée aux dépôts GitHub
├── legal/          # Pages légales
├── login/          # Connexion
├── ozzy/           # Page de la mascotte
├── partenaires/    # Page des partenaires
├── teams/          # Présentation de l'équipe
├── zenode/         # Page dédiée à Zenode
├── index.html      # Page d'accueil
├── package.json    # Scripts et configuration Node.js
├── serve.json      # Configuration du serveur statique
└── vercel.json     # Configuration du déploiement Vercel
```

## Déploiement

Le projet est prévu pour être déployé sur **Vercel**.

1. Importez le dépôt GitHub dans votre tableau de bord Vercel.
2. Vérifiez la configuration du projet et les paramètres nécessaires aux intégrations utilisées.
3. Déployez le projet.
4. Vérifiez le site ainsi que les fonctionnalités qui utilisent les routes API.

Consultez la [documentation Vercel](https://vercel.com/docs) pour plus d'informations sur le déploiement.

## Communauté

Une question, une suggestion ou envie de suivre le projet ?

- **Site web :** https://ozone-groupe.vercel.app/
- **Serveur Discord :** https://discord.gg/yZ7w5r4Csm
- **Dépôt GitHub :** https://github.com/Joanoff/ozone-groupe

## Contribution

Les retours et suggestions sont les bienvenus. Pour contribuer :

1. Forkez le dépôt.
2. Créez une branche dédiée à votre modification.
3. Effectuez vos changements et vérifiez leur fonctionnement.
4. Ouvrez une Pull Request en expliquant clairement vos modifications.

---

<p align="center">
  <strong>Ozone Groupe™</strong><br>
  <sub>Le minimalisme, en mieux.</sub>
</p>
