# Pastèque panique

Un jeu d'arcade pour téléphone : on pose des pastèques qui éclatent en croix dans un labyrinthe.
Chacun joue sur son téléphone, avec son propre personnage. Univers de vieux dessin animé, musique jazz 8-bit.

Le nom, les personnages, les niveaux, les dessins et la musique sont originaux et entièrement faits en code.

## Jouer

- **Entre potes** : de 2 à 4 joueurs. Un joueur crée la partie et envoie l'invitation (ou le code de 4 lettres).
- **Aventure solo** : 20 épisodes, 4 mondes, 4 boss.
- **Bagarre contre les robots**.

Rond à gauche pour bouger, bouton pastèque à droite. Au clavier : flèches (ou ZQSD) et espace.
Marche contre une pastèque pour la faire rouler.

## Mettre le jeu sur GitHub

1. Sur github.com, crée un dépôt vide nommé `pasteque-panique`.
2. Dans ce dossier, ouvre un terminal et lance (remplace `TON-PSEUDO`) :

```bash
git init
git add .
git commit -m "Première version"
git branch -M main
git remote add origin https://github.com/TON-PSEUDO/pasteque-panique.git
git push -u origin main
```

Sans terminal : sur la page du dépôt vide, clique sur « uploading an existing file » et glisse le **contenu** du dossier.
`package.json` doit être à la racine du dépôt, pas dans un sous-dossier.

## Mettre en ligne sur Render

1. Sur render.com, connecte ton compte GitHub.
2. Choisis **New**, puis **Blueprint**, et sélectionne le dépôt. Render lit `render.yaml` et remplit tout.
3. Valide. Une fois le déploiement fini, ouvre l'adresse en `.onrender.com` : c'est le lien à envoyer aux potes.

Sans Blueprint : **New**, **Web Service**, commande de build `npm ci`, commande de démarrage `npm start`, offre Free.

À savoir :

- Sur l'offre gratuite, le site s'endort après 15 minutes sans visite. La première ouverture prend alors environ une minute.
- Garde **une seule instance** : les parties sont en mémoire. Un redéploiement coupe les parties en cours.
- L'hôte doit garder le jeu affiché, car c'est son téléphone qui calcule la partie.
- La progression solo et le personnage sont enregistrés sur chaque téléphone.

## Lancer sur son ordinateur

Il faut Node.js 20 ou plus.

```bash
npm install
npm start
```

Puis ouvre http://localhost:3000. `npm test` vérifie le serveur.

## Les fichiers

| Fichier | Rôle |
| --- | --- |
| `public/index.html` | Tout le jeu : dessins, niveaux, musique, règles |
| `public/net.js` | Connexion du téléphone au serveur |
| `server.js` | Sert la page et relaie les messages entre joueurs |
| `render.yaml` | Réglages Render |
| `test/` | Tests du serveur |
