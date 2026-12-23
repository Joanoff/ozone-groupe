# Ozone Groupe™

<p align="center">
  <img src="https://ozone-groupe.vercel.app/assets/logo.svg" alt="Ozone Groupe" width="100">
</p>

<h3 align="center">Le minimalisme, en mieux.</h3>

<p align="center">
  Un écosystème de bots Discord et d'outils web conçus pour simplifier la gestion de vos serveurs.
</p>

<p align="center">
  <a href="https://github.com/Joanoff/ozone-groupe">
    <img src="https://api.octocounts.com/badge/Joanoff/ozone-groupe/branch/main" alt="OctoCounts">
  </a>
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-yellow?logo=javascript&logoColor=white" alt="JavaScript">
  <img src="https://img.shields.io/badge/HTML5-orange?logo=html5&logoColor=white" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white" alt="CSS3">
  <img src="https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Vercel-black?logo=vercel&logoColor=white" alt="Vercel">
</p>

<p align="center">
  <a href="https://ozone-groupe.vercel.app/">Site officiel</a> ·
  <a href="https://discord.gg/yZ7w5r4Csm">Discord</a> ·
  <a href="https://github.com/Joanoff/ozone-groupe">GitHub</a>
</p>

---

## Présentation

**Ozone Groupe™** rassemble plusieurs bots Discord autour d'une même ambition : proposer des outils pratiques, accessibles et agréables à utiliser.

Ce dépôt contient le site web du groupe, son interface de gestion ainsi que les routes API permettant aux différentes fonctionnalités de communiquer avec les services associés.

## Les bots

| Bot | Description |
|---|---|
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

## Technologies utilisées

<p align="center">
  <img src="https://skillicons.dev/icons?i=js,html,css,nodejs,vercel,git,github" alt="Technologies utilisées">
</p>

| Technologie | Utilisation |
|---|---|
| JavaScript | Logique applicative et interactions |
| HTML5 | Structure des pages web |
| CSS3 | Design, mise en page et responsive |
| Node.js | Environnement d'exécution côté serveur |
| Vercel | Hébergement et fonctions API |
| Git / GitHub | Gestion du code source |

## Installation

### Prérequis

- [Node.js](https://nodejs.org/)
- npm
- [Vercel CLI](https://vercel.com/docs/cli) pour lancer l'environnement complet

### Cloner le projet

```bash
git clone https://github.com/Joanoff/ozone-groupe.git
cd ozone-groupe
```

### Lancer le projet

Avec Vercel :

```bash
npm run dev
```

Pour prévisualiser uniquement les fichiers statiques :

```bash
npm run dev:static
```

Le serveur statique est alors disponible sur [http://localhost:3000](http://localhost:3000).

> Le mode statique permet de prévisualiser l'interface, mais les fonctionnalités dépendant des routes `/api` nécessitent l'environnement adapté.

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
└── vercel.json     # Configuration Vercel
```

## Déploiement

Le projet est prévu pour être déployé sur **Vercel**.

1. Importez le dépôt GitHub dans votre tableau de bord Vercel.
2. Configurez les paramètres nécessaires au projet.
3. Lancez le déploiement.
4. Vérifiez le site et les fonctionnalités utilisant les routes API.

Documentation : [Vercel](https://vercel.com/docs).

## Contribution

Les suggestions et contributions sont les bienvenues !

1. Forkez le dépôt.
2. Créez une branche pour votre modification.
3. Effectuez vos changements.
4. Vérifiez leur fonctionnement.
5. Ouvrez une Pull Request.

## Liens utiles

- **Site officiel :** https://ozone-groupe.vercel.app/
- **Discord :** https://discord.gg/yZ7w5r4Csm
- **GitHub :** https://github.com/Joanoff/ozone-groupe

---

<p align="center">
  <strong>Ozone Groupe™</strong><br>
  <sub>Le minimalisme, en mieux.</sub>
</p>
