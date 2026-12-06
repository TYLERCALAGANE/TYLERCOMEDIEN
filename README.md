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

L’interface de contribution et son service d’authentification seront raccordés ensuite. Pour une publication depuis l’interface, le service enregistrera la fiche et ses fichiers ensemble, puis le déploiement reconstruira le catalogue.
