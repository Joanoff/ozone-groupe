# Ozone Groupe™

<p align="center">
  <img src="https://ozone-groupe.vercel.app/assets/favicon.png" alt="Ozone Groupe" width="100">
</p>

<h3 align="center">Le minimalisme, en mieux.</h3>

<p align="center">
  Un écosystème Discord réunissant 4 bots, un dashboard centralisé et une infrastructure connectée.
</p>

<p align="center">
  <a href="https://github.com/Joanoff/ozone-groupe">
    <img src="https://api.octocounts.com/badge/Joanoff/ozone-groupe/branch/main" alt="OctoCounts">
  </a>
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-yellow?logo=javascript&logoColor=white" alt="JavaScript">
  <img src="https://img.shields.io/badge/HTML5-orange?logo=html5&logoColor=white" alt="HTML5">
  <img src="https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white" alt="CSS3">
  <img src="https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white" alt="Node.js">
  <img src="https://img.shields.io/badge/Turso-4FF8D2?logo=turso&logoColor=black" alt="Turso">
  <img src="https://img.shields.io/badge/Vercel-black?logo=vercel&logoColor=white" alt="Vercel">
</p>

<p align="center">
  <a href="https://ozone-groupe.vercel.app/">Site officiel</a> ·
  <a href="https://discord.gg/5bCEhHYwe3">Discord</a> ·
  <a href="https://github.com/Joanoff/ozone-groupe">GitHub</a>
</p>

---

## Présentation

**Ozone Groupe™** est un écosystème Discord regroupant **4 bots interconnectés** autour d'une plateforme centralisée.

Le projet repose sur un site web et un dashboard permettant de gérer et de superviser les différents bots depuis une seule interface.

L'objectif est de réunir les fonctionnalités, les paramètres et les outils de gestion dans un environnement unique, moderne et accessible.

### Un écosystème connecté

- **4 bots Discord** : des bots complémentaires réunis au sein du même écosystème.
- **Dashboard centralisé** : une interface de gestion pour accéder aux différentes fonctionnalités.
- **Base de données Turso** : stockage et gestion des informations de la plateforme.
- **API Backend** : communication entre le dashboard, les bots et les services du projet.
- **Authentification** : gestion des connexions et des accès aux espaces dédiés.
- **Administration** : outils permettant de superviser et de gérer la plateforme.

## Les 4 bots Discord

Ozone Groupe s'articule autour de quatre bots :

| Bot | Rôle |
|---|---|
| **Player 1** | Expérience musicale et fonctionnalités audio |
| **Player 2** | Second bot musical de l'écosystème |
| **Devcenter** | Outils et fonctionnalités destinés aux développeurs |
| **Protect** | Protection et gestion des serveurs Discord |

Chaque bot possède ses propres fonctionnalités tout en faisant partie du même écosystème.

## Dashboard et infrastructure

Le dashboard constitue le centre de contrôle d'Ozone Groupe.

Il permet de regrouper les outils de gestion et les fonctionnalités liées aux quatre bots Discord.

L'infrastructure s'organise autour de plusieurs éléments :

- **Dashboard Web** : interface centralisée de gestion.
- **API Backend** : traitement des requêtes et communication entre les différents services.
- **Turso Database** : base de données SQLite basée sur LibSQL, utilisée pour stocker les données de la plateforme.
- **Bots Discord** : quatre services connectés à l'écosystème.
- **Authentification** : contrôle des accès et gestion des sessions.
- **Administration** : gestion globale de la plateforme.

## Technologies utilisées

<p align="center">
  <img src="https://skillicons.dev/icons?i=js,html,css,nodejs,git,github,vercel" alt="Technologies utilisées">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Database-Turso-4FF8D2?logo=turso&logoColor=black" alt="Turso Database">
</p>

| Technologie | Utilisation |
|---|---|
| JavaScript | Logique applicative et interactions |
| HTML5 | Structure des interfaces web |
| CSS3 | Design et responsive design |
| Node.js | Exécution des services côté serveur |
| Turso / LibSQL | Base de données et stockage des informations |
| API | Communication entre les différents composants |
| Discord | Intégration de l'écosystème de bots |
| Vercel | Hébergement du site et des fonctions API |
| Git / GitHub | Gestion du code source |

## Installation

### Prérequis

- [Node.js](https://nodejs.org/)
- npm
- [Vercel CLI](https://vercel.com/docs/cli)
- Un compte [Turso](https://turso.tech/) et les identifiants nécessaires pour la base de données.

### Cloner le projet

```bash
git clone https://github.com/Joanoff/ozone-groupe.git
cd ozone-groupe
```

### Configuration

Configurez les variables d'environnement nécessaires au fonctionnement du projet, notamment les identifiants de connexion à Turso.

Ne partagez jamais vos clés API, tokens Discord ou identifiants de base de données.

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
├── dashboard/      # Dashboard centralisé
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
2. Configurez les variables d'environnement nécessaires.
3. Vérifiez la connexion à la base de données Turso.
4. Déployez le projet.
5. Vérifiez le site, le dashboard et les fonctionnalités utilisant les routes API.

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
- **Discord :** https://discord.gg/5bCEhHYwe3
- **GitHub :** https://github.com/Joanoff/ozone-groupe
- **Turso :** https://turso.tech/

---

<p align="center">
  <strong>Ozone Groupe™</strong><br>
  <sub>Le minimalisme, en mieux.</sub>
</p>
