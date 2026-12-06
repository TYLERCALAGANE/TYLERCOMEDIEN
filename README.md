# Tyler Calagane

Vitrine artistique de Tyler Calagane. Cette première version présente la direction visuelle du portfolio et prépare ses rubriques. Le portrait, les projets et les crédits seront intégrés après validation. Les profils publics figurent dans la rubrique Contact.

## Aperçu local

Construire la vitrine depuis la racine du dépôt avec Python 3.

```sh
python3 outils/construire.py
python3 -m http.server 8000 --directory dist
```

Ouvrir http://localhost:8000. La sortie `dist/` est régénérée à chaque construction.

## Catalogue et publication

`contenu/rubriques.json` définit les rubriques. Une fiche par contenu est stockée sous `contenu/fiches/<rubrique>/<identifiant>.json`. Les fichiers publiables sont stockés sous `contenu/medias/`. Le modèle d’une fiche comporte un titre, une date ISO facultative, une description, un crédit et des médias facultatifs. Chaque média comporte un champ `type` parmi `image`, `video`, `pdf` et `lien`, un champ `source` et un `libelle`. Le champ source pointe vers un fichier relatif à `contenu/medias/` ou, pour le type lien, vers une URL HTTPS.

L’action Pages reconstruit et déploie la vitrine après un changement sur `main`. Les métadonnées de la version de travail excluent la page de l’indexation par les moteurs de recherche.

## Contribution

L’espace `contribuer/` permet à Tyler et à Cédric d’ajouter, remplacer ou retirer une fiche. Les deux utilisent le même code. Le formulaire enregistre la fiche et son média dans un seul commit, puis vérifie la mise en ligne à partir du catalogue.

Le propriétaire GitHub active l’accès une fois sur `contribuer/activation.html` avec un jeton à permissions fines pour l’organisation `TYLERCALAGANE`, le seul dépôt `TYLERCOMEDIEN` et les droits `Contents: Read and write`. La page génère un code aléatoire et chiffre le jeton dans le navigateur. Seul le fichier chiffré `contenu/acces-edition.json` est enregistré dans le dépôt. Au déverrouillage, le navigateur conserve le jeton en mémoire jusqu’à la déconnexion ou la fermeture de la page, et l’utilise pour s’authentifier auprès de GitHub.

Pour renouveler l’accès, utiliser un nouveau jeton sur la même page, saisir le code d’accès actuel pour le conserver, puis révoquer l’ancien jeton dans GitHub. Si le code a été perdu, laisser son champ vide pour en créer un nouveau.
